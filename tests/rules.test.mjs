// As regras de dezembro de 2026: ordem que vai e volta, empate, votação, relógio final, quedas e moedas.
import assert from "node:assert/strict";
import { test } from "node:test";
import { GRACE, TIMES, act, addPlayer, back, expire, hang, newRoom, settle, viewFor } from "../lib/game.mjs";
import { deal } from "./deal.mjs";

const T0 = 1e6, on = () => true;
function table(n, bots = 0) {
  const room = newRoom("TEST", 0), ps = Array.from({ length: n }, (_, i) => addPlayer(room, `t${i}`, `P${i}`, { pid: `p${i}` }));
  if (bots) { act(room, 1, "bots", { total: n + bots }, { isOnline: on }); }
  const all = room.players, bank = Object.fromEntries(all.map((p) => [p.id, 0])), off = new Set();
  const pay = () => settle(room, (id) => !off.has(id)).forEach((k) => { bank[k.id] += k.coins; });
  const go = (p, a, args = {}, now = T0) => { act(room, p.id, a, args, { isOnline: on, canSkip: true, now }); pay(); };
  const tick = (now = room.due) => { const r = expire(room, { now }); pay(); return r; };
  go(all[0], "start"); deal(room, all[0].id, T0);
  const good = (p, now) => go(p, "declare", { nums: p.tiles }, now), bad = (p, now) => go(p, "declare", { nums: [1, 2, 3, 4, p.tiles[4] === 60 ? 59 : 60] }, now);
  return { room, ps: all, go, tick, good, bad, bank, off, coins: () => all.map((p) => bank[p.id]) };
}

test("a ordem vai e volta a cada rodada e pula quem já não joga", () => {
  for (const [n, want] of [[2, "01100110"], [3, "012210012"], [4, "012332100123"]]) {
    const { room, go } = table(n);
    let seen = "";
    for (const _ of want) { seen += room.turn; go(room.players[room.turn], "skip"); }
    assert.equal(seen, want);
  }
  const { room, ps, go, bad } = table(4);
  bad(ps[2]);
  let seen = "";
  for (let i = 0; i < 9; i++) { seen += room.turn; go(room.players[room.turn], "skip"); }
  assert.equal(seen, "013310013");
});

test("declaração certa abre 1 segundo: quem mais acertar empata, quem errar derrete, e nada vaza antes", () => {
  const { room, ps, go, tick, good, bad, coins } = table(4), due = room.due;
  good(ps[2], T0 + 5000);
  assert.deepEqual([room.phase, room.step, room.due], ["play", "check", T0 + 5000 + TIMES.check]);
  good(ps[0], T0 + 5400); bad(ps[1], T0 + 5500);
  assert.throws(() => good(ps[2], T0 + 5600), /usedChance/);
  assert.throws(() => go(ps[0], "reveal", { color: 0 }), /notNow/);
  const v = viewFor(room, ps[0].id, { isOnline: on });
  assert.ok(v.players[0].tiles.every((t) => !t.n) && v.players.every((p) => !p.guess && !p.out), "nem o erro aparece antes da hora");
  assert.equal(tick(T0 + 5900), false);
  tick();
  assert.deepEqual(ps.map((p) => [p.place, p.out]), [[1, false], [0, true], [1, false], [3, false]]);
  assert.equal(room.phase, "over", "só sobrou um: fica em 3º sem votação");
  assert.deepEqual(coins(), [4, 1, 4, 2]);
  assert.ok(due);
});

test("empate em 1º com quatro pessoas: 4, 4, 2 e 1 moedas", () => {
  const { room, ps, go, tick, good, coins } = table(4);
  good(ps[0]); good(ps[1]); tick();
  assert.deepEqual([room.step, viewFor(room, 3, { isOnline: on }).nextPlace], ["vote", 3]);
  go(ps[2], "vote", { yes: true }); go(ps[3], "vote", { yes: true });
  good(ps[3]); tick();
  assert.deepEqual([room.phase, ...ps.map((p) => p.place)], ["over", 1, 1, 4, 3]);
  assert.deepEqual(coins(), [4, 4, 1, 2]);
});

test("votação: quem quer continua, com o tempo que restava; quem não quer leva a participação", () => {
  const { room, ps, go, tick, good, bad, coins } = table(4);
  go(ps[0], "skip"); // vez de ps[1]
  go(ps[1], "call", {}, T0 + 1000);
  const left = room.due - (T0 + 4000), table5 = [...room.table];
  good(ps[0], T0 + 4000); tick(T0 + 5000);
  assert.deepEqual([room.step, room.due], ["vote", T0 + 5000 + TIMES.vote]);
  assert.deepEqual(coins(), [5, 0, 0, 0], "o 1º lugar é pago na hora");
  assert.throws(() => go(ps[0], "vote", { yes: true }), /notNow/);
  assert.throws(() => good(ps[1]), /notNow/);
  go(ps[1], "vote", { yes: true }, T0 + 6000);
  assert.throws(() => go(ps[1], "vote", { yes: false }), /notNow/);
  go(ps[3], "vote", { yes: false }, T0 + 7000);
  assert.deepEqual(coins(), [5, 0, 0, 1]);
  go(ps[2], "vote", { yes: true }, T0 + 9000);
  assert.deepEqual([room.phase, room.step, room.turn, room.called, room.due], ["play", "reveal", 1, true, T0 + 9000 + left]);
  assert.deepEqual(room.table, table5);
  go(ps[0], "leave"); go(ps[3], "leave"); // já terminaram: não perdem nada
  assert.equal(room.phase, "play");
  bad(ps[1], T0 + 9500);
  assert.deepEqual([room.phase, ps[2].place, ps[1].place], ["over", 2, 0]);
  assert.deepEqual(coins(), [5, 1, 3, 1]);
});

test("votação: silêncio é não; sobrar sozinho por desistência não dá colocação", () => {
  const { room, ps, go, tick, good, coins } = table(3);
  good(ps[0]); tick();
  go(ps[1], "vote", { yes: true });
  tick();
  assert.deepEqual([room.phase, ps[1].place, ps[2].done], ["over", 0, true]);
  assert.deepEqual(coins(), [4, 1, 1]);
});

test("sobrar por eliminação dá a colocação, mesmo se os erros vieram antes do 1º lugar", () => {
  const { room, ps, tick, good, bad, coins } = table(4);
  bad(ps[1]); bad(ps[2]); good(ps[0]); tick();
  assert.deepEqual([room.phase, ps[3].place], ["over", 2]);
  assert.deepEqual(coins(), [5, 1, 1, 3]);
});

test("a vez volta do ponto certo: se era do vencedor, começa a do próximo, com tempo inteiro", () => {
  const { room, ps, go, tick, good } = table(3);
  go(ps[0], "reveal", { color: 1 });
  good(ps[0]); tick(T0 + 1000);
  go(ps[1], "vote", { yes: true }, T0 + 2000); go(ps[2], "vote", { yes: true }, T0 + 2000);
  assert.deepEqual([room.turn, room.step, room.table.length, room.due], [1, "ask", 6, T0 + 2000 + TIMES.clue + TIMES.lag]);
});

test("quem abandona nunca ganha nada, nem depois de votar sim; e quem sobra fica com o lugar", () => {
  const a = table(4);
  a.good(a.ps[0]); a.tick();
  for (const p of a.ps.slice(1)) a.go(p, "vote", { yes: true });
  a.go(a.ps[1], "leave"); a.go(a.ps[2], "leave");
  assert.deepEqual([a.room.phase, a.ps[3].place], ["over", 2]);
  assert.deepEqual(a.coins(), [5, 0, 0, 3], "quem saiu ainda conta como derrotado");
  const b = table(3);
  b.bad(b.ps[1]); b.go(b.ps[1], "leave"); b.go(b.ps[2], "leave");
  assert.deepEqual([b.room.phase, ...b.coins()], ["over", 4, 0, 0]);
});

test("bots: votam sim, não rendem moedas, e uma disputa só entre bots acaba", () => {
  const a = table(2, 2);
  a.good(a.ps[0]); a.tick();
  assert.deepEqual(Object.values(a.room.votes), [true, true]);
  a.go(a.ps[1], "vote", { yes: false });
  assert.equal(a.room.phase, "over");
  assert.deepEqual(a.coins(), [3, 1, 0, 0]);
  const b = table(1, 3);
  b.bad(b.ps[0]);
  assert.deepEqual([b.room.phase, b.room.winnerId, b.room.winReason, b.bank[1]], ["over", null, "bots", 1]);
  const c = table(1, 1);
  c.good(c.ps[0]); c.tick();
  assert.deepEqual([c.room.phase, c.bank[1]], ["over", 1], "treino vale 1 moeda");
  const d = table(3, 1);
  d.good(d.ps[3]); d.tick();
  for (const p of d.ps.slice(0, 3)) d.go(p, "vote", { yes: true });
  d.good(d.ps[0]); d.tick();
  assert.equal(d.bank[1], 3, "2º lugar atrás de um bot: 1 + duas pessoas abaixo");
});

test("sem gelecos começam 60 segundos para declarar, mesmo sem relógios; o tempo não recomeça a cada erro", () => {
  for (const off of [false, true]) {
    const { room, ps, tick, good, bad, go, coins } = table(4);
    if (off) room.run = { off: true };
    room.supply = [[], [], [], [], []]; room.table = [room.table[0]];
    room.step = "ask";
    go(ps[0], "ask", { n: room.table[0], kind: "pos" }, T0);
    assert.deepEqual([room.step, room.span], ["final", TIMES.final]);
    const due = room.due;
    bad(ps[1], T0 + 9000);
    assert.equal(room.due, due);
    assert.throws(() => go(ps[0], "skip"), /connected/);
    good(ps[0], T0 + 20_000); tick(T0 + 21_000);
    go(ps[2], "vote", { yes: true }, T0 + 30_000); go(ps[3], "vote", { yes: true }, T0 + 30_000);
    assert.deepEqual([room.step, room.due], ["final", due + 10_000], "volta com o tempo que restava");
    tick();
    assert.deepEqual([room.phase, room.winnerId, ps[2].place], ["over", ps[0].id, 0]);
    assert.deepEqual(coins(), [5, 1, 1, 1]);
  }
  const none = table(2);
  Object.assign(none.room, { step: "final", due: T0 }); none.tick();
  assert.deepEqual([none.room.phase, none.room.winnerId, none.room.winReason, ...none.coins()], ["over", null, "time", 1, 1]);
});

test("todos saem na preparação: quem ficou leva 1 moeda e nenhuma vitória", () => {
  const room = newRoom("TEST", 0), a = addPlayer(room, "a", "A"), b = addPlayer(room, "b", "B"), ctx = { isOnline: on };
  act(room, a.id, "start", {}, ctx); act(room, b.id, "leave", {}, ctx);
  const pay = settle(room, on);
  assert.deepEqual([room.phase, room.winnerId, room.winReason], ["over", null, "setup"]);
  assert.deepEqual(pay.map((k) => [k.id, k.coins, k.won]), [[a.id, 1, false]]);
});

test("quem caiu e não voltou fica sem a participação, mas não perde a colocação; voltando, recebe", () => {
  const a = table(3);
  a.off.add(a.ps[2].id);
  a.good(a.ps[0]); a.tick(); a.tick();
  assert.deepEqual(a.coins(), [4, 1, 0]);
  const b = table(3);
  b.bad(b.ps[2]); b.off.add(b.ps[2].id);
  b.good(b.ps[0]); b.tick();
  assert.equal(b.room.phase, "over");
  assert.deepEqual(b.coins(), [4, 2, 0]);
  const c = table(4);
  c.bad(c.ps[3]); c.off.add(c.ps[3].id);
  c.good(c.ps[0]); c.tick();
  assert.equal(c.bank[4], 0);
  c.off.clear();
  c.go(c.ps[1], "vote", { yes: true });
  assert.equal(c.bank[4], 1, "voltou antes do fim");
});

test("quem cai na própria vez para o relógio por até 15 s, e 30 s na partida", () => {
  const { room, ps, go, tick } = table(2), p = ps[0], due = room.due;
  assert.equal(hang(room, ps[1].id, { now: T0 + 1000 }), false, "só na própria vez");
  hang(room, p.id, { now: T0 + 10_000 });
  assert.equal(room.due, T0 + 25_000);
  back(room, p.id, { now: T0 + 18_000 });
  assert.deepEqual([room.due, p.grace, room.pause], [due + 8000, 8000, null]);
  hang(room, p.id, { now: T0 + 20_000 }); tick(T0 + 35_000); // não voltou: o relógio anda sozinho
  assert.deepEqual([room.due, p.grace, room.step], [due + 8000 + GRACE.once, 23_000, "reveal"]);
  hang(room, p.id, { now: T0 + 36_000 });
  assert.equal(room.due, T0 + 43_000, "só restavam 7 s de tolerância");
  tick();
  assert.equal(hang(room, p.id, { now: T0 + 43_500 }), false);
  // O sinal sumiu antes de alguém perceber: conta desde o último sinal.
  const b = table(2);
  hang(b.room, b.ps[0].id, { now: T0 + 9000, since: T0 + 1000 });
  back(b.room, b.ps[0].id, { now: T0 + 11_000 });
  assert.equal(b.room.due, T0 + 11_000 + (due - T0 - 1000));
  assert.ok(go);
});

test("depois do fim ninguém arrasta ninguém: quem sai não derruba, e quem quer outra espera os outros", () => {
  const { room, ps, go, good, tick } = table(3);
  good(ps[0]); tick(); go(ps[1], "vote", { yes: false }); go(ps[2], "vote", { yes: false });
  assert.equal(room.phase, "over");
  go(ps[1], "leave");
  assert.equal(room.phase, "over", "os outros continuam no resultado");
  const seen = viewFor(room, ps[0].id, { isOnline: on, canSkip: false }).players[1];
  assert.deepEqual([seen.left, seen.gone, seen.tiles.length], [false, true, 5], "o resultado ainda mostra quem jogou até o fim");
  go(ps[2], "again");
  assert.deepEqual([room.phase, ps[0].away, ps[2].away], ["lobby", true, false]);
  assert.throws(() => go(ps[0], "again") ?? act(room, ps[2].id, "start", {}, { isOnline: on }), /hostStarts/);
  assert.equal(ps[0].away, false);
});
test("quem ainda olha o resultado segura o começo; se caiu, a partida segue sem a pessoa", () => {
  const { room, ps, go, good, tick } = table(3);
  good(ps[0]); tick(); go(ps[1], "vote", { yes: false }); go(ps[2], "vote", { yes: false });
  go(ps[0], "again"); go(ps[1], "again");
  assert.throws(() => go(ps[0], "start"), /watching/);
  act(room, ps[0].id, "start", {}, { isOnline: (id) => id !== ps[2].id, now: T0 });
  assert.deepEqual([room.phase, room.players.length], ["pick", 2]);
});
