// Tela de carregamento: já vem no index.html, antes de qualquer script, e só sai quando o servidor responde.
// O servidor grátis dorme quando ninguém joga; aqui se tenta de novo, sozinho, até ele acordar.
import { T } from "./i18n.js";
import { sfx } from "./sound.js";

const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

export class Wake {
  /** `ready` é chamado sempre que o servidor responde; `settled` diz se o que está atrás já pode aparecer. */
  constructor(root, app, ready, settled) {
    Object.assign(this, { root, app, ready, settled, job: null, line: Math.floor(Math.random() * 9) });
    for (const ev of ["online", "offline"]) addEventListener(ev, () => { if (this.job && !root.hidden) this._tip(); });
  }
  /** Confere se o servidor está de pé; se demorar mais que `patience`, a tela aparece. Várias chamadas viram uma só. */
  check(patience = 2300) { return (this.job ??= this._watch(patience).finally(() => { this.job = null; })); }

  async _watch(patience) {
    const since = Date.now();
    if (!this.root.hidden) this._show();
    const timer = setTimeout(() => this._show(), navigator.onLine === false ? 300 : patience);
    while (!(await this._ask())) {
      await wait(1500);
      while (document.hidden) await wait(1000); // no bolso, não fica cutucando o servidor
    }
    clearTimeout(timer);
    this.ready();
    if (this.root.hidden) return;
    for (let k = 0; k < 60 && !this.settled(); k++) await wait(100); // volta direto para a sala, sem piscar a tela inicial
    if (Date.now() - since > 4000) sfx("wake");
    clearInterval(this.timer);
    this.timer = 0;
    this.root.className = "bye";
    this.app.inert = Boolean(document.querySelector("#start:not([hidden]):not(.bye)")); // a abertura ainda cobre o jogo?
    document.body.classList.remove("napping");
    await wait(280);
    this.root.hidden = true;
    this.root.className = "";
  }
  async _ask() {
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 20_000);
    try {
      const res = await fetch("/api/saude", { cache: "no-store", signal: stop.signal });
      return res.ok && (await res.json()).ok === true; // a hospedagem pode responder com uma página dela
    } catch { return false; } finally { clearTimeout(timer); }
  }
  _show() {
    if (this.timer) return;
    this.root.hidden = false;
    this.app.inert = true;
    document.body.classList.add("napping");
    // Num carregamento rápido não há tempo de ler nada: a frase só vem depois.
    this.timer = setInterval(() => { this.line++; this._tip(); }, 4500);
    setTimeout(() => this.timer && this._tip(), 1200);
  }
  _tip() { this.root.querySelector(".tip").innerHTML = `<span>${navigator.onLine === false ? T.offTip : T.loadTips[this.line % T.loadTips.length]}</span>`; }
}
