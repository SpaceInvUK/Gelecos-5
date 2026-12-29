import assert from "node:assert/strict";
import { test } from "node:test";
import { LEVELS, beliefs, certain, decide } from "../lib/bots.mjs";
import { Diary, summarize } from "../lib/diary.mjs";
import { deal } from "./deal.mjs";
import { act, addPlayer, joinable, newRoom, people, viewFor } from "../lib/game.mjs";

const ctx = { isOnline: () => true };
function table(total, seed = 1) {
  const room = newRoom("ABCD", seed, true);
  addPlayer(room, "token-humano", "Ana");
  act(room, 1, "bots", { total }, ctx);
  return room;
}

test("bots completam a mesa, cedem o lugar a quem chega e cobrem quem sai", () => {
  const room = table(4), bots = () => room.players.filter((p) => p.bot).length;
  assert.equal(room.players.length, 4);
  assert.equal(new Set(room.players.map((p) => p.name)).size, 4);
  assert.equal(people(room), 1);
  assert.ok(joinable(room), "mesa cheia de bots continua aberta para gente");
  const bia = addPlayer(room, "outro-token", "Bia");
  assert.equal(bots(), 2);
  assert.throws(() => act(room, bia.id, "bots", { total: 0 }, ctx), /hostBots/);
  act(room, bia.id, "leave", {}, ctx);
  assert.equal(bots(), 3);
  act(room, 1, "kick", { id: room.players.find((p) => p.bot).id }, ctx);
  assert.equal(room.players.length, 3);
  act(room, 1, "bots", { total: 0 }, ctx);
  assert.equal(room.players.length, 1);
});

test("bots jogam até o fim, erram às vezes e nunca usam o que não veem", () => {
  let wrong = 0, said = 0, rounds = 0;
  for (let g = 0; g < 60; g++) {
    const room = table(3, g * 31 + 1);
    act(room, 1, "start", {}, ctx);
    deal(room);
    for (let k = 0; room.phase === "play" && k < 400; k++) {
      const p = room.step === "final" ? room.players.find((q) => !q.out) : room.players[room.turn];
      // Trocar em segredo os números do bot não muda o que ele pensa: ele só enxerga cores e dicas.
      const before = JSON.stringify(beliefs(room, p)), blind = structuredClone(room), twin = blind.players.find((q) => q.id === p.id);
      twin.tiles = twin.tiles.map((n) => (n + 4) % 5 + 1);
      assert.equal(JSON.stringify(beliefs(blind, twin)), before);
      const { a, args } = decide(room, p);
      act(room, p.id, a, args, ctx);
    }
    assert.equal(room.phase, "over");
    rounds += Math.max(...room.players.map((p) => p.tally.turns));
    for (const p of room.players) if (p.guess) { said++; if (p.id !== room.winnerId || room.winReason !== "exact") wrong++; }
  }
  assert.ok(wrong / said > 0.1 && wrong / said < 0.6, `erros ${wrong}/${said}`);
  assert.ok(rounds / 60 > 4 && rounds / 60 < 13, `rodadas ${rounds / 60}`);
});

test("contas da partida só aparecem no final, e o diário guarda jogadas sem dizer de quem", () => {
  const room = table(2);
  act(room, 1, "start", {}, { ...ctx, now: 1000 });
  deal(room, 1, 1000);
  assert.equal(viewFor(room, 1, ctx).players[0].tally, undefined);
  act(room, 1, "reveal", { color: 0 }, ctx);
  act(room, 1, "ask", { n: room.table[0], kind: "pos", by: 2 }, { ...ctx, now: 21_000 });
  act(room, 1, "declare", { nums: [1, 2, 3, 4, 5] }, { ...ctx, now: 61_000 });
  act(room, 1, "tally", { x: 7 }, ctx);
  assert.throws(() => act(room, 1, "tally", { x: 9 }, ctx));
  const view = viewFor(room, 1, ctx);
  assert.equal(view.ms, 60_000);
  assert.deepEqual([view.players[0].tally.pos, view.players[0].tally.ms, view.players[0].tally.x], [1, 20_000, 7]);

  const note = summarize(room), diary = new Diary(), signed = diary.sign(note);
  assert.deepEqual(note.p, [[1, 0, 7, 1, 20]]);
  assert.ok(!/Ana|ABCD|token/.test(JSON.stringify(note)));
  diary.restore([signed, signed, `${signed}x`, "lixo", 3]);
  assert.equal(diary.summary().partidas, 1);
  assert.equal(diary.summary().comBots, 1);
});

test("com partidas suficientes, os bots passam a imitar as pessoas", () => {
  const diary = new Diary(), first = diary.habits();
  for (let i = 0; i < 40; i++) diary.add({ i: `n${i}`, b: 0, r: 8, s: 400, p: [[7, 1, 20, 1, 15], [8, 2, 10, 0, 15]] });
  assert.ok(diary.habits().pos > first.pos + 0.15);
  assert.ok(diary.habits().bold > first.bold);
});

test("cada nível de bot é mais forte que o anterior, e só o esperto grita fora da vez", () => {
  const right = {};
  for (const level of Object.keys(LEVELS)) {
    let turns = 0, wrong = 0;
    for (let g = 0; g < 60; g++) {
      const room = table(3, g * 17 + 5);
      act(room, 1, "bots", { total: 3, level }, ctx);
      act(room, 1, "start", {}, ctx);
      deal(room);
      for (let k = 0; room.phase === "play" && k < 400; k++) {
        const loud = room.players.find((q) => certain(room, q));
        if (loud) { assert.equal(level, "esperto"); act(room, loud.id, "declare", { nums: certain(room, loud) }, ctx); continue; }
        const p = room.step === "final" ? room.players.find((q) => !q.out) : room.players[room.turn], { a, args } = decide(room, p);
        act(room, p.id, a, args, ctx);
      }
      assert.equal(room.phase, "over");
      turns += Math.max(...room.players.map((p) => p.tally.turns)); wrong += room.players.filter((p) => p.out).length;
    }
    right[level] = { turns, wrong };
  }
  assert.ok(right.facil.wrong > right.normal.wrong && right.normal.wrong > right.esperto.wrong, JSON.stringify(right));
  assert.ok(right.facil.turns > right.esperto.turns, JSON.stringify(right));
  const room = table(2);
  assert.throws(() => act(room, 1, "bots", { total: 2, level: "genio" }, ctx), /badAction/);
});
