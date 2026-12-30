// A multidão: cada geleco é uma gosma com molas. Estica ao pular, amassa ao pousar e continua tremendo.
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/**
 * Quanto passou desde o último quadro, ou 0 se ainda é cedo para outro. O primeiro (`last` = 0) sempre passa:
 * se fosse recusado, `last` nunca sairia do zero e a multidão ficaria invisível para sempre nos aparelhos lentos.
 */
export const elapsed = (now, last, least) => (!last ? 1000 : now - last < least ? 0 : now - last);

export class Crowd {
  constructor() { this.list = []; this.onhop = null; }

  /** Deixa na tela exatamente `supply[c]` gelecos de cada cor. `soft`: só tira, à vista; os outros ficam onde estão. */
  fill(supply, area, soft = false) {
    supply.forEach((q, c) => {
      const same = this.list.filter((g) => g.c === c && !g.gone && !g.fly);
      for (const g of same.slice(q)) if (soft) this.drop(g); else this.list.splice(this.list.indexOf(g), 1);
      for (let k = same.length; k < q; k++) this.list.push(this._born(c));
    });
    if (!soft || this.list.some((g) => g.x === null)) this.resize(area);
  }
  _born(c) {
    return { c, x: null, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 0, sv: 0, l: 0, lv: 0, goo: 0.02, sag: 0, turn: rand(-0.4, 0.4), spin: 0, tx: 0, ty: 0,
      state: "rest", wait: rand(0.1, 1.6), seed: rand(0, 99), size: rand(0.95, 1.05), mood: Math.random() < 0.45 ? 1 : 0, pop: 0 };
  }
  /** Para quem chega: o ponto mais folgado entre alguns sorteados. */
  _place(g) {
    const { x, y, w, h } = this.area;
    let best = -1;
    for (let k = 0; k < 14; k++) {
      const px = x + this.w / 2 + Math.random() * (w - this.w), py = y + this.w + Math.random() * (h - this.w), free = this._free(g, px, py, Infinity);
      if (free > best) { best = free; g.x = px; g.y = py; }
    }
    Object.assign(g, { tx: g.x, ty: g.y });
  }
  resize(area) {
    const old = this.area ?? area, list = this.list.filter((g) => !g.gone && !g.fly);
    this.area = area;
    this.w = clamp(Math.sqrt((area.w * area.h) / Math.max(10, list.length)) * 0.8, 34, 128);
    for (const g of list) if (g.x !== null) {
      g.x = area.x + ((g.x - old.x) / old.w) * area.w;
      g.y = area.y + ((g.y - old.y) / old.h) * area.h;
      Object.assign(g, { z: 0, vx: 0, vy: 0, vz: 0, state: "rest" });
      this._hold(g);
      g.tx = g.x; g.ty = g.y;
    }
    for (const g of list) if (g.x === null) this._place(g);
  }
  /** Some à vista. */
  drop(g) { g.gone = true; }
  /** Distância até o vizinho mais próximo de um ponto, contando para onde cada um está indo. Mais que `most` não importa. */
  _free(g, x, y, most) {
    let near = most * most;
    for (const o of this.list) {
      if (o === g || o.gone || o.fly || o.x === null) continue;
      const dx = o.tx - x, dy = (o.ty - y) * 0.9, d = dx * dx + dy * dy;
      if (d < near) near = d;
    }
    return Math.sqrt(near);
  }
  _hold(g) {
    const { x, y, w, h } = this.area, half = this.w * 0.5;
    g.x = clamp(g.x, x + half, x + w - half);
    g.y = clamp(g.y, y + this.w, y + h);
  }
  width(g) { return this.w * g.size; }

  /** Quem está mais na frente debaixo do dedo. */
  hit(px, py) {
    let best = null;
    for (const g of this.list) {
      if (g.gone || g.fly) continue;
      const w = this.width(g), dx = Math.abs(px - g.x), dy = g.y - g.z - py;
      if (dx < w * 0.44 && dy > -w * 0.12 && dy < w * 1.02 && (!best || g.y > best.y)) best = g;
    }
    return best;
  }

  /** Pula até `to()` = { x, y (pés), w } e sai da multidão; então chama `done`. */
  send(g, to, done) { g.fly = { t: 0, x: g.x, y: g.y, to, done }; g.pop = 1; }
  _travel(g, dt) {
    const f = g.fly, end = f.to(), k = Math.min(1, (f.t += dt / 0.6)), e = k * k * (3 - 2 * k);
    g.x = f.x + (end.x - f.x) * e; g.y = f.y + (end.y - f.y) * e;
    g.z = Math.sin(k * Math.PI) * this.w * 1.3;
    g.scale = 1 + (end.w / this.width(g) - 1) * e;
    g.turn = k * Math.PI * 2; g.s = Math.sin(k * Math.PI) * 0.2;
    if (k >= 1) { this.list.splice(this.list.indexOf(g), 1); f.done?.(); }
  }

  poke(g, force = 1) { g.sv -= 5 * force; g.goo = Math.min(0.16, g.goo + 0.1 * force); g.lv += rand(-9, 9) * force; }
  /** Todo mundo comemora de uma vez, sem sair de onde está. */
  cheer() { for (const g of this.list) if (!g.gone && !g.fly) { this._jump(g, g.x, g.y, rand(0.9, 1.3)); g.wait = rand(0, 0.25); } }

  /**
   * Passeia para qualquer lado: sorteia alguns destinos em volta e prefere os mais folgados. É só uma preferência,
   * por isso eles cruzam uns com os outros, mas ninguém se junta num canto só.
   */
  _roam(g) {
    const { x, y, w, h } = this.area, far = this.w * (Math.random() < 0.3 ? 3.4 : 2), half = this.w / 2;
    let best = -Infinity, to = [g.x, g.y];
    for (let k = 0; k < 20; k++) { // em telas pequenas metade cai fora; com poucos sorteios, uma cor tapa a outra
      const a = rand(0, Math.PI * 2), d = far * rand(0.45, 1), px = g.x + Math.cos(a) * d, py = g.y + Math.sin(a) * d * 0.85;
      if (px < x + half || px > x + w - half || py < y + this.w || py > y + h) continue; // para dentro da tela
      const good = this._free(g, px, py, this.w * 1.5) + rand(0, this.w * 0.2);
      if (good > best) { best = good; to = [px, py]; }
    }
    return to;
  }
  _jump(g, x, y, power) {
    const { area } = this, half = this.w * 0.5;
    g.tx = clamp(x, area.x + half, area.x + area.w - half);
    g.ty = clamp(y, area.y + this.w, area.y + area.h);
    g.power = power;
    g.state = "crouch";
    g.wait = rand(0.1, 0.17);
    g.sv -= 4.5;
  }

  step(dt, now) {
    const w = this.w, gravity = w * 17;
    for (const g of [...this.list]) {
      if (g.fly) this._travel(g, dt);
      else if (g.gone && (g.pop = Math.min(0.55, g.pop) - dt * 1.6) <= 0) this.list.splice(this.list.indexOf(g), 1);
    }
    this.list.forEach((g) => {
      if (g.fly) return;
      g.wait -= dt;
      if (g.state === "rest" && g.wait <= 0) {
        const [x, y] = this._roam(g);
        this._jump(g, x, y, Math.random() < 0.16 ? rand(1, 1.25) : rand(0.55, 0.9));
        if (Math.random() < 0.07) g.spin = Math.random() < 0.5 ? 1 : -1; // pirueta
      } else if (g.state === "crouch" && g.wait <= 0) {
        g.vz = Math.sqrt(2 * gravity * w * 0.34 * g.power);
        const air = (2 * g.vz) / gravity;
        g.vx = (g.tx - g.x) / air; g.vy = (g.ty - g.y) / air; g.air = air; g.flown = 0;
        g.sv += 7 * g.power;
        g.state = "air";
        this.onhop?.(g, "hop");
      } else if (g.state === "air") {
        const go = clamp(g.air - g.flown, 0, dt); g.x += g.vx * go; g.y += g.vy * go; g.z += g.vz * dt; g.vz -= gravity * dt; g.flown += dt;
        if (g.z <= 0 && g.vz < 0) {
          const hard = Math.min(1.5, -g.vz / (w * 3.6));
          Object.assign(g, { z: 0, vz: 0, state: "rest", spin: 0, sag: 0.24 * hard, wait: Math.random() < 0.5 ? rand(0.05, 0.3) : rand(0.5, 2.4) });
          g.sv -= 6.4 * hard; g.lv += (g.vx / w) * 7; g.goo = Math.min(0.15, g.goo + 0.085 * hard);
          g.vx = g.vy = 0;
          this._hold(g);
          this.onhop?.(g, "land");
        }
      }
      // Molas pouco amortecidas: a gosma demora a sossegar.
      const stretch = g.state === "air" ? 0.16 * Math.min(1, Math.abs(g.vz) / (w * 3.5)) : g.state === "crouch" ? -0.2 : 0;
      g.sv += (-210 * (g.s - stretch) - 6.5 * g.sv) * dt; g.s = clamp(g.s + g.sv * dt, -0.42, 0.45);
      const back = g.state === "air" ? clamp((-g.vx / w) * 0.45, -1.6, 1.6) : 0;
      g.lv += (-120 * (g.l - back) - 4.2 * g.lv) * dt; g.l = clamp(g.l + g.lv * dt, -2.4, 2.4);
      g.goo += (0.016 - g.goo) * Math.min(1, 2.1 * dt);
      g.sag += -g.sag * Math.min(1, 5 * dt);
      const face = g.state === "air" ? clamp((g.vx / w) * 0.5, -0.9, 0.9) : Math.sin(now * 0.6 + g.seed) * 0.4;
      g.turn += (face - g.turn) * Math.min(1, 6 * dt);
      if (g.pop < 1 && !g.gone) g.pop = Math.min(1, g.pop + dt * 1.7);
    });
    // Quem parou colado em alguém escorrega para o lado, devagar.
    const near = w * 0.95;
    for (let i = 0; i < this.list.length; i++) for (let j = i + 1; j < this.list.length; j++) {
      const a = this.list[i], b = this.list[j], dx = b.x - a.x, dy = b.y - a.y;
      if (dx > near || dx < -near || dy > near || dy < -near || a.state === "air" || b.state === "air" || a.fly || b.fly) continue;
      const d = Math.hypot(dx, dy) || 1;
      if (d >= near) continue;
      const push = ((near - d) / d) * 3.6 * dt;
      a.x -= dx * push; b.x += dx * push; a.y -= dy * push; b.y += dy * push;
      this._hold(a); this._hold(b);
      if (a.state === "rest") { a.tx = a.x; a.ty = a.y; } if (b.state === "rest") { b.tx = b.x; b.ty = b.y; }
    }
  }

  /** Forma do corpo neste instante; vale para o 3D e para o desenho 2D. */
  pose(g, now, look) {
    const w = this.width(g), t = now + g.seed, grow = g.pop < 1 ? 1 - Math.cos(g.pop * 7.5) * Math.exp(-g.pop * 5) : 1, W = w * Math.max(0.01, grow) * (g.scale ?? 1);
    const tall = Math.max(0.6, 1 + g.s + Math.sin(t * 3.1) * 0.022), dx = look ? clamp((look.x - g.x) / 90, -1, 1) : 0;
    return {
      c: g.c, mood: g.mood, x: g.x - W / 2, y: g.y - g.z - W * 1.04, w: W, ground: g.y,
      tall, wide: Math.min(1.42, 1 / Math.sqrt(tall)), lean: g.l + Math.sin(t * 2.3) * 0.16, phase: t * 2,
      turn: g.turn * (look ? 0.4 : 1) + dx * 0.55 + (g.spin && g.state === "air" ? g.spin * Math.min(1, g.flown / g.air) * Math.PI * 2 : 0),
      goo: [g.goo, t * 9, g.sag, 0.008], // o último é o "motorzinho", sempre ligado
      gaze: Math.abs(dx) > 0.1 ? 0 : [0, -1, 0, 1, 0, 0, 1, -1][Math.floor(t * 0.85) % 8], // sem ninguém por perto, olha em volta
      blink: (t * 0.29) % 1 > 0.965 ? 0.1 : 1,
    };
  }
}
