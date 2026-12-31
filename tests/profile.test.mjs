import assert from "node:assert/strict";
import { test } from "node:test";
import { deal } from "./deal.mjs";
import { act, addPlayer, newRoom, settle, viewFor } from "../lib/game.mjs";
import { readPass, signPass } from "../lib/pass.mjs";
import { career, credit, empty, modern, purchase, record, video, videosLeft } from "../lib/wallet.mjs";
import { GOODS, ITEMS, WALLS, cleanLook, earned } from "../public/gear.js";
import { candidates } from "../public/deduce.js";
import { MOODS, dotsOf, jelly } from "../public/jelly.js";

const ctx = { isOnline: () => true, canSkip: false, owned: [] };

test("só se usa o que foi comprado, um por lugar em cada cor, e os outros veem", () => {
  const look = { avatar: 3, wall: "ouro", gear: ["cartola", "laco", "skate", "nada", "__proto__"] };
  assert.deepEqual(cleanLook(look, ["festa"]), { avatar: 3, wall: "liso", rookie: false, gear: [] });
  const owned = ["laco", "cartola", "ouro"];
  assert.deepEqual(cleanLook(look, owned), { avatar: 3, wall: "ouro", rookie: false, gear: ["laco", "cartola"] });
  assert.equal(cleanLook({ wall: "nuvens" }).wall, "nuvens", "os fundos básicos são de todos");
  const room = newRoom("TEST", 0);
  const a = addPlayer(room, "a", "Ana", { look, owned, pid: "segredo" }), b = addPlayer(room, "b", "Bia");
  const seen = viewFor(room, b.id, ctx);
  assert.deepEqual(seen.players[0].look, cleanLook(look, owned));
  assert.ok(!JSON.stringify(seen).includes("segredo"));
  act(room, a.id, "look", { look, owned: ["ouro"] }, ctx);
  assert.deepEqual([a.look.gear, a.look.wall], [[], "liso"], "o cliente não inventa compras");
});

test("moedas: 1 por jogar; a colocação soma as pessoas que ficaram abaixo; bots e treino não rendem mais", () => {
  const total = (place, humans, above = place) => { const { win, beat } = earned(place, humans, above); return 1 + win + beat; };
  assert.deepEqual([2, 3, 4].map((n) => Array.from({ length: n }, (_, i) => total(i + 1, n))), [[3, 1], [4, 2, 1], [5, 3, 2, 1]]);
  assert.deepEqual([total(1, 4, 2), total(3, 4)], [4, 2], "empate em 1º entre dois");
  assert.equal(total(1, 1), 1, "treino");
  const once = credit(empty(), "x", { coins: 4, won: true }), twice = credit(once, "x", { coins: 1, fresh: false });
  assert.deepEqual([twice.coins, twice.games, twice.wins, twice.rev], [5, 1, 1, 2]);
});

test("compra: desconta o preço, uma vez só, e nunca fica devendo", () => {
  const rich = { ...empty(), coins: 13 }, one = purchase(rich, "cartola");
  assert.deepEqual([one.coins, one.owned, one.rev], [5, ["cartola"], 1]);
  assert.throws(() => purchase(one, "cartola"), { message: "haveItem" });
  assert.throws(() => purchase(one, "ouro"), { message: "noCoins" });
  for (const id of ["liso", "nada", "__proto__", "undefined"]) assert.throws(() => purchase(rich, id), { message: "noItem" });
});

test("o catálogo não tem nomes repetidos, tem preço e está nos três idiomas", () => {
  assert.equal(GOODS.size, ITEMS.length + WALLS.filter((w) => w.price).length);
  for (const good of GOODS.values()) assert.ok(Number.isInteger(good.price) && good.price > 0, good.id);
  for (const good of [...ITEMS, ...WALLS]) for (const l of ["pt", "it", "en", "es"]) assert.ok(good.name[l], good.id);
});

test("todos os olhos ficam na frente do chapéu, do número e da roupa, com pupila aberta em todos os humores", () => {
  for (const item of ITEMS) for (const mood of MOODS) for (const n of [0, item.c + 56]) {
    const html = jelly(item.c, n, { gear: [item.id], mood, label: "" }), art = html.indexOf(item.art(Boolean(n)));
    assert.ok(art > 0, item.id);
    assert.equal(html.split('class="pupil"').length - 1, [1, 2, 2, 2, 3][item.c], `${item.id} ${mood}`);
    if (item.slot !== "rosto") assert.ok(html.indexOf('class="eye"') > art, item.id);
    if (n) assert.ok(html.indexOf('class="eye"') > html.indexOf('class="num"'));
  }
});

test("o passe só vale para a pessoa certa e sem alteração", () => {
  const mine = { wins: 2, games: 5, last: "x", coins: 7, owned: ["laco"], rev: 6 }, pass = signPass("p1", mine);
  assert.deepEqual(readPass("p1", pass), mine);
  const all = signPass("p1", { ...mine, owned: [...GOODS.keys()] });
  assert.equal(readPass("p1", all).owned.length, GOODS.size, "cabe a loja inteira");
  const forged = `${Buffer.from('[99,99,"x",999,[],99]').toString("base64url")}.${pass.split(".")[1]}`;
  for (const [pid, p] of [["p2", pass], ["p1", forged], ["p1", "lixo"], ["p1", null], ["p1", "a.b.c"]]) assert.equal(readPass(pid, p), null);
});

test("quem jogou no tempo das gotas fica com os prêmios, e a sobra vira moedas", () => {
  assert.deepEqual(modern({ wins: 2, games: 4, last: "x" }), { wins: 2, games: 4, last: "x", owned: ["festa", "laco", "cartola"], coins: 2, rev: 4 });
  assert.deepEqual(modern({ wins: 0, games: 0, last: null }).coins, 0);
  assert.equal(modern(null), null);
});

test("personalização inválida cai no padrão", () => {
  for (const bad of [null, 5, "x", { avatar: 9, wall: "<b>", gear: { rosto: "x" }, rookie: "sim" }]) {
    assert.deepEqual(cleanLook(bad), { avatar: 0, wall: "liso", rookie: false, gear: [] });
  }
});

test("modo da sala: Rookie para ninguém, para todos ou à escolha, travado no começo", () => {
  const room = newRoom("TEST", 0), a = addPlayer(room, "a", "Ana", { look: { rookie: true } }), b = addPlayer(room, "b", "Bia");
  const seen = () => viewFor(room, b.id, ctx).players.map((p) => p.look.rookie);
  assert.deepEqual(seen(), [true, false]);
  assert.throws(() => act(room, b.id, "mode", { mode: "rookie" }, ctx), /hostMode/);
  assert.throws(() => act(room, a.id, "mode", { mode: "outro" }, ctx), /notNow/);
  for (const [mode, want] of [["classic", [false, false]], ["rookie", [true, true]], ["mixed", [true, false]]]) {
    act(room, a.id, "mode", { mode }, ctx);
    act(room, a.id, "start", {}, ctx);
    deal(room);
    assert.deepEqual(seen(), want, mode);
    act(room, b.id, "look", { look: { rookie: true } }, ctx);
    act(room, a.id, "look", { look: { rookie: false, avatar: 2 } }, ctx);
    assert.deepEqual(seen(), want, "ninguém muda no meio");
    assert.throws(() => act(room, a.id, "mode", { mode }, ctx), /notNow/);
    act(room, a.id, "declare", { nums: [1, 2, 3, 4, 60] }, ctx);
    for (const p of [a, b]) act(room, p.id, "again", {}, ctx);
    act(room, a.id, "look", { look: { rookie: true } }, ctx); act(room, b.id, "look", { look: { rookie: false } }, ctx);
  }
});

// Força bruta: um número é possível se existe uma fila completa que respeita todas as dicas.
function brute({ tiles, slots, cmp, seen }) {
  const found = tiles.map(() => new Set()), row = [];
  (function walk(i) {
    if (i === 5) {
      if (slots.every((nums, at) => nums.every((n) => row.filter((v) => v < n).length === at))) row.forEach((v, k) => found[k].add(v));
      return;
    }
    for (let v = tiles[i].c + 1; v <= 60; v += 5) {
      if ((i && v <= row[i - 1]) || seen.includes(v) || cmp[i].some((h) => (dotsOf(h.n) === dotsOf(v)) !== h.same)) continue;
      row[i] = v; walk(i + 1); row.length = i;
    }
  })(0);
  return found.map((s) => [...s].sort((a, b) => a - b));
}

test("a ajuda Rookie elimina tudo o que é impossível e nunca o número certo", () => {
  for (let round = 0; round < 25; round++) {
    const room = newRoom("TEST", 0), n = 2 + (round % 3);
    for (let i = 0; i < n; i++) addPlayer(room, `t${i}`, `P${i}`);
    act(room, 1, "start", {}, ctx);
    deal(room);
    for (let turn = 0; turn < 26 && room.step !== "final"; turn++) {
      const p = room.players[room.turn];
      if (room.step === "reveal") act(room, p.id, "reveal", { color: room.supply.findIndex((s) => s.length) }, ctx);
      act(room, p.id, "ask", { n: room.table[turn % room.table.length], kind: (turn + round) % 3 ? "pos" : "cmp", slot: turn % 5 }, ctx);
      if (turn % 6 !== 5) continue;
      const v = viewFor(room, 1, ctx), me = v.players[0];
      const seen = [...v.table, ...v.players.slice(1).flatMap((q) => q.tiles.map((t) => t.n)), ...v.players.flatMap((q) => [...q.slots.flat(), ...q.cmp.flat().map((h) => h.n)])];
      const input = { tiles: me.tiles, slots: me.slots, cmp: me.cmp, seen }, got = candidates(input);
      assert.deepEqual(got, brute(input));
      room.players[0].tiles.forEach((t, i) => assert.ok(got[i].includes(t)));
    }
  }
});

test("vídeo com prêmio: 1 moeda, 3 por dia, e pedido repetido não paga duas vezes", () => {
  let w = empty();
  for (const left of [3, 3, 2, 1]) w = video(w, left, 100);
  assert.equal(w.coins, 3);
  assert.equal(videosLeft(w, 100), 0);
  assert.throws(() => video(w, 0, 100), /videoLimit/);
  assert.deepEqual(readPass("p1", signPass("p1", w)), w, "o limite vai no passe: servidor reiniciado não zera a conta");
  assert.equal(video(w, 9, 101), w);
  assert.equal(video(w, "3", 101), w);
  assert.equal(video(w, 3, 101).coins, 4, "no dia seguinte, recomeça");
  assert.equal(credit(w, "m", { coins: 1 }).ads, w.ads);
});

test("apagar meus dados remove o perfil do servidor", async () => {
  const { Rooms } = await import("../lib/rooms.mjs"), { memoryStore } = await import("../lib/stores.mjs");
  const store = memoryStore(), rooms = new Rooms(store), profile = "a".repeat(40);
  await rooms.shop({ profile, video: 3 });
  assert.equal(store.profiles.map.size, 1);
  assert.deepEqual(await rooms.shop({ profile, forget: true }), {});
  assert.equal(store.profiles.map.size, 0);
  assert.equal((await rooms.shop({ profile })).coins, 0);
  rooms.stop?.();
});

test("histórico: sequência, vitória mais rápida, derretidas e vitórias contra gente; cabe no passe", () => {
  let w = empty();
  for (const m of [{ won: true, ms: 90_000, people: true }, { won: true, ms: 60_000 }, { won: false, melted: true, ms: 0 }, { won: true, ms: 0, people: true }]) w = record(w, m);
  assert.deepEqual(w.past, [1, 2, 60_000, 1, 2]);
  assert.deepEqual(readPass("p1", signPass("p1", w)), w);
  assert.deepEqual(readPass("p1", signPass("p1", { ...w, ads: [5, 1] })), { ...w, ads: [5, 1] });
  assert.ok(!("coins" in career({ ...w, coins: 99 })) && !("owned" in career(w)));
});

test("na sala todos veem o histórico, nunca as moedas; na partida ele não viaja", () => {
  const room = newRoom("TEST", 0), a = addPlayer(room, "a", "Ana"), b = addPlayer(room, "b", "Bia"), all = { ...ctx, career: (id) => career({ ...empty(), wins: id, coins: 777 }) };
  const seen = viewFor(room, b.id, all).players[0];
  assert.equal(seen.career.wins, a.id);
  assert.ok(!JSON.stringify(seen).includes("777"));
  act(room, a.id, "start", {}, ctx);
  assert.equal(viewFor(room, b.id, all).players[0].career, undefined);
});

test("cada partida entra uma vez no histórico; quem sai no meio perde a sequência", () => {
  const room = newRoom("TEST", 0), [a, b, c] = ["a", "b", "c"].map((k) => addPlayer(room, k, k)), on = () => true, marks = [];
  const go = (p, what, args) => { act(room, p.id, what, args, ctx); marks.push(...settle(room, on).filter((k) => k.mark).map((k) => [k.id, k.mark.won, k.mark.melted])); };
  act(room, a.id, "start", {}, ctx); deal(room);
  go(b, "leave", {}); go(c, "declare", { nums: [...c.tiles].reverse() });
  assert.deepEqual([room.phase, marks], ["over", [[b.id, false, false], [a.id, true, false], [c.id, false, true]]]);
  assert.deepEqual(settle(room, on), []);
});
