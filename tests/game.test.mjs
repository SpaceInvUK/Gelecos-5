import assert from "node:assert/strict";
import { test } from "node:test";
import { TIMES, act, addPlayer, colorOf, dotsOf, expire, missing, neighborsOf, newRoom, viewFor } from "../lib/game.mjs";
import { deal } from "./deal.mjs";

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
  assert.throws(() => go(room, ps[0], "ask", { n: room.table[0], kind: "pos", by: ps[1].id }));
  go(room, ps[0], "reveal", { color: 2 });
  assert.equal(room.table.length, 6);
  assert.throws(() => go(room, ps[0], "reveal", { color: 2 }));
  const n = room.table[5];
  assert.equal(colorOf(n), 2);
  assert.throws(() => go(room, ps[0], "ask", { n, kind: "pos", by: ps[0].id }), /pickNeighbor/);
  go(room, ps[0], "ask", { n, kind: "pos", by: ps[1].id });
  assert.deepEqual(ps[0].slots[ps[0].tiles.filter((t) => t < n).length], [n]);
  assert.equal(room.table.length, 5);
  assert.equal(room.players[room.turn], ps[1]);
  go(room, ps[1], "reveal", { color: 0 });
  const m = room.table[0];
  go(room, ps[1], "ask", { n: m, kind: "cmp", slot: 3, by: ps[2].id });
  assert.deepEqual(ps[1].cmp[3], [{ n: m, same: dotsOf(m) === dotsOf(ps[1].tiles[3]) }]);
});

test("com 4 pessoas só os dois vizinhos podem responder", () => {
  const { room, ps } = table(4);
  assert.deepEqual(neighborsOf(room, ps[0].id).sort(), [ps[1].id, ps[3].id].sort());
  assert.deepEqual(neighborsOf(table(2).room, 1), [2]);
});

test("declarar certo fora da vez vence na hora", () => {
  const { room, ps } = table(3);
  go(room, ps[2], "declare", { nums: ps[2].tiles });
  assert.equal(room.phase, "over");
  assert.equal(room.winnerId, ps[2].id);
});

test("ordem errada não gasta a chance; errar elimina e a vez passa", () => {
  const { room, ps } = table(3);
  assert.throws(() => go(room, ps[0], "declare", { nums: [...ps[0].tiles].reverse() }), /ascending/);
  assert.equal(ps[0].out, false);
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
  assert.deepEqual(neighborsOf(room, ps[2].id), [ps[0].id]);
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
      go(room, p, "ask", { n: room.table[0], kind: turns % 2 ? "pos" : "cmp", slot: turns % 5, by: neighborsOf(room, p.id)[0] });
      assert.ok(++turns < 100);
    }
    assert.equal(turns, 60 - 5 * n);
    go(room, room.players[0], "declare", { nums: room.players[0].tiles });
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

test("quem não aperta o botão em 15 segundos perde a vez, e nada é escolhido", () => {
  const { room, ps } = table(3), table5 = [...room.table], turn = room.turn;
  assert.throws(() => go(room, ps[(turn + 1) % 3], "call"), /notTurn/);
  assert.equal(expire(room, { now: room.due - 1 }), false);
  expire(room, { now: room.due });
  assert.deepEqual([room.turn, room.step, room.log.at(-1).t, room.log.at(-1).p], [(turn + 1) % 3, "reveal", "late", ps[turn].id]);
  assert.deepEqual(room.table, table5);
  assert.equal(ps[turn].tally.turns, 0);
  assert.ok(room.due, "a próxima pessoa tem o seu próprio prazo");
});

test("quem abriu a multidão e não escolheu ganha um geleco do computador; o prazo não reinicia; na dica não há prazo", () => {
  const { room, ps } = table(2), due = room.due;
  go(room, ps[0], "call");
  assert.deepEqual([room.due, room.called, room.step], [due, true, "reveal"]);
  assert.equal(expire(room, { now: room.due - 1 }), false);
  assert.equal(expire(room, { now: room.due }), undefined);
  assert.deepEqual([room.step, room.table.length, room.due, room.log.at(-1).auto], ["ask", 6, 0, true]);
  assert.equal(expire(room, { now: Date.now() + 1e9 }), false);
  assert.equal(room.players[room.turn], ps[0]);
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
  assert.deepEqual([room.phase, room.winnerId, ps[1].tiles.length, viewFor(room, ps[1].id, ctx).ms], ["over", ps[1].id, 5, 0]);
});
