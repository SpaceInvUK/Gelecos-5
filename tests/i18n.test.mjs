import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { LANGS, detect } from "../public/i18n.js";

test("os quatro idiomas têm exatamente as mesmas frases", () => {
  const shape = (o) => Object.keys(o).sort().map((k) => `${k}:${typeof o[k]}`);
  for (const lang of ["it", "en", "es"]) {
    // logStart e outros podem ignorar parâmetros, mas o tipo precisa ser o mesmo.
    assert.deepEqual(shape(LANGS[lang]), shape(LANGS.pt), lang);
    assert.deepEqual(shape(LANGS[lang].err), shape(LANGS.pt.err), lang);
  }
});

test("todo texto usado na tela e todo erro do servidor têm tradução", async () => {
  const read = (f) => readFile(new URL(f, import.meta.url), "utf8");
  const ui = (await read("../public/app.js")) + (await read("../public/jelly.js")) + (await read("../public/turn.js")) + (await read("../public/stats.js")) + (await read("../public/wheel.js")) + (await read("../public/shop.js")) + (await read("../public/wake.js")) + (await read("../public/start.js"));
  for (const [, key] of ui.matchAll(/\bT\.career\.(\w+)/g)) assert.ok(key in LANGS.en.career, key);
  for (const [, key] of ui.matchAll(/\bT\.(\w+)/g)) assert.ok(key in LANGS.en, key);
  const server = (await read("../lib/game.mjs")) + (await read("../lib/rooms.mjs")) + (await read("../lib/wallet.mjs"));
  const keys = [...server.matchAll(/(?:fail|coded|GameError)\("([^"]+)"/g)].map((m) => m[1]);
  assert.ok(keys.length > 20);
  for (const key of [...keys, "server"]) assert.ok(key in LANGS.en.err, key);
});

test("o idioma segue o aparelho, com inglês para os demais", () => {
  assert.equal(detect(["pt-BR", "en"]), "pt");
  assert.equal(detect(["it-IT"]), "it");
  assert.equal(detect(["en-GB"]), "en");
  assert.equal(detect(["es-MX"]), "es");
  assert.equal(detect(["de-DE", "it-CH", "en"]), "it");
  assert.equal(detect(["ja"]), "en");
  assert.equal(detect(["constructor", undefined]), "en");
});

test("nenhum emoji na interface: só os desenhos do jogo", async () => {
  const { readdir } = await import("node:fs/promises"), emoji = /[\p{Extended_Pictographic}\u2190-\u21ff\u2300-\u23ff\u25a0-\u27bf\u2b00-\u2bff\ufe0f\u{1f000}-\u{1faff}]/u;
  for (const dir of ["../public/", "../lib/"]) for (const f of await readdir(new URL(dir, import.meta.url))) {
    if (!/\.(m?js|html|css|svg|webmanifest)$/.test(f)) continue;
    const at = (await readFile(new URL(dir + f, import.meta.url), "utf8")).split("\n").findIndex((line) => emoji.test(line));
    assert.equal(at, -1, `${f}:${at + 1}`);
  }
});
