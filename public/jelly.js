// Os gelecos na mesa: corpo pré-renderizado em 3D (img/) e rosto, número e acessórios em SVG animado.
import { ITEMS, SLOTS } from "./gear.js";
import { T } from "./i18n.js";

export const colorOf = (n) => (n - 1) % 5;
export const dotsOf = (n) => (Math.floor((n - 1) / 5) % 3) + 1;

const eye = (x, y, r, pupil = 0.55, ry = r) =>
  `<g class="eye"><ellipse cx="${x}" cy="${y}" rx="${r}" ry="${ry}" fill="#fff"/><g class="pupil"><circle cx="${x}" cy="${y + r * 0.05}" r="${r * pupil}" fill="#2a1c4a"/><circle cx="${x + r * 0.2}" cy="${y - r * 0.22}" r="${r * 0.18}" fill="#fff"/></g></g>`;

// Cada cor tem olhos próprios, iguais aos do modelo 3D (gel3d.js).
const EYES = [
  eye(50, 53, 16, 0.5),
  `<path class="lash" d="M29 43.5l-2.6-3.6M25.6 47l-3.8-2.6M24 51.6l-4.2-1.4M71 43.5l2.6-3.6M74.4 47l3.8-2.6M76 51.6l4.2-1.4"/>${eye(35.5, 55, 10.5, 0.62, 12.5)}${eye(64.5, 55, 10.5, 0.62, 12.5)}`,
  eye(36.5, 53, 13.5, 0.42) + eye(66, 57, 8, 0.6),
  `${eye(35.5, 57, 10)}${eye(64.5, 57, 10)}<path class="brow" d="M24 42L46 51M76 42L54 51"/>`,
  eye(30, 56, 7.6, 0.58) + eye(50, 51, 9.4, 0.58) + eye(70, 56, 7.6, 0.58),
];
const MOUTHS = [
  `<path class="mouth" d="M40 73Q50 83 60 73"/>`,
  `<ellipse class="mouth fill" cx="50" cy="77" rx="5" ry="3.6"/>`,
  `<ellipse class="mouth fill" cx="53" cy="78" rx="3.2" ry="4"/>`,
  `<path class="mouth" d="M40 81Q50 73 60 81"/><path d="M53.5 78h4l-2 5z" fill="#fff"/>`,
  `<ellipse class="mouth fill" cx="50" cy="76" rx="10.5" ry="6"/><ellipse cx="50" cy="80" rx="6.5" ry="2.8" fill="#ff6b80"/>`,
];

const dots = (n, y = 93, r = 5.8, gap = 17) => {
  const count = dotsOf(n);
  return Array.from({ length: count }, (_, i) => `<circle class="dot" cx="${50 + (i - (count - 1) / 2) * gap}" cy="${y}" r="${r}"/>`).join("");
};
const SMALL = 'transform="translate(50 36) scale(.56) translate(-50 -54)"'; // rosto espiando por cima do número
const wear = (gear, c, back) => (gear?.length ? SLOTS.map((slot) => {
  const item = ITEMS.find((k) => k.c === c && k.slot === slot && gear.includes(k.id));
  if (!item) return "";
  return back && slot === "rosto" ? `<g ${SMALL}>${item.art(true)}</g>` : item.art(back);
}).join("") : "");

/**
 * gear = acessórios da pessoa; cada cor veste só os seus. c = cor; n = número nas costas (sem n, está de frente).
 * O desenho em si é parado: quem se mexe são as caixas em volta (.hop e .bod), que a placa de vídeo move sem redesenhar nada.
 * mini = figurinha das dicas: olhinhos e número grande; os pontinhos ficam por conta de quem a usa.
 */
export function jelly(c, n, { cls = "", label, gear, mini = false } = {}) {
  const seed = ((n ?? c * 13 + 7) * 37) % 60;
  const name = label ?? (n ? T.jellyBack(T.colors[c], n, T.dots(dotsOf(n))) : T.jellyFront(T.colors[c]));
  const inside = mini
    ? `<g transform="translate(50 32) scale(.62) translate(-50 -54)">${EYES[c]}</g><text class="num big" x="50" y="${mini === "dots" ? 84 : 94}">${n}</text>${mini === "dots" ? dots(n, 95, 8.5, 22) : ""}`
    : n
      ? `<g ${SMALL}>${EYES[c]}</g><text class="num" x="50" y="82">${n}</text>${dots(n)}`
      : `${EYES[c]}<ellipse class="cheek" cx="25" cy="72" rx="5.4" ry="3.6"/><ellipse class="cheek" cx="75" cy="72" rx="5.4" ry="3.6"/>${MOUTHS[c]}`;
  return `<span class="jelly ${cls}" style="--d:-${(seed / 10).toFixed(1)}s"><span class="hop"><span class="bod"><svg viewBox="0 0 100 114" ${name ? `role="img" aria-label="${name}"` : 'aria-hidden="true"'}><image href="img/geleco${c}.webp" width="100" height="114"/>${inside}${wear(gear, c, Boolean(n))}</svg></span></span></span>`;
}

/** Só o rosto, sem as caixas animadas, para compor outros desenhos SVG (100 x 114). */
export const face = (c) => `<image href="img/geleco${c}.webp" width="100" height="114"/>${EYES[c]}${MOUTHS[c]}`;
const small = (n, y, extra = "") => `<image href="img/geleco${colorOf(n)}.webp" width="100" height="114"/><g transform="translate(50 32) scale(.62) translate(-50 -54)">${EYES[colorOf(n)]}</g><text class="num big" x="50" y="${y}">${n}</text>${extra}`;
/** Dica de lugar em 46 x 53: olhinhos, número e pontinhos. */
export const guest = (n) => `<g transform="scale(.46)">${small(n, 84, dots(n, 95, 8.5, 22))}</g>`;
/** Dica de pontinhos em 52 x 66: a carinha de quem ajudou e, na tarja, = ou ≠ com os pontinhos dele. */
export const verdict = ({ n, same }) => {
  const d = dotsOf(n), start = 34 - (d - 1) * 5;
  return `<g transform="translate(3 -1) scale(.46)">${small(n, 94)}</g>
    <rect x="1" y="48" width="50" height="17" rx="6" fill="${same ? "#17783a" : "#c01f2f"}"/><path d="${same ? "M6 54h10M6 59.500h10" : "M6 54h10M6 59.500h10M14 50.500L8 63"}" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>${Array.from({ length: d }, (_, i) => `<circle cx="${start + i * 10}" cy="56.5" r="3.8" fill="#fff"/>`).join("")}`;
};
/** A mesma dica deitada, em 62 x 25, para quando há muitas: só número, = ou ≠ e pontinhos. */
export const brief = ({ n, same }) => {
  const d = dotsOf(n), ink = same ? "#17783a" : "#c01f2f";
  return `<rect x="1.5" y="1.5" width="59" height="22" rx="6" fill="${ink}"/><rect class="tint c${colorOf(n)}" x="1.5" y="1.5" width="31" height="22" rx="6" stroke="${ink}" stroke-width="1.6"/><text class="mini" x="17" y="19.5">${n}</text>
    <path d="${same ? "M38 7h9M38 11h9" : "M38 7h9M38 11h9M45.5 3.500l-6 11"}" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>${Array.from({ length: d }, (_, i) => `<circle cx="${46.5 + (i - (d - 1) / 2) * 8}" cy="18.5" r="2.9" fill="#fff"/>`).join("")}`;
};

/** Pontinhos grandes, para ler de relance. */
export const pips = (n) => `<i class="pips" aria-hidden="true">${"<u></u>".repeat(dotsOf(n))}</i>`;

/** Ficha pequena usada nos textos. */
export const chip = (n, extra = "", cls = "") =>
  `<span class="chip c${colorOf(n)} ${cls}"><b>${n}</b>${pips(n)}${extra}</span>`;
