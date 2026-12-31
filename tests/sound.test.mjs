import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { test } from "node:test";
import { SOUNDS } from "../public/sound.js";
import { KINDS, RATE, WHO, speak } from "../public/voices.js";

/** Altura média da voz, pela repetição da onda. */
function pitch(s) {
  const from = Math.floor(s.length * 0.35), n = 1400;
  let best = 0, lag = 0;
  for (let k = Math.floor(RATE / 1100); k < RATE / 90; k++) {
    let sum = 0, a = 1e-9, b = 1e-9;
    for (let i = from; i < from + n && i + k < s.length; i++) { sum += s[i] * s[i + k]; a += s[i] ** 2; b += s[i + k] ** 2; }
    if (sum / Math.sqrt(a * b) > best + 0.02) { best = sum / Math.sqrt(a * b); lag = k; }
  }
  return RATE / lag;
}

test("cada cor tem a sua voz: curta, sem estourar, e nunca igual duas vezes", () => {
  for (let c = 0; c < 5; c++) for (const kind of KINDS) {
    const a = speak(c, kind, 1), b = speak(c, kind, 2), top = a.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    assert.ok(top > 0.2 && top <= 0.96, `${c} ${kind} ${top}`);
    assert.ok(a.length < RATE * 1.4, `${c} ${kind} longo demais`);
    assert.ok(a.length !== b.length || a.some((v, i) => v !== b[i]));
  }
});

test("vermelho é o mais grosso, depois azul, verde, laranja e rosa", () => {
  const f = WHO.map((_, c) => [1, 2, 3, 4, 5].map((s) => pitch(speak(c, "show", s))).sort((x, y) => x - y)[2]);
  assert.ok(f[3] < f[2] && f[2] < f[1] && f[3] < f[0] && f[0] < f[1] && f[3] < f[4], f.map(Math.round).join(" "));
  assert.deepEqual([3, 2, 0, 4, 1], [0, 1, 2, 3, 4].sort((a, b) => WHO[a].f - WHO[b].f));
});

test("todo efeito pedido pelas telas existe", async () => {
  const code = (await Promise.all(["app", "turn", "wheel", "wake"].map((f) => readFile(new URL(`../public/${f}.js`, import.meta.url), "utf8")))).join("\n");
  const used = [...code.matchAll(/sfx\(([^)]*)\)/g)].flatMap(([, x]) => [...x.matchAll(/"(\w+)"/g)].map((m) => m[1]));
  const clicks = [...code.match(/const CLICK = \{([\s\S]*?)\n\};/)[1].matchAll(/: "(\w+)"/g)].map((m) => m[1]);
  for (const name of [...used, ...clicks]) if (!["exact"].includes(name)) assert.ok(SOUNDS.includes(name), name);
  for (const [, kind] of code.matchAll(/voice\([^;]*?, "(\w+)"/g)) assert.ok(KINDS.includes(kind), kind);
});

test("a cópia guardada no aparelho tem todos os arquivos do jogo", async () => {
  const root = new URL("../public/", import.meta.url), sw = await readFile(new URL("sw.js", root), "utf8");
  const list = new Function(`${sw.match(/const FILES = [\s\S]*?;\n/)[0]}return FILES`)();
  const real = (await readdir(root, { recursive: true, withFileTypes: true })).filter((f) => f.isFile() && !/\.txt$|^sw\.js$|^privacidade\.html$|\.webmanifest$|^icone-/.test(f.name)).map((f) => `${f.parentPath}/${f.name}`.split("/public/")[1].replace(/^\/+/, "")).map((f) => (f === "index.html" ? "./" : f));
  assert.deepEqual([...list].sort(), real.sort());
});

test("a abertura não divide nomes de estilo com a mesa do jogo", async () => {
  const read = (f) => readFile(new URL(`../public/${f}`, import.meta.url), "utf8");
  const [html, css, ...code] = await Promise.all(["index.html", "style.css", "app.js", "turn.js", "wheel.js", "stats.js", "shop.js"].map(read));
  const names = (text) => new Set([...text.matchAll(/class="([^"$]*)/g)].flatMap((m) => m[1].split(/\s+/)).filter(Boolean));
  const mine = names(html.slice(html.indexOf('id="start"'), html.indexOf('id="wake"'))), game = names(code.join("\n"));
  assert.deepEqual([...mine].filter((k) => game.has(k) && !["brand", "o"].includes(k) && css.includes(`\n.${k} {`)), []);
  const frames = [...css.matchAll(/@keyframes (\w+)/g)].map((m) => m[1]);
  assert.equal(new Set(frames).size, frames.length, "animação com nome repetido");
});
