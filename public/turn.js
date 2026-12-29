// Tela cheia da multidão: um geleco para cada peça que ainda resta. Dois usos:
// - na vez: tocado um, ele dá um zoom, vira de costas, mostra o número e voa para o centro da mesa;
// - na preparação (`draft`): a pessoa pega cinco, um de cada cor, que pulam para as vagas de baixo.
// Nunca fica vazia: 3D; se a placa de vídeo falhar, desenhos 2D; se nem isso, botões comuns.
import { Crowd, elapsed } from "./crowd.js";
import { T } from "./i18n.js";
import { colorOf, dotsOf, jelly } from "./jelly.js";
import { cheer, sfx, voice } from "./sound.js";

const calm = matchMedia("(prefers-reduced-motion: reduce)");
const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const clamp = (t) => Math.min(1, Math.max(0, t));
const lerp = (a, b, t) => a + (b - a) * t;
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const SPIN = 1150, HOLD = 1350, FLY = 720;

// Qualidade automática: 0 = máxima. Cada degrau alivia o aparelho; o último limita a 30 quadros por segundo.
const LEVELS = [{ dpr: 2, gap: 10 }, { dpr: 1.5, gap: 10 }, { dpr: 1.15, gap: 14, lite: true }, { dpr: 1, gap: 30, lite: true }];
const KEEP = "gelecos:leve";
const save = (key, value) => { try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value); } catch { /* sem armazenamento */ } };
const load = (key) => { try { return localStorage.getItem(key); } catch { return null; } };

// ---------- modo simples ----------
const BAD = "gelecos:sem3d", OPEN = "gelecos:aberto", SIMPLE = "gelecos:simples", REST = 3 * 24 * 3600_000;
// Se na última visita o navegador morreu com a multidão 3D aberta, este aparelho descansa do 3D por uns dias.
// Se a pessoa só recarregou a página nessa hora, talvez não estivesse vendo nada: 2D nesta visita.
const before = load(OPEN);
if (before === "3d") save(BAD, Date.now() + REST);
save(OPEN, null);
let flat = before === "recarregou";
export const simple = {
  get on() { const wish = load(SIMPLE); return wish ? wish === "sim" : flat || Number(load(BAD)) > Date.now(); },
  set(v) { flat = false; save(BAD, null); save(SIMPLE, v ? "sim" : null); },
};
const firstLevel = () => {
  const saved = Number(load(KEEP)) || 0;
  // Um engasgo passageiro não condena o aparelho: a cada visita tenta um degrau melhor.
  return Math.min(3, Math.max(0, saved - 1, (navigator.deviceMemory ?? 8) <= 3 || (navigator.hardwareConcurrency ?? 8) <= 4 ? 1 : 0));
};

export class TurnScreen {
  constructor(root, app, onpick) {
    Object.assign(this, { root, app, onpick, stage: undefined, state: "closed", star: null, look: null, crowd: new Crowd(), level: firstLevel(), frames: 0 });
    this._ease();
    this.canvas = root.querySelector(".view");
    this.sheet = root.querySelector(".crowd");
    this.crowd.onhop = (g, kind) => { if (this.state === "idle") voice(g.c, kind, 0.035); };
    // Guarda que o 3D está na tela, para reconhecer um travamento na próxima visita. Minimizar não conta.
    addEventListener("pagehide", () => { this.gone = true; if (this.live && this.isOpen) save(OPEN, "recarregou"); });
    addEventListener("pageshow", () => { this.gone = false; });
    document.addEventListener("visibilitychange", () => { if (!this.gone && this.live && this.isOpen) save(OPEN, document.hidden ? null : "3d"); });
    addEventListener("resize", () => { if (this.isOpen && !this.root.hidden) { if (this.live) this.stage.resize(); this.crowd.resize(this._area()); if (calm.matches) this._safe(0); } });
    root.addEventListener("pointermove", (e) => { this.look = { x: e.clientX, y: e.clientY }; });
    root.addEventListener("pointerdown", (e) => {
      this.look = { x: e.clientX, y: e.clientY };
      // A multidão pode chegar sozinha: o toque que já estava a caminho da prancheta não escolhe ninguém.
      if (this.state !== "idle" || e.target.closest("button") || performance.now() - this.born < 450) return;
      const g = this.crowd.hit(e.clientX, e.clientY);
      if (g) this.onpick(g.c, g);
    });
  }

  get isOpen() { return this.state !== "closed"; }
  get busy() { return this.state === "show"; }

  /** Monta os modelos com antecedência, para a primeira abertura não engasgar. */
  async warm() {
    if (simple.on) return;
    if (this.stage !== undefined) return this.warming;
    this.stage = null;
    this.warming = (async () => {
      try {
        const { createStage } = await import("./gel3d.js"), stage = createStage(this.canvas);
        await Promise.race([document.fonts?.load('800 20px "Baloo 2"').catch(() => {}), wait(1500)]);
        await stage?.bake(Math.min(innerWidth, innerHeight) > 640 && !this.level ? 4096 : 2048, () => wait(this.isOpen ? 0 : 12), this.level ? 1024 : 1536);
        if (stage?.ready && !stage.lost) { this.stage = stage; if (!this.live) stage.rest(); }
      } catch (err) { console.warn("Sem 3D, usando 2D:", err); }
    })();
    return this.warming;
  }

  /** Aplica o degrau de qualidade atual. */
  _ease() {
    const now = LEVELS[this.level];
    document.documentElement.classList.toggle("leve", Boolean(now.lite));
    if (this.stage) { this.stage.maxDpr = now.dpr; if (this.live) this.stage.resize(); }
  }
  _rays() {
    const cv = this.root.querySelector(".rays"), g = cv.getContext("2d");
    if (cv.width === 512) return;
    // Figura pequena esticada: girar uma camada do tamanho real ocupava mais de 100 MB de vídeo.
    cv.width = cv.height = 512;
    g.fillStyle = "#ffffff58"; g.translate(256, 256);
    for (let i = 0; i < 18; i++) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 256, (i * Math.PI) / 9, (i * Math.PI) / 9 + Math.PI / 18); g.fill(); }
  }

  _area() {
    const r = this.root.querySelector(".arena").getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height };
  }

  /** `table`: as peças do meio, que ficam à vista com a vaga do próximo. `draft`: { have: [{ c, n }], title, say }. `key` identifica esta abertura. */
  async open(supply, how) {
    try { await this._open(supply, how); } catch (err) { console.error(err); this.close(true); } // a mesa sempre volta a aparecer
  }
  async _open(supply, { draft = null, table = [], key = "" } = {}) {
    if (this.isOpen) return;
    Object.assign(this, { draft, key, asked: new Set(), live: false, count: 0, voids: 0 });
    this.state = "idle";
    this.star = this.look = null;
    this._rays();
    // O Android costuma tomar a placa de vídeo de abas em segundo plano: na vez seguinte, monta tudo de novo.
    if (this.stage?.lost && (this.falls = (this.falls ?? 0) + 1) < 4) {
      const fresh = this.canvas.cloneNode();
      this.canvas.replaceWith(fresh);
      Object.assign(this, { canvas: fresh, stage: undefined });
    }
    // O 3D tem um instante para ficar pronto; se demorar, esta rodada começa em 2D.
    await Promise.race([this.warm(), wait(1600)]);
    if (this.state !== "idle" || this.key !== key) return; // fechou enquanto carregava
    if (this.stage?.lost) this.stage = null;
    this.live = Boolean(this.stage) && !simple.on;
    const title = draft?.title ?? T.yourTurn;
    this.root.querySelector(".inside").innerHTML = `<h2 id="turnTitle" tabindex="-1" aria-live="polite" aria-label="${title}">${[...title].map((ch, i) => `<span aria-hidden="true" style="--i:${i}">${ch === " " ? "&nbsp;" : ch}</span>`).join("")}</h2>
      <div class="hud"><span class="clock" data-clock role="timer"></span><p class="say" aria-live="off"></p></div><div class="arena"></div>
      <div class="sr">${supply.map((q, c) => `<button data-do="reveal" data-c="${c}" ${q ? "" : "disabled"}>${T.revealLabel(T.colors[c], q)}</button>`).join("")}</div>
      ${draft ? '<div class="slots"></div>' : `<div class="dock"><b>${T.center}</b><div class="mid">${table.map((n) => `<div>${jelly(colorOf(n), n, { cls: "still" })}</div>`).join("")}<div class="spot"><b aria-hidden="true">?</b></div></div></div><button class="btn alt peek" data-do="peek">${T.seeBoard}</button>`}
      <button class="link help" data-do="simple">${T.nobody}</button>`;
    this.root.className = `in ${this.live ? "three" : ""} ${draft ? "draft" : ""}`;
    this.root.hidden = false;
    if (this.live) save(OPEN, "3d");
    if (draft) this._slots();
    // Falha que o jogo não consegue enxergar: a própria pessoa troca de modo.
    clearTimeout(this.helping);
    if (this.live) this.helping = setTimeout(() => { const el = this.root.querySelector(".help"); if (el && this.live) el.classList.add("on"); }, 5000);
    // Com a multidão cobrindo tudo, a mesa atrás descansa.
    this.cover = setTimeout(() => document.body.classList.add("under"), 380);
    this.app.inert = true;
    document.body.classList.add("locked");
    this._talk();
    this.root.querySelector("h2").focus({ preventScroll: true });
    this.crowd.list = this.crowd.list.filter((g) => !g.gone && !g.fly);
    this.crowd.fill(this._left(supply), this._area());
    for (const g of this.crowd.list) if (calm.matches) g.pop = 1; else { g.pop = 0; if (g.state === "rest") g.wait = Math.random() * 1.2; }
    this._ease();
    this.last = 0;
    this.pace = 16;
    this.since = this.born = performance.now();
    if (calm.matches) this._safe(0); else this._run();
    this._guard();
  }
  /** Vigia de fora: se nenhum quadro foi desenhado neste intervalo, larga o 3D e recomeça; se nem assim, botões. */
  _guard() {
    clearInterval(this.guard);
    let seen = this.frames, stuck = 0;
    this.guard = setInterval(() => {
      if (!this.isOpen) return clearInterval(this.guard);
      if (document.hidden || calm.matches || this.frames !== seen) { seen = this.frames; stuck = 0; return; }
      if (this.live) this._fail("nenhum quadro desenhado");
      if (++stuck > 1) this.root.classList.add("plain");
      this.last = 0;
      this._safe(performance.now());
      this._run();
      seen = this.frames;
    }, 1200);
  }

  // ---------- preparação: cinco vagas, uma de cada cor ----------
  /** Some da multidão a cor que a pessoa já pegou. */
  _left(supply) { return this.draft ? supply.map((q, c) => (this.asked.has(c) || this.draft.have.some((t) => t.c === c) ? 0 : q)) : supply; }
  _slots() {
    const html = [0, 1, 2, 3, 4].map((c) => {
      const got = this.draft.have.find((t) => t.c === c);
      return `<span class="slot c${c} ${got ? "got" : ""}" aria-label="${T.colors[c]}">${got ? jelly(c, got.n, { cls: "still", label: got.n ? undefined : "" }) : ""}</span>`;
    }).join(""), el = this.root.querySelector(".slots");
    if (el && el._html !== html) { el._html = html; el.innerHTML = html; }
  }
  /** Chegou o estado novo: o que já é meu e quantos sobraram de cada cor. */
  update(supply, have) {
    if (!this.draft || !this.isOpen || this.root.hidden) return;
    this.draft.have = have;
    for (const t of have) this.asked.delete(t.c);
    this._slots();
    this.crowd.fill(this._left(supply), this._area(), !calm.matches);
    this.root.querySelectorAll(".sr button").forEach((b, c) => { b.disabled = !this._left(supply)[c]; });
    if (calm.matches) this._safe(0);
  }
  _grab(c, g) {
    if (this.asked.has(c) || this.draft.have.some((t) => t.c === c)) return false;
    const star = g ?? this.crowd.list.find((k) => k.c === c && !k.gone && !k.fly), slot = this.root.querySelector(`.slot.c${c}`);
    this.asked.add(c);
    sfx("choose"); voice(c, "pick", 0.14);
    navigator.vibrate?.(15);
    for (const k of this.crowd.list) if (k.c === c && k !== star) this.crowd.drop(k);
    if (star) this.crowd.send(star, () => { const r = slot.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.bottom - 4, w: r.width * 0.86 }; }, () => voice(c, "land", 0.08));
    return true;
  }

  // Frases que vão trocando, para dar vontade de tocar.
  _talk() {
    const say = this.draft?.say ?? T.crowdSay;
    // A primeira frase diz o que fazer e volta sempre; no meio dela, as engraçadas.
    let at = 0;
    const next = () => { const el = this.root.querySelector(".say"), k = at++; if (el) el.innerHTML = `<span>${k % 2 ? say[1 + ((k - 1) / 2) % (say.length - 1)] : say[0]}</span>`; };
    next();
    clearInterval(this.talking);
    this.talking = setInterval(next, 3200);
  }

  choose(c, g = null) {
    if (this.state !== "idle") return false;
    if (this.draft) return this._grab(c, g);
    const same = this.crowd.list.filter((k) => k.c === c);
    this.star = g ?? same[Math.floor(Math.random() * same.length)];
    if (!this.star) return false;
    this.state = "wait";
    this.crowd.poke(this.star, 1.6);
    this.root.classList.add("picked");
    sfx("choose"); voice(c, "pick", 0.16);
    return true;
  }
  /** O servidor não aceitou ou a conexão caiu: pode escolher de novo. */
  cancel() {
    this.asked?.clear();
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
    if (this.live) try { this.stage.setNumber(n, dotsOf(n)); } catch (err) { this._fail(err); }
    this.show = { n, target, star, from: this.crowd.pose(star, performance.now() / 1000), start: performance.now(), stage: 0 };
    this.root.classList.add("picked", "show");
    const title = this.root.querySelector("h2");
    title.setAttribute("aria-label", T.jellyBack(T.colors[c], n, T.dots(dotsOf(n))));
    this.root.querySelector(".say").innerHTML = "&nbsp;";
    if (calm.matches) { this.show.start = performance.now() - SPIN; this._safe(0); sfx("reveal"); await wait(1500); } else {
      await new Promise((ok) => { this.done = ok; setTimeout(ok, SPIN + HOLD + FLY + 1500); }); // aba escondida não prende a tela
    }
    this.close(true);
  }

  async close(now = false) {
    if (!this.isOpen) return;
    this.state = "closed";
    cancelAnimationFrame(this.raf);
    clearInterval(this.talking);
    clearTimeout(this.helping);
    clearInterval(this.guard);
    save(OPEN, null);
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
    this.live = false;
    this.stage?.rest();
    for (const [g, el] of this.dolls ?? []) { el.remove(); this.dolls.delete(g); }
  }

  _run() {
    cancelAnimationFrame(this.raf);
    const tick = (now) => {
      if (!this.isOpen) return;
      this.raf = requestAnimationFrame(tick);
      const gap = elapsed(now, this.last, LEVELS[this.level].gap);
      if (!gap) return; // tela de 120 Hz: 60 quadros já ficam lisos
      this.last = now;
      if (gap < 250) this.pace += (gap - this.pace) * 0.06;
      if (this.level < 3 && this.pace > 23 && now - this.since > 700) { // não está dando conta: desce um degrau
        this.level++; this.pace = 16; this.since = now;
        try { localStorage.setItem(KEEP, this.level); } catch { /* idem */ }
        this._ease();
      }
      const dt = Math.min(0.05, gap / 1000), steps = dt > 0.02 ? 2 : 1;
      for (let i = 0; i < steps; i++) this.crowd.step(dt / steps, now / 1000);
      this._safe(now);
    };
    this.raf = requestAnimationFrame(tick);
  }

  /** O 3D parou: segue em 2D no mesmo quadro. Com a tela à vista, a culpa é do aparelho, e ele descansa do 3D. */
  _fail(why) {
    console.warn("3D parou, usando 2D:", why);
    if (!document.hidden) save(BAD, Date.now() + REST);
    save(OPEN, null);
    this.live = false;
    this.root.classList.remove("three");
    const help = this.root.querySelector(".help");
    help?.classList.remove("on");
  }
  /** A pessoa pediu o modo simples com a multidão aberta. */
  drop() { if (this.live) { this._fail("a pedido"); if (calm.matches) this._safe(0); } }
  /** Um quadro que nunca deixa a tela vazia. */
  _safe(now) {
    if (this.live && this.stage.lost) this._fail("contexto perdido");
    try { this._frame(now); } catch (err) {
      if (!this.live) { console.error(err); return this.root.classList.add("plain"); } // último recurso: botões comuns
      this._fail(err);
      try { this._frame(now); } catch { this.root.classList.add("plain"); }
    }
  }
  /** De tempos em tempos olha se o que foi pintado apareceu mesmo. */
  _check(poses, show) {
    const k = this.count++;
    if (k !== 4 && k !== 12 && k % 75 !== 40 && !this.voids) return;
    const whole = poses.filter((p) => p.w > 24 && p.x > 0 && p.x + p.w < innerWidth && p.ground < innerHeight - 10 && p.y > 0), spots = show ? [show.pose] : whole.slice(-4);
    if (!spots.length) return;
    this.voids = this.stage.blank(spots.map((p) => [p.x + p.w / 2, p.y + p.w * 0.8])) ? this.voids + 1 : 0;
    if (this.voids > 2) throw new Error("nada apareceu na tela");
  }

  _frame(now) {
    this.frames++;
    const t = now / 1000, list = this.crowd.list, show = this.state === "show" ? this._star(now || performance.now()) : null, leave = show?.fly ?? 0;
    // Quase sempre já está em ordem: a inserção custa menos que ordenar tudo de novo.
    for (let i = 1; i < list.length; i++) for (let k = i; k > 0 && list[k - 1].y > list[k].y; k--) [list[k - 1], list[k]] = [list[k], list[k - 1]];
    const eyes = this.star && this.state === "wait" ? this.star : this.look, left = Math.max(0.01, 1 - leave * 3.2), poses = list.map((g) => {
      const p = this.crowd.pose(g, t, eyes);
      // Na volta à mesa a multidão murcha logo: por cima da board só voa o escolhido.
      if (leave) { p.x += (p.w * (1 - left)) / 2; p.y += p.w * 1.04 * (1 - left); p.w *= left; }
      p.dim = show?.dim ?? 1; p.z = g.z;
      if (g === this.star && this.state === "wait") p.lean += Math.sin(t * 30) * 0.4;
      return p;
    });
    if (this.live) {
      const top = -this.crowd.w * 1.5;
      this.stage.clear();
      for (const p of poses) if (p.w > 2 && p.ground < innerHeight + 40) this.stage.shadow(p.x + p.w / 2, p.ground, p.w * (1 - Math.min(0.5, p.z / (p.w * 3))), 0.34);
      for (const p of poses) if (p.w > 2 && p.y > top && p.y < innerHeight) this.stage.sprite(p);
      if (show) this.stage.hero(show.pose, show.glow); else this.stage.paint();
      this._check(poses, show);
    } else this._paint(list, poses, show);
  }

  /** O escolhido: gira até ficar de costas no meio da tela, espera e voa para a mesa. */
  _star(now) {
    const s = this.show, t = now - s.start, a = ease(clamp(t / SPIN)), f = ease(clamp((t - SPIN - HOLD) / FLY)), land = Math.max(0, t - SPIN) / 1000;
    const wide = Math.min(innerWidth * 0.8, innerHeight * 0.6, 460), mid = { x: (innerWidth - wide) / 2, y: innerHeight * 0.5 - wide * 0.55, w: wide };
    if (t >= SPIN * 0.75 && s.stage < 1) { s.stage = 1; sfx("reveal"); voice(s.star.c, "show", 0.17, 0.42); }
    if (t >= SPIN && s.stage < 2) { s.stage = 2; this.crowd.cheer(); cheer(); navigator.vibrate?.(25); }
    if (t >= SPIN + HOLD && s.stage < 3 && !calm.matches) { s.stage = 3; this._shrink(s.target); }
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
      c: s.star.c, mood: s.star.mood, back: true, look: [calm.matches || a < 1 ? 0 : [0, 1.5, 0, -1.5][Math.floor(t / 420) % 4], 0], ...box, turn: a * Math.PI * 3, tall: 1 - wob, wide: 1 / Math.sqrt(1 - wob), lean: calm.matches ? 0 : Math.sin(land * 11) * Math.exp(-land * 2.4) * 0.9,
      phase: now / 400, blink: calm.matches || (t / 1000 + 0.4) % 1.7 > 0.11 ? 1 : 0.1, goo: [0.02 + 0.09 * Math.exp(-land * 2.2) * (a < 1 ? a : 1), now / 90, 0, calm.matches ? 0 : 0.006], number: clamp(a * 3),
    } };
  }

  // A tela inteira encolhe até virar o centro da mesa.
  _shrink(target) {
    const r = target.area(), bg = this.root.querySelector(".bg");
    this.root.classList.add("leaving");
    document.body.classList.remove("under");
    if (r) bg.animate([{ transform: "none", borderRadius: "0", opacity: 1 }, { transform: `translate(${r.left}px, ${r.top}px) scale(${r.width / innerWidth}, ${r.height / innerHeight})`, borderRadius: "60px", opacity: 0.15 }], { duration: 700, easing: "cubic-bezier(.6,0,.3,1)", fill: "forwards" }).finished.then((anim) => setTimeout(() => anim.cancel(), 60), () => {});
  }

  // ---------- sem WebGL: a mesma física move desenhos ----------
  _doll(html) { const el = document.createElement("div"); el.innerHTML = html; this.sheet.append(el); return el; }
  _pin(el, p, z) {
    const flat = Math.max(0.05, Math.abs(Math.cos(p.turn)) ** 0.5), s = p.w / 100;
    el.style.zIndex = z;
    el.style.transform = `translate(${p.x + 50 * s}px,${p.y + 104 * s}px) scale(${s}) skewX(${-p.lean * 5}deg) scale(${p.wide * flat},${p.tall}) translate(-50px,-104px)`;
  }
  _paint(list, poses, show) {
    const used = new Set(list);
    this.dolls ??= new Map();
    list.forEach((g, i) => {
      if (!this.dolls.has(g)) this.dolls.set(g, this._doll(jelly(g.c, 0, { cls: "still", label: "" })));
      this._pin(this.dolls.get(g), poses[i], i);
    });
    for (const [g, el] of this.dolls) if (!used.has(g)) { el.remove(); this.dolls.delete(g); }
    if (!show) return;
    const back = Math.cos(show.pose.turn) < 0, s = this.show;
    if (s.back !== back) { s.el?.remove(); s.back = back; s.el = this._doll(jelly(s.star.c, back ? s.n : 0, { cls: "still", label: "" })); }
    this._pin(s.el, show.pose, 999);
  }
}
