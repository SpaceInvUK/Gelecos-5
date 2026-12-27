// Tela cheia do começo do turno: a multidão de gelecos, um para cada peça que ainda resta.
// Tocado um, ele dá um zoom, vira de costas, mostra o número e voa para o centro da mesa.
import { Crowd } from "./crowd.js";
import { T } from "./i18n.js";
import { dotsOf, jelly } from "./jelly.js";
import { cheer, tune, voice } from "./sound.js";

const calm = matchMedia("(prefers-reduced-motion: reduce)");
const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const clamp = (t) => Math.min(1, Math.max(0, t));
const lerp = (a, b, t) => a + (b - a) * t;
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const SPIN = 1150, HOLD = 1350, FLY = 720;

// Qualidade automática: 0 = máxima. Cada degrau alivia o aparelho; o último limita a 30 quadros por segundo.
const LEVELS = [{ dpr: 2, gap: 10 }, { dpr: 1.5, gap: 10 }, { dpr: 1.15, gap: 14, lite: true }, { dpr: 1, gap: 30, lite: true }];
const KEEP = "gelecos:leve";
const firstLevel = () => {
  let saved = 0;
  try { saved = Number(localStorage.getItem(KEEP)) || 0; } catch { /* sem armazenamento */ }
  // Um engasgo passageiro não condena o aparelho: a cada visita tenta um degrau melhor.
  return Math.min(3, Math.max(0, saved - 1, (navigator.deviceMemory ?? 8) <= 3 || (navigator.hardwareConcurrency ?? 8) <= 4 ? 1 : 0));
};

export class TurnScreen {
  constructor(root, app, onpick) {
    Object.assign(this, { root, app, onpick, stage: undefined, state: "closed", star: null, look: null, crowd: new Crowd(), level: firstLevel() });
    this.#ease();
    this.canvas = root.querySelector(".view");
    this.sheet = root.querySelector(".crowd");
    this.crowd.onhop = (g, kind) => { if (this.state === "idle") voice(g.c, kind, 0.035); };
    addEventListener("resize", () => { if (this.isOpen) { this.stage?.resize(); this.crowd.resize(this.#area()); if (calm.matches) this.#frame(0); } });
    root.addEventListener("pointermove", (e) => { this.look = { x: e.clientX, y: e.clientY }; });
    root.addEventListener("pointerdown", (e) => {
      this.look = { x: e.clientX, y: e.clientY };
      if (this.state !== "idle" || e.target.closest("button")) return;
      const g = this.crowd.hit(e.clientX, e.clientY);
      if (g) this.onpick(g.c, g);
    });
  }

  get isOpen() { return this.state !== "closed"; }
  get busy() { return this.state === "show"; }

  /** Monta os modelos com antecedência, para a primeira abertura não engasgar. */
  async warm() {
    if (this.stage !== undefined) return this.warming;
    this.stage = null;
    this.warming = (async () => {
      try {
        const { createStage } = await import("./gel3d.js"), stage = createStage(this.canvas);
        await document.fonts?.load('800 20px "Baloo 2"').catch(() => {});
        await stage?.bake(Math.min(innerWidth, innerHeight) > 640 && !this.level ? 4096 : 2048, () => new Promise((ok) => setTimeout(ok, this.isOpen ? 0 : 12)));
        if (stage && !stage.lost) { this.stage = stage; stage.rest(); }
      } catch (err) { console.warn("Sem 3D, usando 2D:", err); }
    })();
    return this.warming;
  }

  /** Aplica o degrau de qualidade atual. */
  #ease() {
    const now = LEVELS[this.level];
    document.documentElement.classList.toggle("leve", Boolean(now.lite));
    if (this.stage) { this.stage.maxDpr = now.dpr; if (this.isOpen) this.stage.resize(); }
  }
  #rays() {
    const cv = this.root.querySelector(".rays"), g = cv.getContext("2d");
    if (cv.width === 512) return;
    // Figura pequena esticada: girar uma camada do tamanho real ocupava mais de 100 MB de vídeo.
    cv.width = cv.height = 512;
    g.fillStyle = "#ffffff58"; g.translate(256, 256);
    for (let i = 0; i < 18; i++) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 256, (i * Math.PI) / 9, (i * Math.PI) / 9 + Math.PI / 18); g.fill(); }
  }

  #area() {
    const r = this.root.querySelector(".arena").getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height };
  }

  async open(supply) {
    if (this.isOpen) return;
    this.state = "idle";
    this.star = this.look = null;
    this.#rays();
    // O Android costuma tomar a placa de vídeo de abas em segundo plano: na vez seguinte, monta tudo de novo.
    if ((this.stage?.lost || this.fell) && (this.falls = (this.falls ?? 0) + 1) < 4) {
      const fresh = this.canvas.cloneNode();
      this.canvas.replaceWith(fresh);
      Object.assign(this, { canvas: fresh, stage: undefined, fell: false });
    }
    await this.warm();
    if (this.state !== "idle") return; // fechou enquanto carregava
    if (this.stage?.lost) this.stage = null;
    this.root.querySelector(".inside").innerHTML = `<h2 id="turnTitle" tabindex="-1" aria-live="polite" aria-label="${T.yourTurn}">${[...T.yourTurn].map((ch, i) => `<span aria-hidden="true" style="--i:${i}">${ch === " " ? "&nbsp;" : ch}</span>`).join("")}</h2>
      <p class="say" aria-live="off"></p><div class="arena"></div>
      <div class="sr">${supply.map((q, c) => `<button data-do="reveal" data-c="${c}" ${q ? "" : "disabled"}>${T.revealLabel(T.colors[c], q)}</button>`).join("")}</div>
      <button class="btn alt peek" data-do="peek">${T.seeBoard}</button>`;
    this.root.className = this.stage ? "in three" : "in";
    this.root.hidden = false;
    // Com a multidão cobrindo tudo, a mesa atrás descansa.
    this.cover = setTimeout(() => document.body.classList.add("under"), 380);
    this.app.inert = true;
    document.body.classList.add("locked");
    this.#talk();
    this.root.querySelector("h2").focus({ preventScroll: true });
    this.crowd.fill(supply, this.#area());
    for (const g of this.crowd.list) if (calm.matches) g.pop = 1; else { g.pop = 0; if (g.state === "rest") g.wait = Math.random() * 1.2; }
    this.#ease();
    this.last = 0;
    this.pace = 16;
    this.since = performance.now();
    if (calm.matches) this.#frame(0); else this.#run();
  }

  // Frases que vão trocando, para dar vontade de tocar.
  #talk() {
    let at = Math.floor(Math.random() * T.crowdSay.length);
    const next = () => { const el = this.root.querySelector(".say"); if (el) el.innerHTML = `<span>${T.crowdSay[at++ % T.crowdSay.length]}</span>`; };
    next();
    clearInterval(this.talking);
    this.talking = setInterval(next, 3200);
  }

  choose(c, g = null) {
    if (this.state !== "idle") return false;
    const same = this.crowd.list.filter((k) => k.c === c);
    this.star = g ?? same[Math.floor(Math.random() * same.length)];
    if (!this.star) return false;
    this.state = "wait";
    this.crowd.poke(this.star, 1.6);
    this.root.classList.add("picked");
    voice(c, "pick", 0.16);
    return true;
  }
  /** O servidor não aceitou ou a conexão caiu: pode escolher de novo. */
  cancel() {
    if (this.state !== "wait") return;
    this.state = "idle";
    this.star = null;
    this.root.classList.remove("picked");
  }

  /** Mostra o número e leva o geleco até `target()`, o lugar dele no centro. */
  async reveal(c, n, target) {
    if (!this.isOpen || this.busy) return;
    clearInterval(this.talking);
    const star = this.star?.c === c ? this.star : this.crowd.list.find((g) => g.c === c);
    if (!star) return this.close(true);
    this.state = "show";
    this.crowd.list = this.crowd.list.filter((g) => g !== star); // na multidão fica um a menos
    this.stage?.setNumber(n, dotsOf(n));
    this.show = { n, target, star, from: this.crowd.pose(star, performance.now() / 1000), start: performance.now(), stage: 0 };
    this.root.classList.add("picked", "show");
    const title = this.root.querySelector("h2");
    title.setAttribute("aria-label", T.jellyBack(T.colors[c], n, T.dots(dotsOf(n))));
    this.root.querySelector(".say").innerHTML = "&nbsp;";
    if (calm.matches) { this.show.start = performance.now() - SPIN; this.#frame(0); tune("reveal"); await wait(1500); } else {
      await new Promise((ok) => { this.done = ok; setTimeout(ok, SPIN + HOLD + FLY + 1500); }); // aba escondida não prende a tela
    }
    this.close(true);
  }

  async close(now = false) {
    if (!this.isOpen) return;
    this.state = "closed";
    cancelAnimationFrame(this.raf);
    clearInterval(this.talking);
    this.app.inert = false;
    clearTimeout(this.cover);
    document.body.classList.remove("locked", "under");
    this.show?.el?.remove();
    this.show = null;
    if (!now && !calm.matches) {
      this.root.classList.add("out");
      await wait(260);
      if (this.isOpen) return;
    }
    this.root.hidden = true;
    this.root.className = "";
    this.stage?.rest();
    for (const [g, el] of this.dolls ?? []) { el.remove(); this.dolls.delete(g); }
  }

  #run() {
    cancelAnimationFrame(this.raf);
    const tick = (now) => {
      if (!this.isOpen) return;
      this.raf = requestAnimationFrame(tick);
      const gap = this.last ? now - this.last : 16;
      if (gap < LEVELS[this.level].gap) return; // tela de 120 Hz: 60 quadros já ficam lisos
      this.last = now;
      if (gap < 250) this.pace += (gap - this.pace) * 0.06;
      if (this.level < 3 && this.pace > 23 && now - this.since > 700) { // não está dando conta: desce um degrau
        this.level++; this.pace = 16; this.since = now;
        try { localStorage.setItem(KEEP, this.level); } catch { /* idem */ }
        this.#ease();
      }
      const dt = Math.min(0.05, gap / 1000), steps = dt > 0.02 ? 2 : 1;
      for (let i = 0; i < steps; i++) this.crowd.step(dt / steps, now / 1000);
      this.#frame(now);
    };
    this.raf = requestAnimationFrame(tick);
  }

  #frame(now) {
    if (this.stage?.lost) { this.stage = null; this.fell = true; this.root.classList.remove("three"); }
    const t = now / 1000, list = this.crowd.list, show = this.state === "show" ? this.#star(now || performance.now()) : null, leave = show?.fly ?? 0;
    // Quase sempre já está em ordem: a inserção custa menos que ordenar tudo de novo.
    for (let i = 1; i < list.length; i++) for (let k = i; k > 0 && list[k - 1].y > list[k].y; k--) [list[k - 1], list[k]] = [list[k], list[k - 1]];
    const eyes = this.star && this.state === "wait" ? this.star : this.look, down = leave * leave * innerHeight * 0.9, poses = list.map((g) => {
      const p = this.crowd.pose(g, t, eyes);
      p.y += down; p.ground += down; p.dim = show?.dim ?? 1; p.z = g.z;
      if (g === this.star && this.state === "wait") p.lean += Math.sin(t * 30) * 0.4;
      return p;
    });
    if (this.stage) {
      const top = -this.crowd.w * 1.5;
      this.stage.clear();
      for (const p of poses) if (p.ground < innerHeight + 40) this.stage.shadow(p.x + p.w / 2, p.ground, p.w * (1 - Math.min(0.5, p.z / (p.w * 3))), 0.34);
      for (const p of poses) if (p.y > top && p.y < innerHeight) this.stage.sprite(p);
      if (show) this.stage.hero(show.pose, show.glow); else this.stage.paint();
    } else this.#paint(list, poses, show);
  }

  /** O escolhido: gira até ficar de costas no meio da tela, espera e voa para a mesa. */
  #star(now) {
    const s = this.show, t = now - s.start, a = ease(clamp(t / SPIN)), f = ease(clamp((t - SPIN - HOLD) / FLY)), land = Math.max(0, t - SPIN) / 1000;
    const wide = Math.min(innerWidth * 0.8, innerHeight * 0.6, 460), mid = { x: (innerWidth - wide) / 2, y: innerHeight * 0.5 - wide * 0.55, w: wide };
    if (t >= SPIN * 0.75 && s.stage < 1) { s.stage = 1; tune("reveal"); }
    if (t >= SPIN && s.stage < 2) { s.stage = 2; this.crowd.cheer(innerWidth / 2, innerHeight * 0.62, wide * 0.75); cheer(); navigator.vibrate?.(25); }
    if (t >= SPIN + HOLD && s.stage < 3 && !calm.matches) { s.stage = 3; this.#shrink(s.target); }
    const end = (f && s.target()) || mid;
    const box = f ? { x: lerp(mid.x, end.x, f), y: lerp(mid.y, end.y, f) - Math.sin(f * Math.PI) * 60, w: lerp(mid.w, end.w, f) }
      : { x: lerp(s.from.x, mid.x, a), y: lerp(s.from.y, mid.y, a) - Math.sin(a * Math.PI) * wide * 0.25, w: lerp(s.from.w, mid.w, a) };
    // Treme inteiro quando para de girar, como pudim batido na mesa.
    const wob = calm.matches ? 0 : a < 1 ? Math.sin(a * Math.PI) * -0.16 : Math.cos(land * 15) * Math.exp(-land * 3) * 0.2;
    if (f >= 1) this.done?.();
    // Ao mostrar o número ele cresce num tranco, e a multidão escurece para o olho ir direto nele.
    const kick = a < 1 || f || calm.matches ? 0 : Math.exp(-land * 5) * Math.sin(land * 14) * 0.12 * box.w;
    box.x -= kick / 2; box.y -= kick * 0.6; box.w += kick;
    return { fly: calm.matches ? 0 : f, dim: 1 - 0.58 * a * (1 - f), glow: 0.6 * clamp(a * 2 - 1) * (1 - f), pose: {
      c: s.star.c, ...box, turn: a * Math.PI * 3, tall: 1 - wob, wide: 1 / Math.sqrt(1 - wob), lean: calm.matches ? 0 : Math.sin(land * 11) * Math.exp(-land * 2.4) * 0.9,
      phase: now / 400, goo: [0.02 + 0.09 * Math.exp(-land * 2.2) * (a < 1 ? a : 1), now / 90, 0, calm.matches ? 0 : 0.006], number: clamp(a * 3),
    } };
  }

  // A tela inteira encolhe até virar o centro da mesa.
  #shrink(target) {
    const r = target.area(), bg = this.root.querySelector(".bg");
    this.root.classList.add("leaving");
    document.body.classList.remove("under");
    if (r) bg.animate([{ transform: "none", borderRadius: "0", opacity: 1 }, { transform: `translate(${r.left}px, ${r.top}px) scale(${r.width / innerWidth}, ${r.height / innerHeight})`, borderRadius: "60px", opacity: 0.15 }], { duration: 700, easing: "cubic-bezier(.6,0,.3,1)", fill: "forwards" }).finished.then((anim) => setTimeout(() => anim.cancel(), 60), () => {});
  }

  // ---------- sem WebGL: a mesma física move desenhos ----------
  #doll(html) { const el = document.createElement("div"); el.innerHTML = html; this.sheet.append(el); return el; }
  #pin(el, p, z) {
    const flat = Math.max(0.05, Math.abs(Math.cos(p.turn)) ** 0.5), s = p.w / 100;
    el.style.zIndex = z;
    el.style.transform = `translate(${p.x + 50 * s}px,${p.y + 104 * s}px) scale(${s}) skewX(${-p.lean * 5}deg) scale(${p.wide * flat},${p.tall}) translate(-50px,-104px)`;
  }
  #paint(list, poses, show) {
    const used = new Set(list);
    this.dolls ??= new Map();
    list.forEach((g, i) => {
      if (!this.dolls.has(g)) this.dolls.set(g, this.#doll(jelly(g.c, 0, { cls: "still", label: "" })));
      this.#pin(this.dolls.get(g), poses[i], i);
    });
    for (const [g, el] of this.dolls) if (!used.has(g)) { el.remove(); this.dolls.delete(g); }
    if (!show) return;
    const back = Math.cos(show.pose.turn) < 0, s = this.show;
    if (s.back !== back) { s.el?.remove(); s.back = back; s.el = this.#doll(jelly(s.star.c, back ? s.n : 0, { cls: "still", label: "" })); }
    this.#pin(s.el, show.pose, 999);
  }
}
