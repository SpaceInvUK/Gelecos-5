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
    if (i === 600) crowd.cheer(195, 400, 180);
    if (i === 900) crowd.resize({ x: 10, y: 60, w: 820, h: 300 });
  }
  const now = crowd.area;
  for (const g of crowd.list) {
    assert.ok(g.x >= now.x && g.x <= now.x + now.w && g.y >= now.y && g.y <= now.y + now.h, JSON.stringify(g));
    assert.ok(Object.values(crowd.pose(g, 30)).flat().every(Number.isFinite));
  }
  assert.ok(hops > 500, `todo mundo se mexe (${hops})`);
  crowd.fill([9, 8, 8, 0, 9], now);
  assert.deepEqual(count(crowd), [9, 8, 8, 0, 9]);
  for (const g of crowd.list) assert.ok(crowd.hit(g.x, g.y - g.z - 5), "dá para tocar em qualquer um");
});
