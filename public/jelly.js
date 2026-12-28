// Os gelecos na mesa: corpo pré-renderizado em 3D (img/) e rosto, número e acessórios em SVG animado.
import { ITEMS, SLOTS } from "./gear.js";
import { T } from "./i18n.js";

export const colorOf = (n) => (n - 1) % 5;
export const dotsOf = (n) => (Math.floor((n - 1) / 5) % 3) + 1;

// Olhos de desenho animado. Cada cor tem sempre os mesmos olhos (quantos, onde, de que tamanho): é a identidade dela,
// igual à do modelo 3D (gel3d.js). O humor muda o resto, e cada geleco tem o seu.
const INK = "#2a1c4a";
export const MOODS = ["normal", "feliz", "sono", "susto", "pisca", "lado", "brilho"];
const LID = ["#25934c", "#ea5a9e", "#1f86cf", "#c92334", "#e0780a"];
function eye(x, y, r, c, mood, { pupil = 0.55, ry = r, first = false } = {}) {
  if (mood === "feliz" || (mood === "pisca" && first)) return `<path class="shy" d="M${x - r * 0.85} ${y + r * 0.35}Q${x} ${y - r * 1.05} ${x + r * 0.85} ${y + r * 0.35}"/>`;
  const p = r * (mood === "susto" ? 0.34 : mood === "brilho" ? Math.max(0.68, pupil) : pupil), dx = mood === "lado" ? r * 0.3 : 0, dy = mood === "sono" ? r * 0.22 : r * 0.05;
  return `<g class="eye"><ellipse cx="${x}" cy="${y}" rx="${r}" ry="${ry}" fill="#fff" stroke="${INK}" stroke-width="2.6"/><g class="pupil"><circle cx="${x + dx}" cy="${y + dy}" r="${p.toFixed(1)}" fill="${INK}"/><circle cx="${(x + dx + p * 0.36).toFixed(1)}" cy="${(y + dy - p * 0.4).toFixed(1)}" r="${(p * 0.34).toFixed(1)}" fill="#fff"/>${mood === "brilho" ? `<circle cx="${(x + dx - p * 0.4).toFixed(1)}" cy="${(y + dy + p * 0.42).toFixed(1)}" r="${(p * 0.2).toFixed(1)}" fill="#fff"/>` : ""}</g>${mood === "sono"
    ? `<path d="M${x - r} ${y}A${r} ${ry} 0 0 1 ${x + r} ${y}Z" fill="${LID[c]}" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>` : ""}</g>`;
}
const LASH = '<path class="lash" d="M27.5 43l-2.8-3.8M23.6 46.6l-4-2.8M22 51.4l-4.4-1.6M72.5 43l2.8-3.8M76.4 46.6l4-2.8M78 51.4l4.4-1.6"/>';
const EYES = [
  (m) => eye(50, 53, 17, 0, m, { pupil: 0.54 }),
  (m) => LASH + eye(35, 55, 11.5, 1, m, { pupil: 0.64, ry: 13.5, first: true }) + eye(65, 55, 11.5, 1, m, { pupil: 0.64, ry: 13.5 }),
  (m) => eye(36, 53, 13.8, 2, m, { pupil: 0.46 }) + eye(66, 56, 9, 2, m, { pupil: 0.6, first: true }),
  (m) => `${eye(35, 57, 10.8, 3, m, { first: true })}${eye(65, 57, 10.8, 3, m)}<path class="brow" d="${{ susto: "M24 41Q34 36 43 41M76 41Q66 36 57 41", sono: "M23 45L44 47M77 45L56 47", brilho: "M24 42Q34 37 43 42M76 42Q66 37 57 42" }[m] ?? "M23 41L46 50.5M77 41L54 50.5"}"/>`,
  (m) => eye(29, 56, 8.6, 4, m, { pupil: 0.58, first: true }) + eye(50, 50, 10.4, 4, m, { pupil: 0.58 }) + eye(71, 56, 8.6, 4, m, { pupil: 0.58 }),
];
const grin = (x = 50, y = 73, w = 11, h = 11) => `<path class="mouth fill" d="M${x - w} ${y}Q${x} ${y + 3} ${x + w} ${y}Q${x + w - 1} ${y + h} ${x} ${y + h}T${x - w} ${y}Z"/><ellipse cx="${x}" cy="${y + h - 2.4}" rx="${w * 0.55}" ry="2.8" fill="#ff6b80"/>`;
const smile = (x = 50, y = 74, w = 9) => `<path class="mouth" d="M${x - w} ${y}Q${x} ${y + 9} ${x + w} ${y}"/>`, oh = (x, y, rx, ry) => `<ellipse class="mouth fill" cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/>`;
const FANGS = '<path d="M43 74.5h4.5l-2.2 5.5zM52.5 74.5h4.5l-2.3 5.5z" fill="#fff"/>';
// O que cada cor faz com a boca quando está normal; os outros humores valem para todas.
const OWN = [() => smile(50, 74, 10), () => oh(50, 77, 5, 3.8), () => oh(53, 78, 3.6, 4.4), () => '<path class="mouth" d="M40 81Q50 73 60 81"/><path d="M53.5 78h4l-2 5z" fill="#fff"/>', () => grin(50, 73, 11, 10)];
const mouth = (c, m) => ({ feliz: grin(50, 73), brilho: grin(50, 74, 8.5, 9), susto: oh(50, 79, 4.6, 5.8), sono: `<path class="mouth" d="M43 78Q46.5 75 50 78T57 78"/>`, pisca: `${smile(50, 74, 10)}<path d="M52 79q1 7 5.5 4.5t.5-6.5z" fill="#ff6b80" stroke="${INK}" stroke-width="2"/>`, lado: smile(54, 76, 7) }[m] ?? OWN[c]()) + (c === 3 && ["feliz", "brilho"].includes(m) ? FANGS : "");
/** Humor de cada geleco: sai do número (ou da cor), então é igual em todos os aparelhos e não muda sozinho. */
const moodOf = (c, n) => MOODS[n ? (Math.floor((n - 1) / 5) * 3 + c * 2 + 1) % MOODS.length : 0];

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
 * mood = humor, se quiser escolher; sem isso, cada número tem o seu.
 * mini = figurinha das dicas: olhinhos e número grande; os pontinhos ficam por conta de quem a usa.
 */
export function jelly(c, n, { cls = "", label, gear, mini = false, mood = moodOf(c, n) } = {}) {
  const seed = ((n ?? c * 13 + 7) * 37) % 60;
  const name = label ?? (n ? T.jellyBack(T.colors[c], n, T.dots(dotsOf(n))) : T.jellyFront(T.colors[c]));
  const inside = mini
    ? `<g transform="translate(50 32) scale(.62) translate(-50 -54)">${EYES[c](mood)}</g><text class="num big" x="50" y="${mini === "dots" ? 84 : 94}">${n}</text>${mini === "dots" ? dots(n, 95, 8.5, 22) : ""}`
    : n
      ? `<g ${SMALL}>${EYES[c](mood)}</g><text class="num" x="50" y="82">${n}</text>${dots(n)}`
      : `${EYES[c](mood)}<ellipse class="cheek" cx="24" cy="72" rx="6" ry="4"/><ellipse class="cheek" cx="76" cy="72" rx="6" ry="4"/>${mouth(c, mood)}`;
  return `<span class="jelly ${cls}" style="--d:-${(seed / 10).toFixed(1)}s"><span class="hop"><span class="bod"><svg viewBox="0 0 100 114" ${name ? `role="img" aria-label="${name}"` : 'aria-hidden="true"'}><image href="img/geleco${c}.webp" width="100" height="114"/>${inside}${wear(gear, c, Boolean(n))}</svg></span></span></span>`;
}

/** Só o rosto, sem as caixas animadas, para compor outros desenhos SVG (100 x 114). */
export const face = (c) => `<image href="img/geleco${c}.webp" width="100" height="114"/>${EYES[c]("normal")}${mouth(c, "normal")}`;
const small = (n, y, extra = "") => `<image href="img/geleco${colorOf(n)}.webp" width="100" height="114"/><g transform="translate(50 32) scale(.62) translate(-50 -54)">${EYES[colorOf(n)](moodOf(colorOf(n), n))}</g><text class="num big" x="50" y="${y}">${n}</text>${extra}`;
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

/** Número dentro de uma frase: só texto na cor dele, para nunca parecer mais uma peça na mesa. */
export const word = (n) => `<b class="word c${colorOf(n)}">${n}</b>`;
