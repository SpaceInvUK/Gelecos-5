import assert from "node:assert/strict";
import { test } from "node:test";
import { act, addPlayer, newRoom } from "../lib/game.mjs";
import { Journal, rows } from "../lib/journal.mjs";
import { deal, settleDown } from "./deal.mjs";

const ctx = { isOnline: () => true, canSkip: false, now: Date.UTC(2026, 11, 29) };
function finished() {
  const room = newRoom("TEST", 0), a = addPlayer(room, "a", "Fulana Secreta"), b = addPlayer(room, "b", "Beltrano");
  act(room, a.id, "start", {}, ctx);
  deal(room, a.id, ctx.now);
  act(room, b.id, "declare", { nums: b.tiles }, { ...ctx, now: ctx.now + 59_000 });
  return settleDown(room);
}

test("cada partida vira uma linha por jogador, sem nada pessoal", () => {
  const lines = rows(finished(), "abc"), head = new Journal({ token: "" }).text().trim().split(",");
  assert.equal(lines.length, 2);
  for (const line of lines) assert.equal(line.split(",").length, head.length);
  const seen = Object.fromEntries(lines[1].split(",").map((v, i) => [head[i], v]));
  assert.deepEqual([seen.dia, seen.jogadores, seen.ordem, seen.venceu, seen.declarou, seen.segundos, seen.fim], ["2026-12-29", "2", "2", "sim", "certo", "60", "acertou"]);
  assert.doesNotMatch(lines.join(), /Fulana|Beltrano|TEST/);
});

test("as linhas são acrescentadas ao arquivo do mês; falha não perde nem repete", async () => {
  let file = null, sha = 0, broken = 0;
  const fetch = async (url, { method, body } = {}) => {
    if (broken-- > 0) return { ok: false, status: 500 };
    if (method !== "PUT") return file === null ? { ok: false, status: 404 } : { ok: true, json: async () => ({ sha: `${sha}`, content: Buffer.from(file).toString("base64") }) };
    const m = JSON.parse(body);
    assert.equal(m.branch, "dados");
    assert.match(url, /partidas\/2026-12\.csv$/);
    if (file !== null) assert.equal(m.sha, `${sha}`);
    file = Buffer.from(m.content, "base64").toString("utf8"); sha++;
    return { ok: true };
  };
  const journal = new Journal({ token: "x", wait: 2, fetch }), until = async (n) => { for (let i = 0; i < 200 && (file ?? "").split("\n").length !== n; i++) await new Promise((ok) => setTimeout(ok, 5)); assert.equal(file.split("\n").length, n); };
  journal.add(rows(finished(), "um"));
  await until(4);
  broken = 2;
  journal.add(rows(finished(), "dois"));
  await until(6);
  await new Promise((ok) => setTimeout(ok, 30));
  assert.equal(journal.queue.length, 0);
  assert.equal(file.match(/partida,/g).length, 1);
});
