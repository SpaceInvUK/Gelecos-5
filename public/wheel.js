// Roleta em tela cheia. O servidor diz quem sai e quando acaba; cada aparelho gira até o mesmo ponto, na mesma hora.
import { T } from "./i18n.js";
import { face, jelly } from "./jelly.js";
import { cheer, sfx, tick, voice } from "./sound.js";

const calm = matchMedia("(prefers-reduced-motion: reduce)");
const FILL = ["#ffe169", "#ffa8d2", "#79cdf8", "#7be08f"];
const LEAD = 500, AFTER = 2100; // entrada da roleta, e festa depois que ela para
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const at = (deg, r) => { const a = ((deg - 90) * Math.PI) / 180; return `${(200 + Math.cos(a) * r).toFixed(1)} ${(200 + Math.sin(a) * r).toFixed(1)}`; };

export class Wheel {
  constructor(root, app) { Object.assign(this, { root, app, key: "" }); }

  /** `list`: pessoas na mesa; `left`: quanto falta para o servidor seguir. */
  show(key, { list, spin, left, title, result }) {
    if (this.key === key) return;
    this.key = key;
    cancelAnimationFrame(this.raf);
    // Cada pessoa aparece várias vezes, e a cor é da pessoa: dá para torcer.
    const n = list.length, laps = { 2: 4, 3: 3 }[n] ?? 2, total = n * laps, step = 360 / total, who = list.findIndex((p) => p.id === spin.to), winner = list[who];
    const lap = Math.floor(spin.r * laps), stop = (lap * n + who + 0.15 + 0.7 * ((spin.r * laps) % 1)) * step;
    const slices = Array.from({ length: total }, (_, i) => {
      const p = list[i % n], a = i * step, name = [...p.name], size = Math.min(23, 150 / Math.max(5, name.length));
      return `<g class="${i % n === who ? "win" : "lose"}"><path d="M200 200L${at(a, 192)}A192 192 0 0 1 ${at(a + step, 192)}Z" fill="${FILL[i % n]}" stroke="#2a1c4a" stroke-width="3"/>
        <g transform="rotate(${a + step / 2} 200 200)"><text x="200" y="36" font-size="${size.toFixed(1)}">${esc(p.name)}</text><g transform="translate(168 48) scale(.64)">${face(p.look.avatar)}</g></g></g>`;
    }).join("");
    this.root.innerHTML = `<div class="bg"></div><h2>${title}</h2>
      <div class="round"><div class="disc"><svg viewBox="0 0 400 400" aria-hidden="true">${slices}<circle cx="200" cy="200" r="30" fill="#fff" stroke="#2a1c4a" stroke-width="5"/></svg></div>
        <svg class="pin" viewBox="0 0 40 52" aria-hidden="true"><path d="M20 50L4 20a18 18 0 1 1 32 0z" fill="#e2323f" stroke="#2a1c4a" stroke-width="4" stroke-linejoin="round"/><circle cx="20" cy="16" r="6" fill="#fff"/></svg></div>
      <div class="hail" role="status"></div>`;
    this.root.className = "in";
    this.root.hidden = false;
    this.app.inert = true;
    document.body.classList.add("locked");
    const disc = this.root.querySelector(".disc"), pin = this.root.querySelector(".pin"), end = 360 * 6 - stop;
    const reveal = () => {
      if (this.key !== key) return;
      disc.style.transform = `rotate(${end}deg)`;
      this.root.classList.add("done");
      this.root.querySelector(".hail").innerHTML = `${jelly(winner.look.avatar, 0, { gear: winner.look.gear, cls: "party", label: "" })}<p>${result}</p>`;
      if (left > 600) { sfx("reveal"); cheer(); voice(winner.look.avatar, "show", 0.14, 0.45); }
    };
    // Quem chegou atrasado entra no meio do giro, junto com os outros.
    const stopAt = performance.now() + left - AFTER, length = Math.max(1, spin.ms - AFTER - LEAD), from = stopAt - length;
    if (calm.matches || stopAt <= performance.now()) return reveal();
    let last = -1, kick = 0;
    const turn = (now) => {
      if (this.key !== key) return;
      const t = Math.min(1, Math.max(0, (now - from) / length)), deg = end * (1 - (1 - t) ** 3.4), slice = Math.floor(deg / step);
      disc.style.transform = `rotate(${deg}deg)`;
      if (slice !== last) { last = slice; kick = 1; tick(t); }
      kick *= 0.86;
      pin.style.transform = `rotate(${-24 * kick}deg)`;
      if (t < 1) this.raf = requestAnimationFrame(turn);
    };
    this.raf = requestAnimationFrame(turn);
    // Fora do quadro a quadro: com a aba escondida o resultado também aparece.
    this.timer = setTimeout(reveal, stopAt - performance.now());
  }

  hide() {
    if (!this.key) return;
    this.key = "";
    cancelAnimationFrame(this.raf);
    clearTimeout(this.timer);
    this.root.hidden = true;
    this.root.innerHTML = "";
    this.app.inert = false;
    document.body.classList.remove("locked");
  }
}
