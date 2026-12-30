import assert from "node:assert/strict";
import { once } from "node:events";
import { after, test } from "node:test";
import WebSocket from "ws";
import { createGameServer } from "../lib/http.mjs";
import { Rooms } from "../lib/rooms.mjs";
import { memoryStore } from "../lib/stores.mjs";

const open = [];
async function boot(store = memoryStore(), opts = {}) {
  const rooms = new Rooms(store, { times: { wheel: 5, intro: 0, draft: 5, air: 0, check: 60 }, ...opts });
  const server = createGameServer(rooms).listen(0);
  await once(server, "listening");
  open.push(() => { rooms.shutdown(); server.closeAllConnections(); server.close(); });
  return { rooms, url: `ws://localhost:${server.address().port}/ws` };
}
after(() => open.forEach((f) => f()));

class Client {
  constructor(url, token) { this.ws = new WebSocket(url); this.token = token.padEnd(24, "x"); this.inbox = []; this.waiting = [];
    this.ws.on("message", (raw) => { const m = JSON.parse(raw); if (m.t === "state") this.s = m.s; this.inbox.push(m); this.waiting.forEach((f) => f()); }); }
  async send(m) { if (this.ws.readyState === 0) await once(this.ws, "open"); this.ws.send(JSON.stringify({ token: this.token, ...m })); return this; }
  act(a, args) { return this.send({ t: "act", a, args }); }
  async until(test) {
    for (const end = Date.now() + 3000; Date.now() < end;) {
      const hit = this.inbox.findIndex(test);
      if (hit >= 0) return this.inbox.splice(0, hit + 1).at(-1);
      await new Promise((ok) => { const t = setTimeout(ok, 100); this.waiting = [() => { clearTimeout(t); ok(); }]; });
    }
    throw new Error("tempo esgotado: " + JSON.stringify(this.inbox).slice(0, 400));
  }
  state(test = () => true) { return this.until((m) => m.t === "state" && test(m.s)).then((m) => m.s); }
}

async function pair(url) {
  const a = new Client(url, "ana"), b = new Client(url, "bia");
  await a.send({ t: "create", name: "Ana" });
  const { code } = await a.until((m) => m.t === "hello");
  await b.send({ t: "join", code: code.toLowerCase(), name: "Bia" });
  await a.state((s) => s.players.length === 2);
  return { a, b, code };
}

test("sala, entrada repetida, sala inexistente e partida sincronizada", async () => {
  const { url } = await boot();
  const { a, b, code } = await pair(url);
  const c = new Client(url, "cid");
  await c.send({ t: "join", code: "ZZZZ", name: "Cid" });
  assert.equal((await c.until((m) => m.t === "err")).code, "gone");
  const b2 = new Client(url, "bia");
  await b2.send({ t: "join", code, name: "Bia" });
  assert.equal((await b2.state()).players.length, 2, "mesmo token não duplica");
  await a.act("start");
  const sb = await b.state((s) => s.phase === "play");
  assert.ok(sb.players[1].tiles.every((t) => !t.n) && sb.players[0].tiles.every((t) => t.n));
  await c.send({ t: "join", code, name: "Cid" });
  assert.equal((await c.until((m) => m.t === "err")).key, "started");
});

test("quatro entradas simultâneas não se perdem e a quinta é recusada", async () => {
  const { url } = await boot();
  const { code } = await pair(url);
  const more = ["c", "d", "e"].map((t) => new Client(url, t));
  await Promise.all(more.map((m) => m.send({ t: "join", code, name: "Zé" })));
  const results = await Promise.all(more.map((m) => m.until((x) => x.t === "hello" || x.t === "err")));
  assert.equal(results.filter((r) => r.t === "hello").length, 2);
});

test("a partida sobrevive à troca de servidor e gravações concorrentes não se perdem", async () => {
  const store = memoryStore();
  const one = await boot(store), two = await boot(store);
  const { a, b, code } = await pair(one.url);
  await a.act("start");
  const s = await a.state((x) => x.phase === "play");
  const b2 = new Client(two.url, "bia");
  await b2.send({ t: "resume", code });
  assert.equal((await b2.state()).phase, "play");
  const mover = s.turnId === s.me ? a : b2, other = mover === a ? b2 : a;
  await mover.act("reveal", { color: 0 });
  await mover.state((x) => x.table.length === 6);
  // O outro servidor tem cache velho: precisa recarregar antes de aplicar.
  const n = mover.s.table[0];
  await mover.act("ask", { n, kind: "pos" });
  await mover.state((x) => x.table.length === 5);
  await other.act("reveal", { color: 1 });
  const merged = await other.state((x) => x.table.length === 6);
  assert.ok(!merged.table.includes(n));
});

test("queda libera pular a vez só depois do prazo", async () => {
  const { url } = await boot(memoryStore(), { skipAfter: 300 });
  const { a, b } = await pair(url);
  await a.act("start");
  const s = await a.state((x) => x.phase === "play");
  await b.state((x) => x.phase === "play");
  const [turn, rest] = s.turnId === s.me ? [a, b] : [b, a];
  await rest.act("skip");
  await rest.until((m) => m.t === "err");
  turn.ws.close();
  assert.equal((await rest.state((x) => x.players.some((p) => !p.online))).canSkip, false);
  await rest.state((x) => x.canSkip);
  await rest.act("skip");
  assert.equal((await rest.state((x) => x.turnId === x.me)).step, "reveal");
});

test("remover alguém da sala avisa a pessoa; mensagens inválidas não derrubam nada", async () => {
  const { url } = await boot();
  const { a, b } = await pair(url);
  b.ws.send("lixo"); b.ws.send("null"); b.ws.send('{"t":"act","a":"constructor"}');
  assert.equal((await b.until((m) => m.t === "err")).key, "badAction");
  await a.act("kick", { id: b.s.me });
  await b.until((m) => m.t === "bye");
  assert.equal((await a.state((s) => s.players.length === 1)).players.length, 1);
});

test("a vitória vai para o perfil do vencedor, uma vez só, e volta ao entrar em outra sala", async () => {
  const store = memoryStore();
  const { url } = await boot(store);
  const a = new Client(url, "ana"), b = new Client(url, "bia"), key = (k) => k.repeat(30);
  await a.send({ t: "create", name: "Ana", profile: key("a"), look: { avatar: 4, wall: "ondas" } });
  const hello = await a.until((m) => m.t === "hello");
  assert.equal(hello.wins, 0);
  await b.send({ t: "join", code: hello.code, name: "Bia", profile: key("b"), look: { avatar: 1, rookie: true } });
  const lobby = await a.state((s) => s.players.length === 2);
  assert.deepEqual(lobby.players.map((p) => [p.look.avatar, p.look.wall, p.look.rookie]), [[4, "ondas", false], [1, "liso", true]]);
  await a.act("start");
  const nums = (await b.state((s) => s.phase === "play")).players[0].tiles.map((t) => t.n);
  await a.act("declare", { nums });
  const mine = await a.until((m) => m.t === "me");
  assert.deepEqual([mine.wins, mine.games, mine.coins, mine.gain], [1, 1, 3, { play: 1, win: 1, beat: 1 }]);
  const loser = await b.until((m) => m.t === "me");
  assert.deepEqual([loser.games, loser.coins, loser.gain], [1, 1, { play: 1, win: 0, beat: 0 }]);
  // Compra pela loja: quem está na sala recebe a novidade e já pode vestir.
  const shop = async (base, body) => { const res = await fetch(`${base.replace("ws:", "http:").replace("/ws", "/api/perfil")}`, { method: "POST", body: JSON.stringify(body) }); return [res.status, await res.json()]; };
  assert.deepEqual(await shop(url, { profile: key("b"), buy: "festa" }), [409, { err: "noCoins" }]);
  const bought = (await shop(url, { profile: key("a"), buy: "festa" }))[1];
  assert.deepEqual([bought.coins, bought.owned], [0, ["festa"]]);
  assert.deepEqual((await a.until((m) => m.t === "me" && m.owned.length)).owned, ["festa"]);
  await a.act("look", { look: { avatar: 0, gear: ["festa", "skate"] } });
  assert.deepEqual((await b.state((s) => s.players[0].look.gear.length)).players[0].look.gear, ["festa"]);
  for (const bad of ["{", "null", '{"profile":"x"}']) assert.ok((await fetch(url.replace("ws:", "http:").replace("/ws", "/api/perfil"), { method: "POST", body: bad })).status >= 400);
  assert.ok(![...store.profiles.map.keys()].some((k) => k.includes(key("a"))), "a chave secreta não é guardada");
  const again = new Client(url, "outra");
  await again.send({ t: "create", name: "Ana", profile: key("a") });
  assert.equal((await again.until((m) => m.t === "hello")).wins, 1);

  // Servidor que perdeu a memória: o passe guardado no aparelho devolve o progresso, e só para o dono.
  const blank = await boot();
  const back = new Client(blank.url, "volta"), thief = new Client(blank.url, "ladrao");
  await back.send({ t: "create", name: "Ana", profile: key("a"), pass: bought.pass });
  const kept = await back.until((m) => m.t === "hello");
  assert.deepEqual([kept.wins, kept.coins, kept.owned], [1, 0, ["festa"]]);
  assert.deepEqual((await shop(blank.url, { profile: key("a"), pass: mine.pass }))[1].owned, ["festa"], "um passe velho não desfaz a compra");
  await thief.send({ t: "create", name: "X", profile: key("x"), pass: mine.pass });
  assert.equal((await thief.until((m) => m.t === "hello")).wins, 0);
});

test("a lista mostra só salas públicas esperando gente, sem nomes", async () => {
  const { url } = await boot(memoryStore(), { ghostAfter: 250 });
  const list = async () => (await fetch(url.replace("ws:", "http:").replace("/ws", "/api/salas"))).json();
  await pair(url); // privada
  assert.deepEqual(await list(), []);
  const a = new Client(url, "ana2"), b = new Client(url, "bia2");
  await a.send({ t: "create", name: "Ana", open: true });
  const { code } = await a.until((m) => m.t === "hello");
  assert.deepEqual(await list(), [{ code, n: 1 }]);
  await b.send({ t: "join", code, name: "Bia" });
  await a.state((s) => s.players.length === 2 && s.open);
  assert.deepEqual(await list(), [{ code, n: 2 }]);
  // Quem some da sala de espera perde o lugar; se era quem criou, outra pessoa assume.
  a.ws.close();
  const left = await b.state((s) => s.players.length === 1);
  assert.equal(left.hostId, left.me);
  const c = new Client(url, "cid2");
  await c.send({ t: "join", code, name: "Cid" });
  await b.state((s) => s.players.length === 2);
  await b.act("start");
  await b.state((s) => s.phase === "play");
  assert.deepEqual(await list(), [], "partida em andamento não aparece");
});

test("a preparação anda sozinha pela rede, com bots, e o relógio joga por quem dorme", async () => {
  const { url } = await boot(memoryStore(), { botPace: 0.01, times: { wheel: 40, intro: 0, draft: 400, think: 40, turn: 40, clue: 60, show: 0, lag: 0, air: 0 } });
  const a = new Client(url, "ana");
  await a.send({ t: "create", name: "Ana" });
  await a.act("bots", { total: 4 });
  await a.state((s) => s.players.length === 4);
  await a.act("start");
  assert.ok((await a.state((s) => s.step === "wheel1")).spin.to);
  await a.state((s) => s.step === "own");
  await a.act("choose", { color: 2 });
  const s = await a.state((x) => x.phase === "play");
  assert.ok(s.players.every((p) => p.tiles.length === 5) && s.table.length === 5);
  assert.ok(s.players.find((p) => p.id === s.me).tiles.every((t) => t.n === undefined));
  const late = await a.state((x) => x.log.some((e) => e.t === "late" && e.p === x.me));
  assert.ok(late.log.some((e) => e.t === "reveal" && e.p === late.me && e.auto), "a multidão veio sozinha e o computador escolheu");
  assert.ok(!late.log.some((e) => ["pos", "cmp"].includes(e.t) && e.p === late.me), "ninguém pede a dica por ela");
});

test("caiu na própria vez: o relógio espera e volta com a pessoa; sinal mudo também conta", async () => {
  const { url } = await boot(memoryStore(), { heyEvery: 40, heyAfter: 150 });
  const { a, b, code } = await pair(url);
  await a.act("start");
  const s = await a.state((x) => x.phase === "play");
  await b.state((x) => x.phase === "play");
  const [turn, rest, key] = s.turnId === s.me ? [a, b, "ana"] : [b, a, "bia"];
  turn.ws.close();
  assert.equal((await rest.state((x) => x.pause)).pause.id, s.turnId);
  const again = new Client(url, key);
  await again.send({ t: "resume", code, hey: true }); // promete responder, mas fica mudo
  assert.ok((await rest.state((x) => !x.pause && x.players.every((p) => p.online))).due > Date.now() + 20_000);
  await again.until((m) => m.t === "hey");
  assert.equal((await rest.state((x) => x.pause)).turnId, s.turnId, "o servidor percebeu sozinho");
});

test("bot declara fora da vez, e o nível aparece para todos", async () => {
  const { rooms, url } = await boot(memoryStore(), { botPace: 0.002, times: { wheel: 5, intro: 0, draft: 20, think: 60, turn: 5, clue: 60, show: 0, lag: 0, air: 0, check: 5, vote: 20, final: 100 } });
  let loud = 0;
  for (let g = 0; g < 8 && !loud; g++) {
    const a = new Client(url, `ana${g}`);
    await a.send({ t: "create", name: "Ana" });
    await a.act("bots", { total: 4, level: "esperto" });
    assert.equal((await a.state((s) => s.players.length === 4)).level, "esperto");
    await a.act("start");
    let turn = 0;
    const end = await a.state((s) => { if (s.phase === "over") return true; if (s.turnId) turn = s.turnId; return false; });
    if (end.winReason === "exact" && turn && turn !== end.winnerId) loud++;
    a.ws.close();
  }
  assert.ok(loud > 0);
  rooms.shutdown();
});

test("a sala pública avisa o aparelho para não mostrar o código", async () => {
  const { url } = await boot();
  for (const open of [true, false]) {
    const c = new Client(url, open ? "aberta" : "fechada");
    await c.send({ t: "create", name: "Ana", token: c.token, open });
    assert.equal((await c.until((m) => m.t === "hello")).open, open);
  }
});
