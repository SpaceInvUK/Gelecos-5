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

test("andam livres pela tela, espalhados: sempre dá para escolher qualquer cor", () => {
  for (const [w, h] of [[340, 430], [370, 560], [300, 330], [560, 290], [900, 520]]) for (const n of [60, 45, 23, 7]) {
    const crowd = new Crowd(), area = { x: 10, y: 100, w, h }, supply = [0, 1, 2, 3, 4].map((c) => Math.floor((n + c) / 5)), name = `${w}x${h} com ${n}`;
    crowd.fill(supply, area);
    const from = new Map(crowd.list.map((g) => [g, [g.x, g.y]])), gone = new Map(crowd.list.map((g) => [g, 0]));
    const lost = [0, 0, 0, 0, 0];
    let covered = 0, buried = 0, looks = 0, holes = 0;
    for (let i = 0; i < 60 * 40; i++) {
      crowd.step(1 / 60, i / 60);
      for (const g of crowd.list) { const [x, y] = from.get(g); gone.set(g, Math.max(gone.get(g), Math.hypot(g.x - x, g.y - y))); }
      if (i % 6) continue; // 10 olhadas por segundo: um sumiço só conta se for contínuo
      looks++;
      // Visível = tocar no meio do corpo escolhe ele mesmo.
      const free = crowd.list.filter((g) => crowd.hit(g.x, g.y - g.z - crowd.w * 0.45) === g);
      const seen = new Set(free.map((g) => g.c));
      for (let c = 0; c < 5; c++) { lost[c] = seen.has(c) ? 0 : lost[c] + 1; assert.ok(lost[c] < 15, `${name}: uma cor ficou coberta por 1,5 s`); }
      covered += seen.size < 5;
      buried += 1 - free.length / n;
      let hole = 0;
      for (let px = 0; px <= 8; px++) for (let py = 0; py <= 8; py++) hole = Math.max(hole, Math.min(...crowd.list.map((g) => Math.hypot(g.x - area.x - (w * px) / 8, g.y - crowd.w / 2 - area.y - (h * py) / 8))));
      holes += hole;
    }
    assert.ok(covered / looks < 0.25, `${name}: alguma cor coberta em ${(100 * covered / looks).toFixed(0)}% do tempo`);
    assert.ok(buried / looks < 0.14, `${name}: ${(100 * buried / looks).toFixed(1)}% escondidos`);
    if (n >= 23) assert.ok(holes / looks < Math.sqrt((w * h) / n) * 2, `${name}: buraco médio de ${(holes / looks).toFixed(0)} px`);
    const walked = [...gone.values()].sort((a, b) => a - b)[Math.floor(n / 4)];
    assert.ok(walked > crowd.w * 1.8, `${name}: andaram só ${(walked / crowd.w).toFixed(1)} corpos`);
  }
});
