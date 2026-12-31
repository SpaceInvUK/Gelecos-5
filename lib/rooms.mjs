// Salas em tempo real: recebe conexões WebSocket, aplica as regras e salva cada jogada.
// `store` é a fonte da verdade; a memória é só cache (a Netlify troca de instância quando quer).
import { createHash, randomInt } from "node:crypto";
import { pack } from "../public/sync.js";
import { certain, decide, levelOf, pause } from "./bots.mjs";
import { Diary, summarize } from "./diary.mjs";
import { GameError, TIMES, act, addPlayer, alive, back, cover, expire, hang, joinable, missing, newRoom, people, settle, viewFor } from "./game.mjs";
import { Journal, rows } from "./journal.mjs";
import { tagOf, readPass, signPass } from "./pass.mjs";
import { Safety, WHYS } from "./safety.mjs";
import { career, credit, empty, modern, purchase, record, video, videosLeft } from "./wallet.mjs";

const LETTERS = "BCDFGHJKLMNPQRSTVWXZ"; // sem vogais: não forma palavras nem confunde com 0 e 1
const HOUR = 3600_000;
const TOKEN = /^[\w-]{20,64}$/;
const makeCode = () => Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join("");
export const normalizeCode = (raw) => String(raw ?? "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4);

export class Rooms {
  constructor(store, { skipAfter = 20_000, ghostAfter = 90_000, idleAfter = 20 * 60_000, deadAfter = 130_000, keepFor = 24 * HOUR, heyEvery = 3000, heyAfter = 8000, botPace = 1, times = {}, journal = new Journal(), safety = new Safety() } = {}) {
    Object.assign(this, { botPace, times: { ...TIMES, ...times }, diary: new Diary(), journal, safety, store, skipAfter, ghostAfter, idleAfter, deadAfter, keepFor, heyAfter });
    this.live = new Map();
    this.sockets = new Set();
    this.lastSweep = 0;
    this.timer = setInterval(() => this.#tick(), 30_000);
    this.timer.unref?.();
    this.heyTimer = setInterval(() => this.#hey(), heyEvery);
    this.heyTimer.unref?.();
  }

  // ---------- conexões ----------
  connect(ws) {
    const conn = { ws, code: null, playerId: null, pid: null, stats: empty(), seen: Date.now(), budget: 30, budgetAt: Date.now(), queue: Promise.resolve() };
    this.sockets.add(conn);
    ws.on("message", (raw) => {
      conn.seen = Date.now();
      conn.asked = 0;
      if (conn.seen - conn.budgetAt > 10_000) { conn.budget = 30; conn.budgetAt = conn.seen; }
      if (conn.budget-- <= 0) return ws.close(1008, "rate");
      let msg;
      try { msg = JSON.parse(raw); } catch { return; }
      if (!msg || typeof msg !== "object") return;
      if (msg.t === "ping") return send(ws, { t: "pong" });
      conn.queue = conn.queue.then(() => this.#handle(conn, msg)).catch((err) => {
        const known = err instanceof GameError;
        if (!known) console.error("Falha ao processar mensagem:", err);
        send(ws, { t: "err", code: err.code, key: known ? err.message : "server" });
      });
    });
    ws.on("close", () => { this.sockets.delete(conn); this.#detach(conn); });
    ws.on("error", () => ws.terminate?.());
  }

  shutdown() {
    clearInterval(this.timer);
    clearInterval(this.heyTimer);
    for (const conn of this.sockets) conn.ws.close(1012, "restart");
  }

  async #handle(conn, msg) {
    if (msg.slim) conn.slim = true; // este aparelho sabe juntar só as mudanças
    if (msg.hey) conn.hey = true; // e responde quando o servidor pergunta se ainda está aí
    if (msg.t === "create") {
      const token = checkToken(msg.token);
      this.#sweep();
      const who = await this.#identify(conn, msg);
      if (msg.open === true) this.#nameOk(who, msg.name);
      for (let tries = 0; tries < 12; tries++) {
        const room = newRoom(makeCode(), Date.now(), msg.open === true, msg.clock, msg.mode);
        const player = addPlayer(room, token, msg.name, who);
        const saved = await this.store.create(room.code, room);
        if (!saved) continue;
        const entry = this.#entry(room.code);
        entry.room = room;
        entry.etag = saved.etag;
        return this.#attach(conn, entry, player.id);
      }
      throw new Error("sem códigos livres");
    }
    if (msg.t === "join" || msg.t === "resume") {
      const token = checkToken(msg.token);
      const code = normalizeCode(msg.code);
      const who = await this.#identify(conn, msg);
      let playerId;
      const entry = this.#entry(code);
      entry.pending++; // segura a sala na memória até a conexão ser anexada
      try {
        await this.#change(code, (room) => {
          // Repetir a entrada com o mesmo token devolve o mesmo lugar, sem duplicar a pessoa.
          const known = room.players.find((p) => p.token === token && !p.left);
          if (known) {
            playerId = known.id;
            if (String(known.mute) === String(who.mute)) return false;
            return void (known.mute = who.mute);
          }
          if (msg.t === "resume") throw coded("notInRoom", "gone");
          if (room.open) this.#nameOk(who, msg.name);
          playerId = addPlayer(room, token, msg.name, who).id;
        }, true);
        this.#attach(conn, entry, playerId);
      } finally { entry.pending--; this.#release(entry); }
      return;
    }
    if (msg.t === "act") {
      if (!conn.code) throw coded("joinFirst", "gone");
      const entry = this.#entry(conn.code);
      await this.#play(entry, conn.playerId, String(msg.a), msg.args ?? {}, { owned: conn.stats.owned });
      entry.lastAct = Date.now();
    }
    if (msg.t === "report" || msg.t === "block") await this.#complain(conn, msg);
    if (msg.t === "diario") this.diary.restore(msg.list);
  }

  // ---------- convivência ----------
  #nameOk(who, name) { if (!this.safety.allowed(who.tag, name)) throw new GameError("badName"); }
  /** Denunciar ou só bloquear alguém da mesma sala pública. O aparelho de quem pediu guarda o apelido (`tag`) da pessoa bloqueada. */
  async #complain(conn, { t, id, why }) {
    const entry = conn.code && this.live.get(conn.code), room = entry?.room, me = room?.players.find((p) => p.id === conn.playerId), who = room?.players.find((p) => p.id === id);
    if (!room?.open || !me || !who || who === me || who.bot) throw new GameError("notNow");
    if (t === "report" && !WHYS.includes(why)) throw new GameError("badAction");
    const rename = t === "report" && this.safety.report(me.tag, who, why);
    await this.#change(entry.code, (draft) => {
      const mine = draft.players.find((p) => p.id === me.id), other = draft.players.find((p) => p.id === id);
      if (mine) mine.mute = tags([...(mine.mute ?? []), who.tag]);
      if (rename && other) other.name = this.safety.freshName();
    });
    send(conn.ws, { t: "blocked", tag: who.tag, name: who.name, told: t === "report" });
    this.#broadcast(entry);
  }

  async #play(entry, playerId, a, args, { owned = [], crossed = null } = {}) {
    return this.#move(entry, (room) => {
      if (crossed !== null) room.players.find((p) => p.id === playerId).tally.x = crossed; // bot: riscos de cabeça
      act(room, playerId, a, args, { ...this.#ctx(entry, room), owned, times: this.times, now: Date.now() });
    });
  }

  /** Toda mudança da partida passa por aqui: grava, avisa a mesa e paga o que cada pessoa garantiu. */
  async #move(entry, fn) {
    let ended = false, pay = [];
    await this.#change(entry.code, (room) => {
      const before = room.phase, { isOnline } = this.#ctx(entry, room);
      pay = settle(room, isOnline); // quem voltou a tempo recebe antes de qualquer outra coisa
      if (fn(room) === false && !pay.length) return false;
      pay.push(...settle(room, isOnline));
      ended = before === "play" && room.phase === "over";
    });
    const room = entry.room;
    this.#broadcast(entry);
    // Espera um instante pelos riscos, que cada aparelho conta e manda no fim.
    if (ended) setTimeout(() => this.#note(entry, room), 2500).unref?.();
    if (pay.length) await this.#reward(entry, room, pay);
  }

  // ---------- diário e bots ----------
  #note(entry, ended) {
    const now = entry.room, note = summarize(now?.phase === "over" && now.game === ended.game ? now : ended);
    this.diary.add(note);
    this.journal.add(rows(now?.phase === "over" && now.game === ended.game ? now : ended, note.i));
    console.log("PARTIDA", JSON.stringify(note)); // também fica nos registros da hospedagem
    const signed = this.diary.sign(note);
    for (const conn of entry.conns) if (conn.slim) send(conn.ws, { t: "diario", d: signed });
  }

  /** Quando o prazo acaba, o computador joga por quem não jogou. */
  #hurry(entry) {
    const due = (entry.conns.size && entry.room.due) || 0;
    if (due === entry.dueSet) return;
    entry.dueSet = due;
    clearTimeout(entry.dueTimer);
    if (!due) return;
    entry.dueTimer = setTimeout(() => {
      if (this.live.get(entry.code) !== entry || !entry.conns.size) return void (entry.dueSet = 0);
      this.#move(entry, (room) => expire(room, { now: Date.now(), times: this.times }))
        .catch((err) => { if (!(err instanceof GameError)) console.error("Falha no fim do prazo:", err); })
        .finally(() => { if (entry.dueSet === due) entry.dueSet = 0; this.#broadcast(entry); });
    }, Math.max(0, due - Date.now()) + 5);
    entry.dueTimer.unref?.();
  }

  /** Na preparação, os bots também escolhem os seus gelecos, um de cada vez e sem pressa. */
  #draft(entry) {
    const room = entry.room, need = (r) => r.players.filter((p) => p.bot && missing(r, p).length), bots = need(room);
    const key = bots.length && entry.conns.size ? `${room.game}:${room.step}:${bots.map((p) => `${p.id}-${missing(room, p).length}`)}` : "";
    if (key === entry.botKey) return;
    entry.botKey = key;
    clearTimeout(entry.botTimer);
    if (!key) return;
    entry.botTimer = setTimeout(() => {
      if (this.live.get(entry.code) !== entry || entry.botKey !== key || !entry.conns.size) return;
      const now = need(entry.room), bot = now[randomInt(now.length || 1)], colors = bot ? missing(entry.room, bot) : [];
      if (bot) this.#play(entry, bot.id, "choose", { color: colors[randomInt(colors.length)] }).catch((err) => { if (!(err instanceof GameError)) console.error("Falha na escolha do bot:", err); });
    }, ((room.step === "middle" ? 1100 : 1300 / bots.length) + randomInt(700)) * this.botPace);
    entry.botTimer.unref?.();
  }

  /** Bot que acha que descobriu tudo grita sem esperar a vez, com o tempo que uma pessoa levaria para conferir. */
  #shout(entry) {
    const room = entry.room, key = `${room.game}:${room.phase}:${room.step}:${room.logId}:${entry.conns.size > 0}`;
    if (key === entry.shoutKey) return;
    entry.shoutKey = key;
    const sure = room.phase === "play" && entry.conns.size ? room.players.filter((p) => p.bot && certain(room, p)) : [], who = sure.find((p) => entry.shout === `${room.game}:${p.id}`) ?? sure[0];
    const next = who ? `${room.game}:${who.id}` : "";
    if (next === entry.shout) return; // já ia gritar: as jogadas dos outros não recomeçam a espera
    entry.shout = next;
    clearTimeout(entry.shoutTimer);
    if (!who) return;
    entry.shoutTimer = setTimeout(() => {
      if (this.live.get(entry.code) !== entry || entry.shout !== next || !entry.conns.size) return;
      entry.shout = "";
      const now = entry.room.players.find((p) => p.id === who.id), nums = now && certain(entry.room, now);
      if (nums) this.#play(entry, who.id, "declare", { nums }, { crossed: 55 }).catch((err) => { if (!(err instanceof GameError)) console.error("Falha na declaração do bot:", err); });
    }, (levelOf(room).shout[0] + randomInt(levelOf(room).shout[1])) * this.botPace);
    entry.shoutTimer.unref?.();
  }

  /** Se for a vez de um bot, marca a jogada dele. Uma por vez em cada sala, e só com gente assistindo. */
  #drive(entry) {
    this.#shout(entry);
    if (entry.room.phase === "pick") return this.#draft(entry);
    const room = entry.room, final = room.step === "final", bots = room.players.filter((p) => p.bot && alive(p)), busy = ["check", "vote"].includes(room.step);
    const bot = room.phase !== "play" || busy || !entry.conns.size ? null : final ? bots[0] : bots.find((p) => p.id === room.players[room.turn].id);
    const key = bot ? `${room.game}:${room.logId}:${room.step}` : "";
    if (key === entry.botKey) return;
    entry.botKey = key;
    clearTimeout(entry.botTimer);
    if (!bot) return;
    const habits = this.diary.habits();
    entry.botTimer = setTimeout(() => {
      if (this.live.get(entry.code) !== entry || entry.botKey !== key || !entry.conns.size) return;
      const { a, args, x } = decide(entry.room, entry.room.players.find((p) => p.id === bot.id), habits);
      this.#play(entry, bot.id, a, args, { crossed: x }).catch((err) => { if (!(err instanceof GameError)) console.error("Falha na jogada do bot:", err); });
    }, pause(room, habits) * this.botPace);
    entry.botTimer.unref?.();
  }

  // ---------- perfil ----------
  // A chave secreta fica no aparelho; aqui só entra o resumo dela.
  /** Lê a carteira; se o servidor perdeu a memória, mas a pessoa guardou o passe, tudo volta. */
  async #wallet(msg) {
    if (typeof msg.profile !== "string" || !TOKEN.test(msg.profile)) return null;
    const pid = createHash("sha256").update(msg.profile).digest("hex").slice(0, 40);
    const found = await this.store.profiles.get(pid), kept = readPass(pid, msg.pass);
    let stats = modern(found?.data) ?? empty();
    if (kept && kept.rev > stats.rev) {
      stats = kept;
      await (found ? this.store.profiles.replace(pid, kept, found.etag) : this.store.profiles.create(pid, kept));
    }
    return { pid, stats };
  }
  /** Loja e perfil, por HTTP: devolve a carteira e, com `buy`, compra antes; com `video`, credita um vídeo visto; com `forget`, apaga o perfil. */
  async shop(msg) {
    const mine = await this.#wallet(msg ?? {});
    if (!mine) throw new GameError("badToken");
    if (msg.forget === true) { await this.store.profiles.remove(mine.pid); return {}; } // a pessoa apagou os dados dela
    if (msg.buy !== undefined || msg.video !== undefined) {
      mine.stats = await this.#save(mine.pid, (w) => (msg.video !== undefined ? video(w, msg.video) : purchase(w, String(msg.buy))));
      // Quem está numa sala já pode vestir o que comprou.
      for (const conn of this.sockets) if (conn.pid === mine.pid) { conn.stats = mine.stats; send(conn.ws, { t: "me", ...this.#stats(conn) }); }
    }
    return this.#stats(mine);
  }
  async #identify(conn, msg) {
    const mine = await this.#wallet(msg);
    if (mine) Object.assign(conn, mine);
    return { look: msg.look, owned: conn.stats.owned, pid: conn.pid, tag: tagOf(conn.pid ?? String(msg.token)), mute: tags(msg.mute) };
  }

  // Quem conta é o servidor: `pay` vem de settle(), que marca na própria sala o que já foi pago.
  async #reward(entry, room, pay) {
    const match = `${room.code}-${room.createdAt}-${room.game}`;
    await Promise.all(pay.filter((k) => k.pid).map(async ({ id, pid, coins, won, mark }) => {
      let mine;
      try { mine = await this.#save(pid, (w) => { const paid = credit(w, match, { coins, won, fresh: Boolean(mark) }); return mark ? record(paid, mark) : paid; }); } catch (err) { return console.error("Não foi possível registrar o resultado:", err); }
      for (const conn of this.sockets) {
        if (conn.pid !== pid) continue;
        conn.stats = mine;
        send(conn.ws, { t: "me", ...this.#stats(conn), ...(conn.playerId === id && conn.code === room.code && { gain: room.players.find((p) => p.id === id).earned }) });
      }
    }));
  }

  #stats({ pid, stats }) {
    const { wins, games, coins, owned } = stats;
    return { wins, games, coins, owned, career: career(stats), videos: videosLeft(stats), pass: pid ? signPass(pid, stats) : null };
  }

  /** Muda a carteira e grava. Se outra gravação passou na frente, refaz a conta. */
  async #save(pid, change) {
    for (let tries = 0; tries < 5; tries++) {
      const found = await this.store.profiles.get(pid), old = modern(found?.data) ?? empty(), next = change(old);
      if (next === old) return old;
      if (found ? await this.store.profiles.replace(pid, next, found.etag) : await this.store.profiles.create(pid, next)) return next;
    }
    throw new Error("conflito de gravação no perfil");
  }

  // ---------- estado ----------
  #entry(code) {
    let entry = this.live.get(code);
    if (!entry) {
      entry = { code, room: null, etag: null, conns: new Set(), offline: new Map(), loadedAt: Date.now(), lastAct: Date.now(), chain: Promise.resolve(), pending: 0 };
      this.live.set(code, entry);
    }
    return entry;
  }

  async #load(entry) {
    const found = entry.code.length === 4 ? await this.store.get(entry.code) : null;
    if (!found) throw coded("noRoom", "gone");
    entry.room = found.data;
    entry.etag = found.etag;
  }

  // Uma alteração por vez em cada sala; só vale depois de gravada.
  #change(code, fn, fresh = false) {
    const entry = this.#entry(code);
    entry.pending++;
    const job = entry.chain.then(async () => {
      for (let tries = 0; tries < 5; tries++) {
        const cached = !fresh && entry.room && !tries;
        if (!cached) await this.#load(entry);
        const draft = structuredClone(entry.room);
        try {
          if (fn(draft) === false) return;
        } catch (err) {
          // A recusa pode vir de um cache velho: confere com o que está gravado antes de negar.
          if (!cached || !(err instanceof GameError)) throw err;
          const before = entry.etag;
          await this.#load(entry);
          if (entry.etag === before) throw err;
          continue;
        }
        draft.updatedAt = Date.now();
        const saved = await this.store.replace(code, draft, entry.etag);
        if (saved) { entry.room = draft; entry.etag = saved.etag; return; }
        // Outra instância gravou antes (troca de deploy): recarrega e refaz.
      }
      throw new Error("conflito de gravação persistente");
    }).finally(() => { entry.pending--; this.#release(entry); });
    entry.chain = job.catch(() => {});
    return job;
  }

  #release(entry) {
    if (!entry.conns.size && !entry.pending && this.live.get(entry.code) === entry) this.live.delete(entry.code);
  }

  #attach(conn, entry, playerId) {
    if (conn.ws.readyState !== 1) return this.#release(entry);
    this.#detach(conn);
    this.live.set(entry.code, entry);
    conn.code = entry.code;
    conn.playerId = playerId;
    entry.conns.add(conn);
    entry.offline.delete(playerId);
    entry.lastAct = Date.now();
    conn.sent = new Map(); // o próximo estado vai completo
    send(conn.ws, { t: "hello", code: entry.code, open: Boolean(entry.room.open), ...this.#stats(conn) });
    this.#broadcast(entry);
    this.#later(entry);
    this.#swing(entry, (room, now) => back(room, playerId, { now }));
  }
  /** Relógio de quem caiu na própria vez: para na queda e volta com a pessoa. */
  #swing(entry, fn) {
    if (entry.room?.phase !== "play") return;
    this.#move(entry, (room) => fn(room, Date.now())).catch((err) => { if (!(err instanceof GameError)) console.error("Falha no relógio de quem caiu:", err); });
  }

  #detach(conn) {
    const entry = conn.code && this.live.get(conn.code);
    conn.code = null;
    if (!entry || !entry.conns.delete(conn)) return;
    if (![...entry.conns].some((c) => c.playerId === conn.playerId)) {
      entry.offline.set(conn.playerId, Date.now());
      this.#ghost(entry, conn.playerId);
      const id = conn.playerId, since = conn.asked || Date.now();
      this.#swing(entry, (room, now) => (entry.offline.has(id) ? hang(room, id, { now, since }) : false));
    }
    this.#broadcast(entry);
    this.#later(entry);
    this.#release(entry);
  }

  /** Salas públicas esperando gente: só código (para entrar) e quantas pessoas, sem nomes. */
  publicRooms(mute = []) {
    return [...this.live.values()]
      .filter((e) => e.room && e.conns.size && joinable(e.room) && !e.room.players.some((p) => !p.left && mute.includes(p.tag)))
      .map((e) => ({ code: e.code, n: people(e.room) }))
      .sort((a, b) => b.n - a.n).slice(0, 40);
  }

  // Numa sala pública, quem some antes do começo não pode segurar o lugar para sempre.
  #ghost(entry, playerId) {
    setTimeout(() => {
      const room = entry.room, gone = () => ![...entry.conns].some((c) => c.playerId === playerId);
      if (this.live.get(entry.code) !== entry || !room?.open || room.phase !== "lobby" || !gone()) return;
      if (Date.now() - (entry.offline.get(playerId) ?? Infinity) < this.ghostAfter) return;
      this.#change(entry.code, (draft) => {
        if (draft.phase !== "lobby" || !gone() || !draft.players.some((p) => p.id === playerId)) return false;
        act(draft, playerId, "leave", {}, {});
      }).then(() => this.#broadcast(entry), (err) => console.error("Falha ao liberar lugar:", err));
    }, this.ghostAfter + 50).unref?.();
  }

  // Depois do prazo, avisa que já dá para pular a vez de quem caiu.
  #later(entry) {
    setTimeout(() => {
      this.#broadcast(entry);
      const room = entry.room;
      if (this.live.get(entry.code) !== entry || room?.phase !== "pick" || room.due) return;
      const lost = room.players.find((p) => !p.bot && missing(room, p).length && Date.now() - (entry.offline.get(p.id) ?? Infinity) >= this.skipAfter);
      if (lost) this.#change(entry.code, (draft) => cover(draft, lost.id, { now: Date.now(), times: this.times })).then(() => { this.#broadcast(entry); this.#later(entry); }, (err) => console.error("Falha ao completar a preparação:", err));
    }, this.skipAfter + 200).unref?.();
  }

  #ctx(entry, room = entry.room) {
    const isOnline = (id) => room.players.some((p) => p.id === id && p.bot) || [...entry.conns].some((c) => c.playerId === id);
    const turnId = room.players[room.turn]?.id;
    const since = entry.offline.get(turnId) ?? entry.loadedAt;
    return { isOnline, canSkip: !isOnline(turnId) && Date.now() - since >= this.skipAfter, career: (id) => { const conn = [...entry.conns].find((c) => c.playerId === id); return conn ? career(conn.stats) : null; } };
  }

  #broadcast(entry) {
    if (!entry.room) return;
    const ctx = this.#ctx(entry);
    for (const conn of [...entry.conns]) {
      const player = entry.room.players.find((p) => p.id === conn.playerId && !p.left);
      if (player) {
        const s = viewFor(entry.room, player.id, ctx);
        if (!conn.slim) { send(conn.ws, { t: "state", s }); continue; }
        const d = pack(conn.sent, s);
        // `now` acompanha o prazo: cada aparelho desconta a diferença do próprio relógio.
        if (Object.keys(d).length) send(conn.ws, { t: "state", d, ...(d.due && { now: Date.now() }) });
      }
      else {
        entry.conns.delete(conn);
        conn.code = null;
        send(conn.ws, { t: "bye" });
      }
    }
    this.#drive(entry);
    this.#hurry(entry);
    this.#release(entry);
  }

  // ---------- manutenção ----------
  /** Sinal que some de repente não avisa ninguém: pergunta sempre a quem está na vez, e desliga quem não responde. */
  #hey() {
    const now = Date.now();
    for (const conn of this.sockets) {
      const room = conn.code && this.live.get(conn.code)?.room;
      if (!conn.hey || !room || room.phase !== "play" || !["reveal", "ask"].includes(room.step) || room.players[room.turn].id !== conn.playerId) { conn.asked = 0; continue; }
      if (conn.asked && now - conn.asked > this.heyAfter) { conn.ws.terminate(); continue; }
      conn.asked ||= now;
      send(conn.ws, { t: "hey" });
    }
  }
  #tick() {
    const now = Date.now();
    for (const conn of this.sockets) if (now - conn.seen > this.deadAfter) conn.ws.terminate();
    // Sala esquecida aberta não pode ficar gastando os créditos da hospedagem.
    for (const entry of this.live.values()) {
      if (now - entry.lastAct > this.idleAfter) for (const conn of entry.conns) conn.ws.close(4000, "idle");
    }
    for (const conn of this.sockets) if (!conn.code && now - conn.seen > 60_000) conn.ws.close(4000, "idle");
  }

  #sweep() {
    if (Date.now() - this.lastSweep < HOUR) return;
    this.lastSweep = Date.now();
    this.store.removeOlderThan(Date.now() - this.keepFor, (code) => this.live.has(code))
      .catch((err) => console.error("Falha na limpeza de salas:", err));
  }
}

/** Lista de apelidos bloqueados, vinda do aparelho. */
export const tags = (list) => [...new Set((Array.isArray(list) ? list : []).filter((k) => /^[\w-]{12}$/.test(k)))].slice(-40);
function send(ws, data) {
  if (ws.readyState === 1) ws.send(JSON.stringify(data));
}
function coded(key, code) {
  return Object.assign(new GameError(key), { code });
}
function checkToken(token) {
  if (typeof token !== "string" || !TOKEN.test(token)) throw new GameError("badToken");
  return token;
}
