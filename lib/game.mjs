// Regras do jogo. Módulo puro: não conhece rede nem banco de dados.
import { randomInt } from "node:crypto";
import { WALLS, cleanLook } from "../public/gear.js";

export const COLORS = ["verde", "rosa", "azul", "vermelho", "laranja"];
export const MAX_PLAYERS = 4;
// Prazos, em milissegundos. Quem manda no relógio é o servidor; `air` é a folga para a multidão abrir na preparação,
// `intro` é a abertura animada antes da primeira roleta, e `lag` a folga da internet.
// A vez tem três tempos: `think` com a mesa livre, `turn` para escolher o geleco na multidão e `clue` para pedir a dica
// (`show` é a folga da animação do número).
export const TIMES = { wheel: 6400, intro: 1900, draft: 30_000, think: 30_000, turn: 15_000, clue: 120_000, show: 3600, air: 1800, lag: 500 };
/** Relógios da sala, em segundos: quem criou escolhe. 0 = sem relógio. */
export const CLOCKS = { think: [15, 30, 60, 120], turn: [10, 15, 30, 60], clue: [60, 120, 180, 300] };
export function cleanClock(raw) {
  if (raw?.off) return { off: true, think: 0, turn: 0, clue: 0 };
  return Object.fromEntries(Object.entries(CLOCKS).map(([key, list]) => [key, list.includes(raw?.[key]) ? raw[key] : TIMES[key] / 1000]));
}
/** Duração de uma etapa nesta sala, sem as folgas. Sem escolha, valem os tempos do servidor. */
const lasts = (room, key, times) => (room.clock?.off ? 0 : room.clock && key !== "draft" ? room.clock[key] * 1000 : times[key]);
/** Liga o relógio da etapa: `span` é o que a pessoa vê; `slack`, a folga das animações e da internet. */
function wind(room, now, key, times, slack) {
  room.span = room.phase === "play" && (room.step === "final" || room.players[room.turn].bot) ? 0 : lasts(room, key, times);
  room.due = room.span ? now + room.span + slack : 0;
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

export function newRoom(code, now, open = false, clock = null) {
  return {
    code, open, clock: clock && cleanClock(clock), first: null, span: 0, createdAt: now, updatedAt: now, game: 0, phase: "lobby",
    hostId: null, nextId: 1, players: [], fill: 0, level: "facil",
    supply: [[], [], [], [], []], table: [], turn: 0, step: null,
    lastRevealed: null, log: [], logId: 0, winnerId: null, winReason: null,
    startedAt: 0, turnAt: 0, endedAt: 0, pickerId: null, spin: null, due: 0, called: false,
  };
}

const present = (room) => room.players.filter((p) => !p.left);
const active = (room) => room.players.filter((p) => !p.left && !p.out);
const byId = (room, id) => room.players.find((p) => p.id === id);

export function addPlayer(room, token, rawName, { look, owned = [], pid = null, bot = false } = {}) {
  if (room.phase !== "lobby") fail("started");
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
  const player = { id: room.nextId++, token, name, pid, look: cleanLook(look, owned), ...(bot && { bot: true }), ...blank() };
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
  out: false, left: false, guess: null,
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
  if (room.players.length < 2) fail("need2");
  const piles = COLORS.map((_, c) => shuffle(Array.from({ length: 12 }, (_, i) => i * 5 + c + 1)));
  for (const p of room.players) Object.assign(p, blank());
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
    Object.assign(room, { phase: "play", spin: null, startedAt: now, first: room.players[room.turn].id });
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
  if (room.phase === "pick") {
    for (const p of room.players) for (const c of missing(room, p)) take(room, p, c);
    advance(room, now, times);
  } else if (room.phase === "play" && room.step === "reveal" && !room.called) {
    gather(room, now, times); // acabou o tempo de pensar: a multidão vem sozinha
  } else if (room.phase === "play" && room.step === "reveal") {
    const colors = room.supply.map((pile, c) => (pile.length ? c : -1)).filter((c) => c >= 0);
    flip(room, room.players[room.turn], colors[randomInt(colors.length)], now, times, true);
  } else if (room.phase === "play" && room.step === "ask") {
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
    return finish(room, present(room)[0], "last", now);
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
  wind(room, now, room.step === "reveal" ? "think" : "clue", times, times.lag);
}

function nextTurn(room, now, times) {
  do room.turn = (room.turn + 1) % room.players.length;
  while (room.players[room.turn].out || room.players[room.turn].left);
  beginTurn(room, now, times);
}

function needTurn(room, me, step) {
  if (room.phase !== "play") fail("noGame");
  if (room.players[room.turn].id !== me.id) fail("notTurn");
  if (room.step !== step) fail("notNow");
}

export function neighborsOf(room, id) {
  const n = room.players.length;
  const at = room.players.findIndex((p) => p.id === id);
  const found = [];
  for (const dir of [1, -1]) {
    for (let k = 1; k < n; k++) {
      const p = room.players[(at + dir * k + n * k) % n];
      if (p.left) continue;
      if (!found.includes(p.id)) found.push(p.id);
      break;
    }
  }
  return found;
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

function ask(room, me, { n, kind, by, slot, now, times }) {
  needTurn(room, me, "ask");
  if (!room.table.includes(n)) fail("pickTable");
  if (!neighborsOf(room, me.id).includes(by)) fail("pickNeighbor");
  if (kind === "pos") {
    const at = me.tiles.filter((t) => t < n).length;
    me.slots[at].push(n);
    log(room, { t: "pos", p: me.id, by, n, slot: at });
  } else if (kind === "cmp") {
    if (!Number.isInteger(slot) || slot < 0 || slot > 4) fail("pickOwn");
    const same = dotsOf(me.tiles[slot]) === dotsOf(n);
    me.cmp[slot].push({ n, same });
    log(room, { t: "cmp", p: me.id, by, n, slot, c: colorOf(me.tiles[slot]), same });
  } else fail("notNow");
  room.table = room.table.filter((t) => t !== n);
  room.lastRevealed = null;
  me.tally[kind]++;
  clock(room, me, now);
  nextTurn(room, now, times);
}

function finish(room, winner, reason, now = Date.now()) {
  room.endedAt = now;
  room.phase = "over";
  room.step = room.spin = null;
  room.due = 0;
  room.winnerId = winner?.id ?? null;
  room.winReason = reason;
  log(room, { t: "win", p: room.winnerId, reason });
}

function dropFromPlay(room, me, now = Date.now(), times) {
  const alive = active(room);
  if (alive.length <= 1) finish(room, alive[0], "last", now);
  else if (room.players[room.turn].id === me.id) nextTurn(room, now, times);
}

function declare(room, me, { nums, now, times }) {
  if (room.phase !== "play") fail("noGame");
  if (me.out) fail("usedChance");
  if (!Array.isArray(nums) || nums.length !== 5 || nums.some((n) => !Number.isInteger(n) || n < 1 || n > 60)) {
    fail("fill5");
  }
  if (nums.some((n, i) => i && n <= nums[i - 1])) fail("ascending");
  me.guess = nums;
  if (nums.every((n, i) => n === me.tiles[i])) return finish(room, me, "exact", now);
  me.out = true;
  log(room, { t: "wrong", p: me.id, nums });
  dropFromPlay(room, me, now, times);
}

function leave(room, me, { now = Date.now(), times } = {}) {
  if (room.phase === "pick") {
    me.left = true;
    mend(room, me, now, times);
  } else if (room.phase === "play") {
    const wasActive = !me.out;
    me.left = true;
    log(room, { t: "left", p: me.id });
    if (wasActive) dropFromPlay(room, me, now, times);
  } else if (room.phase === "over") me.left = true;
  else room.players = room.players.filter((p) => p !== me);
  if (room.hostId === me.id) room.hostId = present(room).find((p) => !p.bot)?.id ?? null;
}

const ACTIONS = {
  start, choose, call, reveal, ask, declare,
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
  /** Quem criou a sala muda os relógios; no meio da partida, vale a partir da próxima etapa. */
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
    const next = cleanLook(look, owned);
    // Quem recebeu ajuda não pode esconder o selo no meio da partida.
    if (["pick", "play"].includes(room.phase) && !me.out && me.look?.rookie) next.rookie = true;
    me.look = next;
  },
  skip(room, me, ctx) {
    if (room.phase !== "play" || !ctx.canSkip) fail("connected");
    log(room, { t: "skip", p: room.players[room.turn].id });
    nextTurn(room, ctx.now, ctx.times);
  },
  again(room) {
    if (room.phase !== "over") fail("notOver");
    room.players = present(room);
    for (const p of room.players) Object.assign(p, blank());
    Object.assign(room, { phase: "lobby", table: [], supply: [[], [], [], [], []], step: null, log: [], pickerId: null, spin: null, due: 0 });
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
export function viewFor(room, id, { isOnline, canSkip }) {
  const playing = room.phase === "play";
  return {
    code: room.code, open: Boolean(room.open), game: room.game, phase: room.phase, me: id,
    hostId: room.hostId, pickerId: room.pickerId, spin: room.spin, due: room.due, span: room.span ?? 0, clock: room.clock ?? null,
    turnId: playing ? room.players[room.turn].id : null,
    step: room.step, called: Boolean(room.called), table: room.table, supply: room.supply.map((pile) => pile.length),
    lastRevealed: room.lastRevealed, log: room.log,
    winnerId: room.winnerId, winReason: room.winReason,
    neighbors: playing ? neighborsOf(room, id) : [],
    canSkip: playing && canSkip, fill: room.fill ?? 0, level: room.level ?? "facil",
    ms: room.phase === "over" ? room.endedAt - room.startedAt : 0,
    players: room.players.map((p) => ({
      id: p.id, name: p.name, out: p.out, left: p.left, online: isOnline(p.id), guess: p.guess, bot: p.bot,
      tally: room.phase === "over" ? p.tally : undefined,
      look: p.look ?? cleanLook(),
      slots: p.slots, cmp: p.cmp,
      tiles: p.tiles.map((n) => (p.id === id && (room.phase === "pick" || (playing && !p.out)) ? { c: colorOf(n) } : { c: colorOf(n), n })),
    })),
  };
}
