// Regras do jogo. Módulo puro: não conhece rede nem banco de dados.
import { randomInt } from "node:crypto";
import { WALLS, cleanLook } from "../public/gear.js";

export const COLORS = ["verde", "rosa", "azul", "vermelho", "laranja"];
export const MAX_PLAYERS = 4;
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

export function newRoom(code, now, open = false) {
  return {
    code, open, createdAt: now, updatedAt: now, game: 0, phase: "lobby",
    hostId: null, starterId: null, nextId: 1, players: [], fill: 0,
    supply: [[], [], [], [], []], table: [], turn: 0, step: null,
    lastRevealed: null, log: [], logId: 0, winnerId: null, winReason: null,
    startedAt: 0, turnAt: 0, endedAt: 0,
  };
}

const present = (room) => room.players.filter((p) => !p.left);
const active = (room) => room.players.filter((p) => !p.left && !p.out);
const byId = (room, id) => room.players.find((p) => p.id === id);

export function addPlayer(room, token, rawName, { look, points = 0, pid = null, bot = false } = {}) {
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
  const player = { id: room.nextId++, token, name, pid, look: cleanLook(look, points), ...(bot && { bot: true }), ...blank() };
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
  for (let i = bots.length; i < want; i++) addPlayer(room, `bot-${room.nextId}`, free.pop(), { bot: true, look: { avatar: randomInt(5), wall: WALLS[randomInt(WALLS.length)] } });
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

function start(room, me, { isOnline, now = Date.now() }) {
  if (room.phase !== "lobby") fail("already");
  if (me.id !== room.hostId && isOnline(room.hostId)) fail("hostStarts");
  if (room.players.length < 2) fail("need2");
  const piles = COLORS.map((_, c) => shuffle(Array.from({ length: 12 }, (_, i) => i * 5 + c + 1)));
  for (const p of room.players) {
    Object.assign(p, blank());
    p.tiles = piles.map((pile) => pile.pop()).sort((a, b) => a - b);
  }
  room.table = piles.map((pile) => pile.pop());
  room.supply = piles;
  room.game++;
  room.phase = "play";
  room.winnerId = room.winReason = room.lastRevealed = null;
  room.log = [];
  const first = room.players.findIndex((p) => p.id === room.starterId);
  room.turn = first >= 0 ? first : randomInt(room.players.length);
  log(room, { t: "start", p: room.players[room.turn].id });
  room.startedAt = room.turnAt = now;
  room.endedAt = 0;
  beginTurn(room);
}

function beginTurn(room) {
  const supplyLeft = room.supply.some((pile) => pile.length);
  // Se alguém saiu no meio da vez, já há 6 abertos: não se revela outro.
  if (room.table.length < 6 && supplyLeft) room.step = "reveal";
  else room.step = room.table.length ? "ask" : "final";
}

function nextTurn(room) {
  do room.turn = (room.turn + 1) % room.players.length;
  while (room.players[room.turn].out || room.players[room.turn].left);
  beginTurn(room);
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

function reveal(room, me, { color }) {
  needTurn(room, me, "reveal");
  if (!Number.isInteger(color) || !room.supply[color]?.length) fail("noColor");
  const n = room.supply[color].pop();
  room.table.push(n);
  room.lastRevealed = n;
  me.tally.got.push(n);
  room.step = "ask";
  log(room, { t: "reveal", p: me.id, n });
}

function ask(room, me, { n, kind, by, slot, now }) {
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
  nextTurn(room);
}

function finish(room, winner, reason, now = Date.now()) {
  room.endedAt = now;
  room.phase = "over";
  room.step = null;
  room.winnerId = winner?.id ?? null;
  room.winReason = reason;
  log(room, { t: "win", p: room.winnerId, reason });
}

function dropFromPlay(room, me, now = Date.now()) {
  const alive = active(room);
  if (alive.length <= 1) finish(room, alive[0], "last", now);
  else if (room.players[room.turn].id === me.id) { room.turnAt = now; nextTurn(room); }
}

function declare(room, me, { nums, now }) {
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
  dropFromPlay(room, me, now);
}

function leave(room, me, { now } = {}) {
  if (room.phase === "play") {
    const wasActive = !me.out;
    me.left = true;
    log(room, { t: "left", p: me.id });
    if (wasActive) dropFromPlay(room, me, now);
  } else if (room.phase === "over") me.left = true;
  else room.players = room.players.filter((p) => p !== me);
  if (room.starterId === me.id) room.starterId = null;
  if (room.hostId === me.id) room.hostId = present(room).find((p) => !p.bot)?.id ?? null;
}

const ACTIONS = {
  start, reveal, ask, declare,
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
  bots(room, me, { total }) {
    if (room.phase !== "lobby" || me.id !== room.hostId) fail("hostBots");
    if (![0, 2, 3, 4].includes(total)) fail("badAction");
    room.fill = total;
    fit(room);
  },
  /** No fim, cada aparelho conta quantas vezes a pessoa riscou a prancheta. */
  tally(room, me, { x }) {
    if (room.phase !== "over" || me.tally.x !== null) fail("notNow");
    me.tally.x = Number.isInteger(x) ? Math.min(999, Math.max(0, x)) : 0;
  },
  starter(room, me, { id }) {
    if (room.phase !== "lobby" || me.id !== room.hostId) fail("hostStarter");
    room.starterId = byId(room, id)?.id ?? null;
  },
  look(room, me, { look, points }) {
    const next = cleanLook(look, points);
    // Quem recebeu ajuda não pode esconder o selo no meio da partida.
    if (room.phase === "play" && !me.out && me.look?.rookie) next.rookie = true;
    me.look = next;
  },
  skip(room, me, ctx) {
    if (room.phase !== "play" || !ctx.canSkip) fail("connected");
    log(room, { t: "skip", p: room.players[room.turn].id });
    room.turnAt = ctx.now ?? Date.now();
    nextTurn(room);
  },
  again(room) {
    if (room.phase !== "over") fail("notOver");
    room.players = present(room);
    for (const p of room.players) Object.assign(p, blank());
    Object.assign(room, { phase: "lobby", table: [], supply: [[], [], [], [], []], step: null, log: [], starterId: null });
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
    hostId: room.hostId, starterId: room.starterId,
    turnId: playing ? room.players[room.turn].id : null,
    step: room.step, table: room.table, supply: room.supply.map((pile) => pile.length),
    lastRevealed: room.lastRevealed, log: room.log,
    winnerId: room.winnerId, winReason: room.winReason,
    neighbors: playing ? neighborsOf(room, id) : [],
    canSkip: playing && canSkip, fill: room.fill ?? 0,
    ms: room.phase === "over" ? room.endedAt - room.startedAt : 0,
    players: room.players.map((p) => ({
      id: p.id, name: p.name, out: p.out, left: p.left, online: isOnline(p.id), guess: p.guess, bot: p.bot,
      tally: room.phase === "over" ? p.tally : undefined,
      look: p.look ?? cleanLook(),
      slots: p.slots, cmp: p.cmp,
      tiles: p.tiles.map((n) => (p.id === id && playing && !p.out ? { c: colorOf(n) } : { c: colorOf(n), n })),
    })),
  };
}
