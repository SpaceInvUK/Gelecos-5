import assert from "node:assert/strict";
import { test } from "node:test";
import { cover, TIMES, act, addPlayer, colorOf, dotsOf, expire, missing, newRoom, viewFor } from "../lib/game.mjs";
import { deal, settleDown } from "./deal.mjs";

const ctx = { isOnline: () => true, canSkip: false };
const go = (room, p, a, args = {}, c = ctx) => act(room, p.id, a, args, c);
function table(n) {
  const room = newRoom("TEST", 0);
  const ps = Array.from({ length: n }, (_, i) => addPlayer(room, `t${i}`, `P${i}`));
  go(room, ps[0], "start");
  deal(room, ps[0].id);
  return { room, ps };
}
const wrong = (p) => { const g = [...p.tiles]; g[0] = g[0] > 1 ? g[0] - 1 : g[1] > 2 ? 2 : (g[4] = g[4] < 60 ? g[4] + 1 : 59, 1); return g; };

test("cores e pontinhos seguem a prancheta original", () => {
  assert.deepEqual([1, 6, 56].map(colorOf), [0, 0, 0]);
  assert.deepEqual([5, 60].map(colorOf), [4, 4]);
  for (const [n, d] of [[1, 1], [6, 2], [11, 3], [16, 1], [37, 2], [23, 2], [47, 1], [60, 3], [55, 2], [28, 3]]) assert.equal(dotsOf(n), d, `n=${n}`);
});

test("preparação: uma peça de cada cor, em ordem, 5 abertas e nenhuma repetida", () => {
  for (const n of [2, 3, 4]) {
    const { room } = table(n);
    for (const p of room.players) {
      assert.deepEqual([...p.tiles].sort((a, b) => a - b), p.tiles);
      assert.equal(new Set(p.tiles.map(colorOf)).size, 5);
    }
    assert.equal(new Set(room.table.map(colorOf)).size, 5);
    const all = [...room.table, ...room.supply.flat(), ...room.players.flatMap((p) => p.tiles)];
    assert.equal(new Set(all).size, 60);
  }
});

test("a visão de cada pessoa nunca contém os próprios números", () => {
  const { room, ps } = table(3);
  for (const p of ps) {
    const v = viewFor(room, p.id, ctx);
    assert.ok(v.players.find((x) => x.id === p.id).tiles.every((t) => t.n === undefined));
    assert.ok(v.players.filter((x) => x.id !== p.id).every((x) => x.tiles.every((t) => t.n)));
    assert.ok(!JSON.stringify(v).includes("token"));
    assert.deepEqual(v.supply, [8, 8, 8, 8, 8]);
  }
});

test("turno: revelar, 6 abertos, pedir dica, passar a vez", () => {
  const { room, ps } = table(3);
  assert.throws(() => go(room, ps[1], "reveal", { color: 0 }), /notTurn/);
  assert.throws(() => go(room, ps[0], "ask", { n: room.table[0], kind: "pos" }));
  go(room, ps[0], "reveal", { color: 2 });
  assert.equal(room.table.length, 6);
  assert.throws(() => go(room, ps[0], "reveal", { color: 2 }));
  const n = room.table[5];
  assert.equal(colorOf(n), 2);
  go(room, ps[0], "ask", { n, kind: "pos" });
  assert.deepEqual(ps[0].slots[ps[0].tiles.filter((t) => t < n).length], [n]);
  assert.equal(room.table.length, 5);
  assert.equal(room.players[room.turn], ps[1]);
  go(room, ps[1], "reveal", { color: 0 });
  const m = room.table[0];
  go(room, ps[1], "ask", { n: m, kind: "cmp", slot: 3 });
  assert.deepEqual(ps[1].cmp[3], [{ n: m, same: dotsOf(m) === dotsOf(ps[1].tiles[3]) }]);
});

test("declarar certo fora da vez vence na hora", () => {
  const { room, ps } = table(3);
  go(room, ps[2], "declare", { nums: ps[2].tiles });
  settleDown(room);
  assert.equal(room.phase, "over");
  assert.equal(room.winnerId, ps[2].id);
});

test("errar elimina e a vez passa", () => {
  const { room, ps } = table(3);
  go(room, ps[0], "reveal", { color: 1 });
  go(room, ps[0], "declare", { nums: wrong(ps[0]) });
  assert.equal(ps[0].out, true);
  assert.equal(room.players[room.turn], ps[1]);
  assert.equal(room.step, "ask", "já há 6 abertos, não revela outro");
  assert.throws(() => go(room, ps[0], "declare", { nums: ps[0].tiles }), /usedChance/);
  go(room, ps[1], "declare", { nums: wrong(ps[1]) });
  assert.equal(room.phase, "over", "a última pessoa sem errar vence");
  assert.equal(room.winnerId, ps[2].id);
});

test("sair passa a vez; pular só com a pessoa desconectada", () => {
  const { room, ps } = table(3);
  assert.throws(() => go(room, ps[1], "skip"));
  go(room, ps[1], "skip", {}, { ...ctx, canSkip: true });
  assert.equal(room.players[room.turn], ps[1]);
  go(room, ps[1], "leave");
  assert.equal(room.players[room.turn], ps[2]);
  go(room, ps[0], "leave");
  assert.equal(room.winnerId, ps[2].id);
  assert.equal(room.hostId, ps[2].id);
  go(room, ps[2], "again");
  assert.equal(room.players.length, 1);
});

test("a partida chega ao fim da reserva sem travar", () => {
  for (const n of [2, 3, 4]) {
    const { room } = table(n);
    let turns = 0;
    while (room.step !== "final") {
      const p = room.players[room.turn];
      if (room.step === "reveal") go(room, p, "reveal", { color: room.supply.findIndex((s) => s.length) });
      go(room, p, "ask", { n: room.table[0], kind: turns % 2 ? "pos" : "cmp", slot: turns % 5 });
      assert.ok(++turns < 100);
    }
    assert.equal(turns, 60 - 5 * n);
    go(room, room.players[0], "declare", { nums: room.players[0].tiles });
    settleDown(room);
    assert.equal(room.phase, "over");
  }
});

test("preparação: roleta, 5 do meio, 5 de cada pessoa e roleta", () => {
  const room = newRoom("TEST", 0), ps = ["a", "b", "c"].map((t) => addPlayer(room, t, t)), at = (now) => ({ ...ctx, now });
  go(room, ps[0], "start", {}, at(1000));
  assert.deepEqual([room.phase, room.step, room.due], ["pick", "wheel1", 1000 + TIMES.wheel + TIMES.intro]);
  assert.throws(() => go(room, ps[0], "choose", { color: 0 }), /notNow/);
  assert.equal(expire(room, { now: 1000 }), false);
  expire(room, { now: 10_000 });
  assert.equal(room.step, "middle");
  const picker = ps.find((p) => p.id === room.pickerId), other = ps.find((p) => p !== picker);
  assert.throws(() => go(room, other, "choose", { color: 0 }), /notNow/);
  for (const c of [3, 1, 0, 4]) go(room, picker, "choose", { color: c }, at(11_000));
  assert.throws(() => go(room, picker, "choose", { color: 3 }), /notNow/, "um de cada cor");
  go(room, picker, "choose", { color: 2 }, at(11_000));
  assert.deepEqual([room.step, room.table.length, room.due], ["own", 5, 11_000 + TIMES.draft + TIMES.air]);
  for (const c of [4, 2]) go(room, ps[1], "choose", { color: c }, at(12_000));
  assert.throws(() => go(room, ps[1], "choose", { color: 4 }), /notNow/);
  const mine = viewFor(room, ps[1].id, ctx).players[1].tiles, seen = viewFor(room, ps[0].id, ctx).players[1].tiles;
  assert.ok(mine.length === 2 && mine.every((t) => t.n === undefined), "quem escolhe não vê o número");
  assert.ok(seen.every((t) => t.n));
  expire(room, { now: 50_000 }); // o tempo acabou: o computador completa
  for (const p of ps) {
    assert.equal(new Set(p.tiles.map(colorOf)).size, 5);
    assert.deepEqual([...p.tiles].sort((a, b) => a - b), p.tiles);
  }
  assert.deepEqual([room.step, room.spin.to], ["wheel2", ps[room.turn].id]);
  expire(room, { now: 90_000 });
  assert.deepEqual([room.phase, room.step, room.startedAt], ["play", "reveal", 90_000]);
  assert.equal(new Set([...room.table, ...room.supply.flat(), ...ps.flatMap((p) => p.tiles)]).size, 60);
});

test("a vez tem 30 s para pensar, 15 s para escolher e 2 min para a dica", () => {
  const { room, ps } = table(3), t0 = room.due - TIMES.think - TIMES.lag;
  assert.throws(() => go(room, ps[1], "call"), /notTurn/);
  assert.equal(expire(room, { now: room.due - 1 }), false);
  const at = room.due;
  expire(room, { now: at }); // pensou até o fim: a multidão vem sozinha, e a vez continua
  assert.deepEqual([room.turn, room.step, room.called, room.due, room.table.length], [0, "reveal", true, at + TIMES.turn + TIMES.air, 5]);
  go(room, ps[0], "call", {}, { ...ctx, now: at + 9000 });
  assert.equal(room.due, at + TIMES.turn + TIMES.air, "apertar de novo não dá mais tempo");
  go(room, ps[0], "reveal", { color: 1 }, { ...ctx, now: at + 5000 });
  assert.deepEqual([room.step, room.due], ["ask", at + 5000 + TIMES.clue + TIMES.show]);
  go(room, ps[0], "ask", { n: room.table[0], kind: "pos" }, { ...ctx, now: at + 9000 });
  assert.deepEqual([room.turn, room.called, room.due], [1, false, at + 9000 + TIMES.think + TIMES.lag]);
  go(room, ps[1], "call", {}, { ...ctx, now: at + 19_000 }); // terminou antes: vai na hora
  assert.equal(room.due, at + 19_000 + TIMES.turn + TIMES.air);
  assert.ok(t0 < at);
});

test("quem criou a sala muda os relógios, mas só valem na partida seguinte", () => {
  const { room, ps } = table(2);
  assert.throws(() => go(room, ps[1], "clock", { clock: { off: true } }), /hostClock/);
  go(room, ps[0], "clock", { clock: { think: 60, turn: 999, clue: 300 } });
  assert.deepEqual(room.clock, { think: 60, turn: 15, clue: 300 }, "valor estranho vira o padrão");
  const at = room.due;
  go(room, ps[0], "call", {}, { ...ctx, now: 1000 });
  assert.deepEqual([room.span, room.due], [TIMES.turn, 1000 + TIMES.turn + TIMES.air], "a partida em andamento não muda");
  assert.ok(at);
  go(room, ps[0], "declare", { nums: wrong(ps[0]) });
  for (const p of ps) go(room, p, "again"); go(room, ps[0], "start"); deal(room, ps[0].id);
  assert.equal(room.span, 60_000);
  go(room, ps[0], "clock", { clock: { off: true } });
  go(room, ps[0], "declare", { nums: wrong(ps[0]) });
  for (const p of ps) go(room, p, "again"); go(room, ps[0], "start"); deal(room, ps[0].id);
  go(room, ps[0], "reveal", { color: 0 }, { ...ctx, now: 2000 });
  assert.deepEqual([room.step, room.due, room.span], ["ask", 0, 0]);
  assert.equal(expire(room, { now: 1e15 }), false);
  // Na preparação sem relógio, quem caiu é coberto pelo computador.
  const calm = newRoom("CALM", 0, false, { off: true }), qs = ["a", "b"].map((t) => addPlayer(calm, t, t));
  go(calm, qs[0], "start", {}, { ...ctx, now: 0 });
  expire(calm, { now: 1e6 });
  assert.deepEqual([calm.step, calm.due], ["middle", 0]);
  cover(calm, calm.pickerId);
  assert.equal(calm.step, "own");
  cover(calm, qs[0].id); assert.equal(calm.step, "own"); cover(calm, qs[1].id);
  assert.equal(calm.step, "wheel2");
});

test("quem não escolhe ganha um geleco do computador; quem não pede a dica em 2 minutos perde a vez", () => {
  const { room, ps } = table(2);
  expire(room, { now: room.due }); expire(room, { now: room.due });
  assert.deepEqual([room.step, room.table.length, room.log.at(-1).auto, room.turn], ["ask", 6, true, 0]);
  assert.equal(expire(room, { now: room.due - 1 }), false);
  expire(room, { now: room.due });
  assert.deepEqual([room.turn, room.log.at(-1).t, room.log.at(-1).p, room.lastRevealed], [1, "late", ps[0].id, null]);
  // Com 6 abertos ninguém revela outro: a próxima pessoa vai direto para a dica, com o prazo dela.
  assert.deepEqual([room.step, room.table.length, Boolean(room.due)], ["ask", 6, true]);
  assert.ok(ps[0].slots.flat().length + ps[0].cmp.flat().length === 0);
});

test("sair no meio da preparação não trava ninguém", () => {
  for (const step of ["wheel1", "middle", "own", "wheel2"]) for (let k = 0; k < 6; k++) {
    const room = newRoom("TEST", 0), ps = ["a", "b", "c"].map((t) => addPlayer(room, t, t));
    go(room, ps[0], "start");
    while (room.step !== step) expire(room, { now: Infinity });
    go(room, ps.find((p) => p.id === (room.spin?.to ?? room.pickerId)), "leave");
    if (step === "own") for (const p of ps) for (const c of missing(room, p)) go(room, p, "choose", { color: c });
    deal(room);
    assert.equal(room.phase, "play");
    assert.equal(room.players[room.turn].left, false);
    go(room, ps.find((p) => !p.left), "leave");
    assert.equal(room.phase, "over");
  }
  const room = newRoom("TEST", 0), ps = ["a", "b"].map((t) => addPlayer(room, t, t));
  go(room, ps[0], "start");
  go(room, ps[0], "leave");
  assert.deepEqual([room.phase, room.winnerId, ps[1].tiles.length, viewFor(room, ps[1].id, ctx).ms], ["over", null, 5, 0]);
});

test("os cinco certos fora de ordem: derrete na hora, sem segunda chance", () => {
  const { room, ps } = table(3), [a, b, c, d, e] = ps[0].tiles;
  go(room, ps[0], "declare", { nums: [a, b, c, e, d] });
  assert.deepEqual([ps[0].out, ps[0].place, room.log.at(-1).t, room.phase], [true, 0, "wrong", "play"]);
  assert.throws(() => go(room, ps[0], "declare", { nums: ps[0].tiles }), /usedChance/);
});
