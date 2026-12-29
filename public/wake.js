// O servidor grátis dorme quando ninguém joga. Aqui se descobre isso, mostra a tela "ligando" e se tenta de novo, sozinho, até ele responder.
import { T } from "./i18n.js";
import { jelly } from "./jelly.js";
import { sfx, voice } from "./sound.js";

const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const USUAL = 50; // segundos que ele costuma levar para acordar

export class Wake {
  /** `ready` é chamado sempre que o servidor responde. */
  constructor(root, app, ready) {
    Object.assign(this, { root, app, ready, job: null });
    for (const ev of ["online", "offline"]) addEventListener(ev, () => { if (this.job && !root.hidden) this._words(); });
  }
  /** Confere se o servidor está de pé; se demorar mais que `patience`, a tela aparece. Várias chamadas viram uma só. */
  check(patience = 2300) { return (this.job ??= this._watch(patience).finally(() => { this.job = null; })); }

  async _watch(patience) {
    this.since = Date.now();
    const timer = setTimeout(() => this._show(), navigator.onLine === false ? 300 : patience);
    while (!(await this._ask())) {
      await wait(1500);
      while (document.hidden) await wait(1000); // no bolso, não fica cutucando o servidor
    }
    clearTimeout(timer);
    this.ready();
    if (!this.root.hidden) await this._hide();
  }
  async _ask() {
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 20_000);
    try {
      const res = await fetch("/api/saude", { cache: "no-store", signal: stop.signal });
      return res.ok && (await res.json()).ok === true; // a hospedagem pode responder com uma página dela
    } catch { return false; } finally { clearTimeout(timer); }
  }

  _show() {
    this.root.innerHTML = `<div class="nap"><div class="crew5" aria-hidden="true">${[3, 1, 0, 2, 4].map((c, i) => `<span style="--i:${i}">${jelly(c, 0, { label: "", mood: ["curioso", "feliz", "susto", "sapeca", "brilho"][i] })}</span>`).join("")}</div>
      <h2></h2><p class="say" aria-live="polite"></p><div class="tube" role="progressbar" aria-valuemin="0" aria-valuemax="100"><i></i></div><small></small></div>`;
    this.root.hidden = false;
    this.root.className = "";
    this.app.inert = true;
    document.body.classList.add("napping");
    this.line = 0;
    this._words();
    this.timers = [setInterval(() => { this.line++; this._words(); if (this.line % 2) voice(this.line % 5, "poke", 0.05); }, 3600), setInterval(() => this._bar(), 400)];
    this._bar();
  }
  _words() {
    const off = navigator.onLine === false, slow = Date.now() - this.since > 95_000, $ = (s) => this.root.querySelector(s);
    $("h2").textContent = off ? T.offTitle : T.wakeTitle;
    $(".say").innerHTML = `<span>${off ? T.offTip : slow ? T.wakeSlow : T.wakeSay[this.line % T.wakeSay.length]}</span>`;
    $("small").textContent = off ? "" : T.wakeTip;
    $(".tube").hidden = off;
  }
  /** Enche rápido no começo e nunca promete 100% antes da hora. */
  _bar(full) {
    const p = full ? 1 : 0.05 + 0.9 * (1 - Math.exp((-1.6 * (Date.now() - this.since)) / 1000 / USUAL)), tube = this.root.querySelector(".tube");
    tube.firstElementChild.style.transform = `scaleX(${p.toFixed(3)})`;
    tube.setAttribute("aria-valuenow", Math.round(p * 100));
  }
  async _hide() {
    this.timers.forEach(clearInterval);
    this._bar(true);
    this.root.querySelector("h2").textContent = T.awake;
    this.root.querySelector(".say").innerHTML = "&nbsp;";
    sfx("wake");
    await wait(800);
    this.root.className = "bye";
    await wait(280);
    this.root.hidden = true;
    this.root.innerHTML = "";
    this.app.inert = false;
    document.body.classList.remove("napping");
  }
}
