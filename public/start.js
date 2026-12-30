// Tela de abertura: o cenário e o logo já vêm no index.html; aqui entram os gelecos, e o primeiro toque abre o jogo.
import { T } from "./i18n.js";
import { jelly } from "./jelly.js";

// cor, humor, largura e lugar dos pés (x, y) no desenho de 393 x 470; de trás para a frente.
const GANG = [[4, "feliz", 104, 62, 212], [3, "sapeca", 104, 333, 212], [2, "curioso", 122, 118, 256], [1, "feliz", 122, 280, 256], [0, "feliz", 168, 197, 322]];
const pc = (n, all) => `${((n / all) * 100).toFixed(2)}%`;

export class Start {
  constructor(root) {
    this.root = root;
    root.querySelector(".gang").innerHTML = GANG.map(([c, mood, w, x, y], i) => `<div class="g" style="left:${pc(x - w / 2, 393)};top:${pc(y - w * 1.06, 470)};width:${pc(w, 393)};--i:${i}">${jelly(c, 0, { mood, label: "" }).replace('img/geleco0.webp" width="100" height="114"', 'img/abertura.webp" y="-14" width="100" height="128"')}</div>`).join("");
  }
  get isOpen() { return !this.root.hidden; }
  /** Textos no idioma atual. */
  paint(bar) {
    this.root.querySelector(".tapall").setAttribute("aria-label", T.tapStart);
    this.root.querySelector(".tapme").textContent = T.tapStart;
    this.root.querySelector(".top").innerHTML = bar;
    this.root.querySelector(".legal").innerHTML = `<a href="privacidade.html#${document.documentElement.lang.slice(0, 2)}" target="_blank" rel="noopener">${T.privacyShort}</a>`;
  }
  close(now = false) {
    if (now) return this._gone();
    this.root.classList.add("bye");
    setTimeout(() => this._gone(), 300);
  }
  _gone() { this.root.hidden = true; this.root.textContent = ""; } // nada fica animando atrás do jogo
}
