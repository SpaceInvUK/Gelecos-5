import assert from "node:assert/strict";
import { test } from "node:test";
import { Crowd, elapsed } from "../public/crowd.js";

const count = (crowd) => [0, 1, 2, 3, 4].map((c) => crowd.list.filter((g) => g.c === c && !g.gone).length);

test("em qualquer qualidade, a multidão começa a ser desenhada e não para", () => {
  for (const least of [10, 14, 30]) {
    let last = 0, drawn = 0;
    for (let now = 5000; now < 6000; now += 1000 / 60) if (elapsed(now, last, least)) { last = now; drawn++; }
    assert.ok(drawn >= 28, `${least} ms entre quadros: ${drawn} desenhados em 1 s`);
  }
});

test("a multidão tem exatamente os gelecos que restam, e ninguém some da tela", () => {
  const crowd = new Crowd(), area = { x: 10, y: 120, w: 370, h: 560 };
  let hops = 0;
  crowd.onhop = () => { hops++; };
  crowd.fill([9, 9, 8, 9, 9], area);
  assert.deepEqual(count(crowd), [9, 9, 8, 9, 9]);
  for (let i = 0; i < 60 * 30; i++) {
    crowd.step(1 / 60, i / 60);
    if (i === 600) crowd.cheer();
    if (i === 900) crowd.resize({ x: 10, y: 60, w: 820, h: 300 });
  }
  const now = crowd.area;
  for (const g of crowd.list) {
    assert.ok(g.x >= now.x && g.x <= now.x + now.w && g.y >= now.y && g.y <= now.y + now.h, `${g.c}: ${g.x}, ${g.y}`);
    assert.ok(Object.values(crowd.pose(g, 30)).flat().every(Number.isFinite));
  }
  assert.ok(hops > 500, `todo mundo se mexe (${hops})`);
  crowd.fill([9, 8, 8, 0, 9], now);
  assert.deepEqual(count(crowd), [9, 8, 8, 0, 9]);
  for (const g of crowd.list) assert.ok(crowd.hit(g.x, g.y - g.z - 5), "dá para tocar em qualquer um");
});

test("espalhados por igual na tela toda, cada um no seu espaço, mesmo pulando e quando vão saindo", () => {
  for (const [w, h] of [[340, 430], [370, 560], [300, 330], [560, 290], [900, 520]]) for (const n of [60, 45, 23, 7, 1]) {
    const crowd = new Crowd(), area = { x: 10, y: 100, w, h }, supply = [0, 1, 2, 3, 4].map((c) => Math.floor((n + c) / 5));
    crowd.fill(supply, area);
    let worst = 0;
    for (let i = 0; i < 60 * 12; i++) {
      crowd.step(1 / 60, i / 60);
      if (i % 10) continue;
      const on = crowd.list.map((g) => ({ x: g.x, y: g.y, w: crowd.width(g) }));
      for (let a = 0; a < on.length; a++) for (let b = a + 1; b < on.length; b++) {
        const side = (on[a].w + on[b].w) / 2 * 0.86 - Math.abs(on[a].x - on[b].x), up = (on[a].w + on[b].w) / 2 - Math.abs(on[a].y - on[b].y);
        if (side > 0 && up > 0) worst = Math.max(worst, Math.min(side, up) / crowd.w);
      }
    }
    assert.ok(worst < 0.08, `${w}x${h} com ${n}: sobreposição ${worst.toFixed(2)}`);
    if (n < 23) continue;
    // Nenhum canto vazio: de qualquer ponto da área há um geleco por perto.
    let hole = 0;
    for (let px = 0; px <= 10; px++) for (let py = 0; py <= 10; py++) {
      const X = area.x + (w * px) / 10, Y = area.y + (h * py) / 10;
      hole = Math.max(hole, Math.min(...crowd.list.map((g) => Math.hypot(g.x - X, g.y - crowd.w / 2 - Y))));
    }
    assert.ok(hole < Math.sqrt((w * h) / n) * 1.15, `${w}x${h} com ${n}: buraco de ${hole.toFixed(0)} px`);
    // Saem dez de repente, à vista: os que ficam continuam separados e todos tocáveis.
    crowd.fill(supply.map((q, c) => (c === 2 ? 0 : q)), area, true);
    for (let i = 0; i < 300; i++) crowd.step(1 / 60, i / 60);
    assert.equal(crowd.list.length, n - supply[2]);
    for (const g of crowd.list) assert.equal(crowd.hit(g.x, g.y - g.z - crowd.w * 0.3), g);
  }
});
