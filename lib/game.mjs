// Regras do jogo. Módulo puro: não conhece rede nem banco de dados.
import { randomInt } from "node:crypto";
import { PLAY_COIN, WALLS, cleanLook, earned } from "../public/gear.js";

export const COLORS = ["verde", "rosa", "azul", "vermelho", "laranja"];
export const MAX_PLAYERS = 4;
// Prazos, em milissegundos. Quem manda no relógio é o servidor; `air` é a folga para a multidão abrir na preparação,
// `intro` é a abertura animada antes da primeira roleta, e `lag` a folga da internet.
// A vez tem três tempos: `think` com a mesa livre, `turn` para escolher o geleco na multidão e `clue` para pedir a dica
// (`show` é a folga da animação do número).
export const TIMES = { wheel: 6400, intro: 1900, draft: 30_000, think: 30_000, turn: 15_000, clue: 120_000, show: 3600, air: 1800, lag: 500, check: 1000, vote: 30_000, final: 60_000 };
/** Quem cai na própria vez: o relógio espera até `once` por queda e `total` na partida. */
export const GRACE = { once: 15_000, total: 30_000 };
/** Modo da sala: Rookie para ninguém, para todos, ou cada um escolhe. */
export const MODES = ["classic", "mixed", "rookie"];
/** Relógios da sala, em segundos: quem criou escolhe. 0 = sem relógio. */
export const CLOCKS = { think: [15, 30, 60, 120], turn: [10, 15, 30, 60], clue: [60, 120, 180, 300] };
export function cleanClock(raw) {
  if (raw?.off) return { off: true, think: 0, turn: 0, clue: 0 };
  return Object.fromEntries(Object.entries(CLOCKS).map(([key, list]) => [key, list.includes(raw?.[key]) ? raw[key] : TIMES[key] / 1000]));
}
/** Duração de uma etapa nesta partida, sem as folgas. `run` é a cópia dos relógios feita no começo: mudar depois só vale na próxima. */
const lasts = (room, key, times) => (key === "final" ? times.final ?? TIMES.final : room.run?.off ? 0 : room.run && key !== "draft" ? room.run[key] * 1000 : times[key]);
/** Liga o relógio da etapa: `span` é o que a pessoa vê; `slack`, a folga das animações e da internet. */
function wind(room, now, key, times, slack) {
  room.span = room.phase === "play" && key !== "final" && room.players[room.turn].bot ? 0 : lasts(room, key, times);
  room.due = room.span ? now + room.span + slack : 0;
  room.woundAt = now;
}

export const colorOf = (n) => (n - 1) % 5;
// Tabela da prancheta original: cada coluna de 5 números tem 1, 2, 3, 1, 2, 3... pontinhos.
export const dotsOf = (n) => (Math.floor((n - 1) / 5) % 3) + 1;

// A mensagem é uma chave: cada aparelho traduz para o seu idioma (public/i18n.js).
export class GameError extends Error {}
const fail = (msg) => { throw new GameError(msg); };

function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

export function cleanName(raw) {
  const name = String(raw ?? "").replace(/[\p{C}\s]+/gu, " ").trim();
  return [...name].slice(0, 14).join("").trim() || fail("name");
}

export function newRoom(code, now, open = false, clock = null, mode = "mixed") {
  return {
    code, open, clock: clock && cleanClock(clock), run: null, mode: MODES.includes(mode) ? mode : "mixed", humans: 0, base: 0, seat: 0,
    hold: null, pause: null, claims: [], votes: {}, quit: 0, first: null, span: 0, createdAt: now, updatedAt: now, game: 0, phase: "lobby",
    hostId: null, nextId: 1, players: [], fill: 0, level: "facil",
    supply: [[], [], [], [], []], table: [], turn: 0, step: null,
    lastRevealed: null, log: [], logId: 0, winnerId: null, winReason: null,
    startedAt: 0, turnAt: 0, endedAt: 0, pickerId: null, spin: null, due: 0, called: false,
  };
}

const present = (room) => room.players.filter((p) => !p.left);
/** Ainda disputa: não saiu, não errou, não se classificou e não desistiu na votação. */
export const alive = (p) => !p.left && !p.out && !p.place && !p.done;
const active = (room) => room.players.filter(alive);
/** O modo Rookie que vale para a pessoa: na sala, o que valeria se começasse agora; na partida, o que foi travado no começo. */
export const rookieOf = (room, p) => !p.bot && (room.phase !== "lobby" ? Boolean(p.rk) : room.mode === "mixed" ? Boolean(p.look?.rookie) : room.mode === "rookie");
const byId = (room, id) => room.players.find((p) => p.id === id);

export function addPlayer(room, token, rawName, { look, owned = [], pid = null, tag = "", mute = [], bot = false } = {}) {
  if (room.phase !== "lobby") fail("started");
  // Sala pública: quem bloqueou alguém não cai na mesma mesa, para nenhum dos dois lados.
  if (!bot && room.open && room.players.some((p) => !p.bot && !p.left && (mute.includes(p.tag) || p.mute?.includes(tag)))) fail("blockedRoom");
  // Gente tem preferência: o último bot cede o lugar.
  if (!bot && room.players.length >= Math.min(MAX_PLAYERS, room.fill || MAX_PLAYERS)) {
    const last = room.players.findLastIndex((p) => p.bot);
    if (last >= 0) room.players.splice(last, 1);
  }
  if (room.players.length >= MAX_PLAYERS) fail("full");
  let name = cleanName(rawName);
  for (let i = 2; room.players.some((p) => p.name.toLowerCase() === name.toLowerCase()); i++) {
    name = `${[...cleanName(rawName)].slice(0, 12).join("")} ${i}`;
  }
  const player = { id: room.nextId++, token, name, pid, tag, mute, look: cleanLook(look, owned), ...(bot && { bot: true }), ...blank() };
  room.players.push(player);
  if (!bot) room.hostId ??= player.id;
  return player;
}

const BOT_NAMES = ["Pudim", "Jujuba", "Slimy", "Bolha", "Gommo", "Blobby", "Melequinha", "Squish"];
/** Completa a mesa com bots até `room.fill` lugares, ou tira os que sobram. */
function fit(room) {
  const people = room.players.filter((p) => !p.bot).length, want = Math.max(0, (room.fill || 0) - people);
  const bots = room.players.filter((p) => p.bot);
  for (const p of bots.slice(want)) leave(room, p);
  const free = shuffle(BOT_NAMES.filter((n) => !room.players.some((p) => p.name === n)));
  for (let i = bots.length; i < want; i++) {
    const wall = WALLS[randomInt(WALLS.length)].id; // bots também desfilam os fundos da loja
    addPlayer(room, `bot-${room.nextId}`, free.pop(), { bot: true, look: { avatar: randomInt(5), wall }, owned: [wall] });
  }
}

const blank = () => ({
  tiles: [], slots: [[], [], [], [], [], []], cmp: [[], [], [], [], []],
  out: false, left: false, after: false, away: false, guess: null, place: 0, done: false, rk: false, grace: 0,
  paid: { prize: false, play: false, mark: false }, earned: null,
  // Contas da partida, para as estatísticas do final. x = quanto riscou (o aparelho conta e avisa no fim).
  tally: { turns: 0, ms: 0, slow: 0, fast: 0, pos: 0, cmp: 0, got: [], x: null },
});

function log(room, entry) {
  room.log.push({ id: ++room.logId, ...entry });
  if (room.log.length > 80) room.log.shift();
}

function start(room, me, { isOnline, now = Date.now(), times }) {
  if (room.phase !== "lobby") fail("already");
  if (me.id !== room.hostId && isOnline(room.hostId)) fail("hostStarts");
  // Quem ainda olha o resultado da partida anterior não é arrastado para outra: a mesa espera, ou segue sem quem caiu.
  me.away = false;
  if (room.players.some((p) => p.away && isOnline(p.id))) fail("watching");
  const lost = room.players.filter((p) => p.away);
  for (const p of lost) leave(room, p);
  if (lost.length) fit(room);
  if (room.players.length < 2) fail("need2");
  const piles = COLORS.map((_, c) => shuffle(Array.from({ length: 12 }, (_, i) => i * 5 + c + 1)));
  for (const p of room.players) { const rk = rookieOf(room, p); Object.assign(p, blank(), { rk }); }
  Object.assign(room, { run: room.clock, humans: room.players.filter((p) => !p.bot).length, hold: null, pause: null, claims: [], votes: {}, quit: 0 });
  room.table = [];
  room.supply = piles;
  room.game++;
  room.phase = "pick";
  room.winnerId = room.winReason = room.lastRevealed = null;
  room.log = [];
  room.startedAt = room.endedAt = 0;
  spin(room, "wheel1", now, times);
}

// ---------- preparação: roleta, 5 do meio, 5 de cada pessoa, roleta ----------
/** Sorteia alguém. `r` é onde o ponteiro para dentro da fatia: todos os aparelhos giram igual. */
function spin(room, step, now, times = TIMES) {
  const list = present(room), to = list[randomInt(list.length)];
  Object.assign(room, { step, spin: { to: to.id, r: randomInt(1000) / 1000, ms: times.wheel }, due: now + times.wheel });
  if (step === "wheel1") { room.pickerId = to.id; room.due += times.intro ?? 0; }
  else room.turn = room.players.indexOf(to);
}
/** Quem ainda precisa escolher, e quais cores faltam a essa pessoa. */
export function missing(room, p) {
  if (room.phase !== "pick" || p.left || (room.step === "middle" ? p.id !== room.pickerId : room.step !== "own")) return [];
  const have = (room.step === "middle" ? room.table : p.tiles).map(colorOf);
  return [0, 1, 2, 3, 4].filter((c) => !have.includes(c));
}
function take(room, p, color) {
  const n = room.supply[color].pop();
  if (room.step === "middle") room.table.push(n);
  else p.tiles = [...p.tiles, n].sort((a, b) => a - b);
}
function advance(room, now, times = TIMES) {
  if (room.step === "wheel1") { Object.assign(room, { step: "middle", spin: null }); wind(room, now, "draft", times, times.air); }
  else if (room.step === "middle") { room.step = "own"; wind(room, now, "draft", times, times.air); }
  else if (room.step === "own") spin(room, "wheel2", now, times);
  else {
    Object.assign(room, { phase: "play", spin: null, startedAt: now, first: room.players[room.turn].id, base: room.turn, seat: 0 });
    log(room, { t: "start", p: room.players[room.turn].id });
    beginTurn(room, now, times);
  }
}
function choose(room, me, { color, now = Date.now(), times }) {
  if (!missing(room, me).includes(color)) fail("notNow");
  take(room, me, color);
  if (!room.players.some((p) => missing(room, p).length)) advance(room, now, times);
}
/** O prazo acabou: o computador resolve o que faltou. Devolve false se ainda não é hora. */
export function expire(room, { now = Date.now(), times } = {}) {
  if (!room.due || now < room.due) return false;
  if (room.pause) return back(room, null, { now }); // acabou a tolerância: o relógio volta a andar sem a pessoa
  if (room.phase === "pick") {
    for (const p of room.players) for (const c of missing(room, p)) take(room, p, c);
    advance(room, now, times);
  } else if (room.phase === "play" && room.step === "reveal" && !room.called) {
    gather(room, now, times); // acabou o tempo de pensar: a multidão vem sozinha
  } else if (room.phase === "play" && room.step === "reveal") {
    const colors = room.supply.map((pile, c) => (pile.length ? c : -1)).filter((c) => c >= 0);
    flip(room, room.players[room.turn], colors[randomInt(colors.length)], now, times, true);
  } else if (room.phase === "play" && room.step === "check") resolve(room, now, times);
  else if (room.phase === "play" && room.step === "vote") closeVote(room, now, times);
  else if (room.phase === "play" && room.step === "final") finish(room, "time", now);
  else if (room.phase === "play" && room.step === "ask") {
    // Dois minutos sem pedir a dica: a vez passa, e ninguém pergunta por essa pessoa.
    log(room, { t: "late", p: room.players[room.turn].id });
    room.lastRevealed = null;
    nextTurn(room, now, times);
  } else room.due = 0;
}
/** Sem relógio, quem caiu na preparação não pode segurar a mesa: o computador pega os que faltam a essa pessoa. */
export function cover(room, id, { now = Date.now(), times } = {}) {
  const p = byId(room, id), colors = p ? missing(room, p) : [];
  if (!colors.length) return false;
  for (const c of colors) take(room, p, c);
  if (!room.players.some((q) => missing(room, q).length)) advance(room, now, times);
}
/** Alguém saiu durante a preparação: a mesa segue sem essa pessoa. */
function mend(room, me, now, times) {
  if (present(room).length < 2) {
    room.startedAt ||= now;
    for (const p of room.players) for (let c = 0; c < 5; c++) if (!p.tiles.some((n) => colorOf(n) === c)) p.tiles = [...p.tiles, room.supply[c].pop()].sort((a, b) => a - b);
    return finish(room, "setup", now); // a partida nem começou: sem vencedor, só a moeda de quem ficou
  }
  if (room.spin?.to === me.id) return spin(room, room.step, now, times);
  if (room.step === "middle" && room.pickerId === me.id) {
    for (let c = 0; c < 5; c++) if (!room.table.some((n) => colorOf(n) === c)) take(room, me, c);
    advance(room, now, times);
  } else if (room.step === "own" && !room.players.some((p) => missing(room, p).length)) advance(room, now, times);
}

function beginTurn(room, now = Date.now(), times = TIMES) {
  room.turnAt = now;
  room.called = false;
  const supplyLeft = room.supply.some((pile) => pile.length);
  // Se alguém saiu no meio da vez, já há 6 abertos: não se revela outro.
  if (room.table.length < 6 && supplyLeft) room.step = "reveal";
  else room.step = room.table.length ? "ask" : "final";
  wind(room, now, { reveal: "think", ask: "clue", final: "final" }[room.step], times, times.lag);
}

/** A ordem vai e volta: A B C, C B A, A B C... Quem já não joga é pulado. */
function nextTurn(room, now, times) {
  if (room.pause) back(room, null, { now });
  const n = room.players.length;
  do {
    const i = ++room.seat % n, back = Math.floor(room.seat / n) % 2;
    room.turn = (room.base + (back ? n - 1 - i : i)) % n;
  } while (!alive(room.players[room.turn]));
  beginTurn(room, now, times);
}

function needTurn(room, me, step) {
  if (room.phase !== "play") fail("noGame");
  if (room.players[room.turn].id !== me.id) fail("notTurn");
  if (room.step !== step) fail("notNow");
}

/** Fecha a conta de tempo de quem acabou de jogar. */
function clock(room, me, now = Date.now()) {
  const ms = Math.max(0, now - room.turnAt), t = me.tally;
  t.turns++; t.ms += ms; t.slow = Math.max(t.slow, ms); t.fast = t.fast ? Math.min(t.fast, ms) : ms;
  room.turnAt = now;
}

/** Hora da multidão: começa o tempo de escolher. */
function gather(room, now = Date.now(), times = TIMES) {
  room.called = true;
  wind(room, now, "turn", times, times.air);
}
/** A pessoa terminou de pensar antes do prazo e foi escolher. Apertar de novo não dá tempo extra. */
function call(room, me, { now, times }) {
  needTurn(room, me, "reveal");
  if (!room.called) gather(room, now, times);
}

function reveal(room, me, { color, now, times }) {
  needTurn(room, me, "reveal");
  if (!Number.isInteger(color) || !room.supply[color]?.length) fail("noColor");
  flip(room, me, color, now, times);
}
function flip(room, me, color, now = Date.now(), times = TIMES, auto = false) {
  const n = room.supply[color].pop();
  room.table.push(n);
  room.lastRevealed = n;
  me.tally.got.push(n);
  room.step = "ask";
  wind(room, now, "clue", times, times.show);
  log(room, { t: "reveal", p: me.id, n, ...(auto && { auto }) });
}

function ask(room, me, { n, kind, slot, now, times }) {
  needTurn(room, me, "ask");
  if (!room.table.includes(n)) fail("pickTable");
  if (kind === "pos") {
    const at = me.tiles.filter((t) => t < n).length;
    me.slots[at].push(n);
    log(room, { t: "pos", p: me.id, n, slot: at });
  } else if (kind === "cmp") {
    if (!Number.isInteger(slot) || slot < 0 || slot > 4) fail("pickOwn");
    const same = dotsOf(me.tiles[slot]) === dotsOf(n);
    me.cmp[slot].push({ n, same });
    log(room, { t: "cmp", p: me.id, n, slot, c: colorOf(me.tiles[slot]), same });
  } else fail("notNow");
  room.table = room.table.filter((t) => t !== n);
  room.lastRevealed = null;
  me.tally[kind]++;
  clock(room, me, now);
  nextTurn(room, now, times);
}

/** Acabou. `reason` só conta quando ninguém venceu: time (relógio final), bots (só sobraram bots) ou setup (todos saíram antes de começar). */
function finish(room, reason, now = Date.now()) {
  Object.assign(room, { endedAt: now, phase: "over", step: null, spin: null, due: 0, hold: null, pause: null, claims: [] });
  room.winReason ??= reason;
  if (!room.winnerId) log(room, { t: "end", reason });
}

// ---------- declarar, classificar e continuar ----------
/** Para o relógio da vez e abre uma etapa de todos (conferir ou votar). A vez volta depois, do mesmo ponto. */
function freeze(room, step, now, ms) {
  if (room.pause) back(room, null, { now });
  room.hold ??= { step: room.step, span: room.span, left: room.due ? Math.max(1, room.due - now) : 0, at: now };
  Object.assign(room, { step, span: ms, due: now + ms });
}
function thaw(room, now, times) {
  const { step, span, left, at } = room.hold;
  Object.assign(room, { step, span, due: left ? now + left : 0, hold: null, woundAt: now });
  room.turnAt += now - at;
  if (step !== "final" && !alive(room.players[room.turn])) nextTurn(room, now, times);
}
function award(room, list, reason) {
  const place = 1 + room.players.filter((p) => p.place).length; // empate: dois em 1º, o próximo é o 3º
  for (const p of list) { p.place = place; log(room, { t: "win", p: p.id, place, reason, ...(list.length > 1 && { tie: true }) }); }
  if (place === 1) Object.assign(room, { winnerId: list[0].id, winReason: reason });
}
/** Alguém se classificou, errou ou saiu: a disputa segue, vai a votos ou acaba? */
function settleTable(room, now, times, placed = false) {
  const rest = active(room);
  if (rest.length === 1) award(room, rest, "last");
  if (rest.length <= 1) return finish(room, null, now);
  if (!rest.some((p) => !p.bot)) return finish(room, "bots", now);
  if (placed) {
    room.votes = Object.fromEntries(rest.filter((p) => p.bot).map((p) => [p.id, true]));
    room.quit = 0;
    return freeze(room, "vote", now, times?.vote ?? TIMES.vote);
  }
  if (room.hold) return thaw(room, now, times);
  if (room.step !== "final" && !alive(room.players[room.turn])) nextTurn(room, now, times);
}
const right = (p, nums) => nums.every((n, i) => n === p.tiles[i]);
function melt(room, p, nums) {
  Object.assign(p, { guess: nums, out: true });
  log(room, { t: "wrong", p: p.id, nums });
}
/** Fim da janela de 1 segundo: tudo o que chegou nela é revelado junto. */
function resolve(room, now, times) {
  const claims = room.claims.map(({ id, nums }) => ({ p: byId(room, id), nums })).filter(({ p }) => !p.left), good = claims.filter(({ p, nums }) => right(p, nums));
  room.claims = [];
  for (const c of claims) if (!good.includes(c)) melt(room, c.p, c.nums);
  for (const { p, nums } of good) p.guess = nums;
  if (good.length) award(room, good.map(({ p }) => p), "exact");
  settleTable(room, now, times, good.length > 0);
}
/** A fila vai do menor para o maior: fora de ordem é errar, sem aviso nem segunda chance. */
function declare(room, me, { nums, now = Date.now(), times }) {
  if (room.phase !== "play") fail("noGame");
  if (!alive(me) || room.claims.some((c) => c.id === me.id)) fail("usedChance");
  if (room.step === "vote") fail("notNow");
  if (!Array.isArray(nums) || nums.length !== 5 || nums.some((n) => !Number.isInteger(n) || n < 1 || n > 60)) {
    fail("fill5");
  }
  if (room.step === "check") return void room.claims.push({ id: me.id, nums });
  if (right(me, nums)) {
    room.claims = [{ id: me.id, nums }];
    return freeze(room, "check", now, times?.check ?? TIMES.check);
  }
  melt(room, me, nums);
  settleTable(room, now, times);
}
function vote(room, me, { yes, now = Date.now(), times }) {
  if (room.phase !== "play" || room.step !== "vote" || !alive(me) || me.id in room.votes) fail("notNow");
  room.votes[me.id] = yes === true;
  if (yes !== true) { me.done = true; room.quit++; }
  if (active(room).every((p) => p.id in room.votes)) closeVote(room, now, times);
}
/** Quem não respondeu não continua. Sobrar um só porque os outros desistiram na votação não dá colocação. */
function closeVote(room, now, times) {
  for (const p of active(room)) if (!(p.id in room.votes)) { p.done = true; room.quit++; }
  if (active(room).length === 1 && room.quit) return finish(room, null, now);
  settleTable(room, now, times);
}

// ---------- quedas ----------
/** Caiu na própria vez: o relógio espera um pouco. `since` é quando deu o último sinal. */
export function hang(room, id, { now = Date.now(), since = now } = {}) {
  const p = byId(room, id);
  if (!p || room.phase !== "play" || room.pause || !room.due || !["reveal", "ask"].includes(room.step) || room.players[room.turn] !== p) return false;
  const allow = Math.min(GRACE.once, GRACE.total - p.grace), at = Math.min(now, Math.max(since, room.woundAt));
  if (allow <= 0) return false;
  room.pause = { id, at, allow, left: Math.max(1, room.due - at) };
  room.due = Math.max(now, at + allow);
}
/** Voltou, ou a tolerância acabou: a vez continua com o tempo que restava. */
export function back(room, id, { now = Date.now() } = {}) {
  if (!room.pause || (id && room.pause.id !== id)) return false;
  const { at, allow, left } = room.pause, used = Math.min(allow, now - at);
  byId(room, room.pause.id).grace += used;
  room.due = at + used + left;
  room.turnAt += used;
  room.pause = null;
}

// ---------- moedas ----------
/**
 * O que cada pessoa acabou de garantir. A colocação paga na hora; a moeda de participação, a partir do 1º lugar, para
 * quem terminou a sua parte e está conectado. Quem abandona não recebe; quem voltou a tempo recebe.
 * `mark`: como a partida acabou para a pessoa, uma vez só, para o histórico dela (sair no meio também conta).
 */
export function settle(room, isOnline, now = Date.now()) {
  if (room.phase !== "play" && room.phase !== "over") return [];
  const over = room.phase === "over", open = over || room.players.some((p) => p.place), pay = [];
  for (const p of room.players) {
    if (p.bot) continue;
    let mark = null;
    if (!p.paid.mark && (over || !alive(p)) && room.winReason !== "setup") {
      p.paid.mark = true;
      const won = p.place === 1;
      mark = { won, melted: p.out, people: room.humans > 1, ms: won && p.guess ? Math.max(1, now - room.startedAt) : 0 };
    }
    if (p.left) { if (mark) pay.push({ id: p.id, pid: p.pid, coins: 0, won: false, mark }); continue; }
    const gain = { play: 0, win: 0, beat: 0 }, won = p.place === 1 && !p.paid.prize;
    if (p.place && !p.paid.prize) {
      p.paid.prize = true;
      Object.assign(gain, earned(p.place, room.humans, room.players.filter((q) => !q.bot && q.place && q.place <= p.place).length));
    }
    if (open && !p.paid.play && (over || !alive(p)) && isOnline(p.id)) { p.paid.play = true; gain.play = PLAY_COIN; }
    if (!won && !gain.play && !gain.win && !gain.beat) { if (mark) pay.push({ id: p.id, pid: p.pid, coins: 0, won: false, mark }); continue; }
    p.earned = Object.fromEntries(Object.entries(gain).map(([k, n]) => [k, n + (p.earned?.[k] ?? 0)]));
    pay.push({ id: p.id, pid: p.pid, coins: gain.play + gain.win + gain.beat, won, mark });
  }
  return pay;
}

function leave(room, me, { now = Date.now(), times } = {}) {
  if (room.phase === "pick") {
    me.left = true;
    mend(room, me, now, times);
  } else if (room.phase === "play") {
    const playing = alive(me);
    me.left = true;
    log(room, { t: "left", p: me.id });
    if (playing && room.step === "vote") { if (active(room).every((p) => p.id in room.votes)) closeVote(room, now, times); else if (active(room).length < 2) { if (room.quit) finish(room, null, now); else settleTable(room, now, times); } }
    else if (playing && room.step !== "check") settleTable(room, now, times);
  } else if (room.phase === "over") me.left = me.after = true; // jogou até o fim: o resultado continua mostrando a pessoa
  else room.players = room.players.filter((p) => p !== me);
  if (room.hostId === me.id) room.hostId = present(room).find((p) => !p.bot)?.id ?? null;
}

const ACTIONS = {
  start, choose, call, reveal, ask, declare, vote,
  leave(room, me, ctx) {
    leave(room, me, ctx);
    if (room.phase === "lobby" && people(room)) fit(room); // um bot cobre quem saiu
  },
  kick(room, me, { id }) {
    if (room.phase !== "lobby" || me.id !== room.hostId || id === me.id) fail("cantKick");
    const target = byId(room, id) ?? fail("goneAlready");
    leave(room, target);
    if (target.bot) room.fill = room.players.length;
    else fit(room);
  },
  /** Mesa de `total` lugares: os que faltarem viram bots. 0 = só gente. */
  bots(room, me, { total, level = room.level ?? "facil" }) {
    if (room.phase !== "lobby" || me.id !== room.hostId) fail("hostBots");
    if (![0, 2, 3, 4].includes(total) || !["facil", "normal", "esperto"].includes(level)) fail("badAction");
    Object.assign(room, { fill: total, level });
    fit(room);
  },
  /** Rookie para ninguém, para todos ou à escolha de cada um. Só antes de começar. */
  mode(room, me, { mode }) {
    if (me.id !== room.hostId) fail("hostMode");
    if (room.phase !== "lobby" || !MODES.includes(mode)) fail("notNow");
    room.mode = mode;
  },
  /** Quem criou a sala muda os relógios; no meio de uma partida, só vale na próxima. */
  clock(room, me, { clock }) {
    if (me.id !== room.hostId) fail("hostClock");
    room.clock = cleanClock(clock);
  },
  /** No fim, cada aparelho conta quantas vezes a pessoa riscou a prancheta. */
  tally(room, me, { x }) {
    if (room.phase !== "over" || me.tally.x !== null) fail("notNow");
    me.tally.x = Number.isInteger(x) ? Math.min(999, Math.max(0, x)) : 0;
  },
  look(room, me, { look, owned }) {
    me.look = cleanLook(look, owned); // o modo Rookie desta partida já foi travado no começo (rookieOf)
  },
  skip(room, me, ctx) {
    if (room.phase !== "play" || !["reveal", "ask"].includes(room.step) || !ctx.canSkip) fail("connected");
    log(room, { t: "skip", p: room.players[room.turn].id });
    nextTurn(room, ctx.now, ctx.times);
  },
  /** Volta para a sala de espera. Só quem apertou volta: os outros ficam no resultado (`away`) até quererem. */
  again(room, me) {
    if (room.phase === "lobby" && me.away) return void (me.away = false);
    if (room.phase !== "over") fail("notOver");
    room.players = present(room);
    for (const p of room.players) Object.assign(p, blank(), { away: !p.bot && p !== me });
    Object.assign(room, { phase: "lobby", table: [], supply: [[], [], [], [], []], step: null, log: [], pickerId: null, spin: null, due: 0, run: null, winnerId: null, winReason: null });
    fit(room);
  },
};

/** Só gente conta como lugar ocupado: bots dão a vez. */
export const people = (room) => room.players.filter((p) => !p.bot && !p.left).length;
/** Aparece na lista pública: sala aberta, ainda esperando gente. */
export const joinable = (room) => Boolean(room.open) && room.phase === "lobby" && people(room) < MAX_PLAYERS;

export function act(room, playerId, action, args, ctx) {
  const me = byId(room, playerId);
  if (!me || me.left) fail("notInRoom");
  if (!Object.hasOwn(ACTIONS, action)) fail("badAction");
  ACTIONS[action](room, me, { ...args, ...ctx });
}

// O que cada pessoa pode ver. Os próprios números NUNCA saem do servidor durante o jogo.
export function viewFor(room, id, { isOnline, canSkip, career }) {
  const muted = byId(room, id)?.mute ?? [];
  const playing = room.phase === "play", turning = playing && ["reveal", "ask"].includes(room.step);
  return {
    code: room.code, open: Boolean(room.open), game: room.game, phase: room.phase, me: id,
    hostId: room.hostId, pickerId: room.pickerId, spin: room.spin, due: room.due, span: room.span ?? 0, clock: room.clock ?? null,
    turnId: turning ? room.players[room.turn].id : null,
    step: room.step, called: Boolean(room.called), table: room.table, supply: room.supply.map((pile) => pile.length),
    lastRevealed: room.lastRevealed, log: room.log,
    winnerId: room.winnerId, winReason: room.winReason,
    mode: room.mode ?? "mixed", training: room.phase !== "lobby" && room.humans === 1,
    pause: room.pause && { id: room.pause.id, left: room.pause.left },
    claims: room.claims.map((c) => c.id), votes: playing && room.step === "vote" ? room.votes : null, nextPlace: 1 + room.players.filter((p) => p.place).length,
    canSkip: turning && canSkip, fill: room.fill ?? 0, level: room.level ?? "facil",
    ms: room.phase === "over" ? room.endedAt - room.startedAt : 0,
    players: room.players.map((p) => ({
      id: p.id, name: !p.bot && muted.includes(p.tag) ? "" : p.name, out: p.out, left: p.left && !p.after, gone: Boolean(p.after), away: Boolean(p.away), online: isOnline(p.id), guess: p.guess, bot: p.bot, place: p.place, done: p.done,
      earned: p.id === id ? p.earned : undefined,
      career: room.phase === "lobby" ? career?.(p.id) : undefined, // histórico, sem moedas: só na sala, antes de começar
      tally: room.phase === "over" ? p.tally : undefined,
      look: { ...(p.look ?? cleanLook()), rookie: rookieOf(room, p) },
      slots: p.slots, cmp: p.cmp,
      tiles: p.tiles.map((n) => (p.id === id && (room.phase === "pick" || (playing && alive(p))) ? { c: colorOf(n) } : { c: colorOf(n), n })),
    })),
  };
}
