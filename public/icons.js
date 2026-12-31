// Ícones desenhados do jogo: contorno roxo, cores dos gelecos e um brilho. Nenhum emoji em lugar nenhum.
const INK = "#2a1c4a", o = (fill, w = 3) => `fill="${fill}" stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const line = (d, w = 3, c = INK) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const eyes = (x, y, gap = 8, r = 3.4) => [x - gap / 2, x + gap / 2].map((cx) => `<circle cx="${cx}" cy="${y}" r="${r}" fill="#fff" stroke="${INK}" stroke-width="1.6"/><circle cx="${cx}" cy="${y + 0.4}" r="${r * 0.5}" fill="${INK}"/>`).join("");
const shine = (d) => line(d, 2.4, "#ffffffc0");
const medal = (fill, light, n) => `<path d="M11 3h8l3 13h-7zM29 3h-8l-3 13h7z" ${o("#ff7dbd", 2.6)}/><circle cx="20" cy="25" r="12" ${o(fill)}/><circle cx="20" cy="25" r="7.6" fill="${light}"/>${line(n === 2 ? "M17 23q0-3 3-3t3 2.600q0 1.800-6 7.400h6.500" : "M17 20.500h6l-3.500 3.500q4 0 4 3t-3.500 3q-2.500 0-3.300-1.600", 2.6)}`;

const ART = {
  bot: `${line("M20 9V4")}<circle cx="20" cy="4.500" r="2.600" ${o("#ff7dbd", 2.2)}/><path d="M3.500 20v8M36.500 20v8" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><rect x="7" y="10" width="26" height="25" rx="9" ${o("#6fd0ff")}/>${eyes(20, 21, 11, 4.2)}${line("M15 29.500h10", 2.6)}`,
  globe: `<circle cx="20" cy="20" r="16" ${o("#4cc7ff")}/><path d="M8 12q6-6 11-6 2 5-3 7t-3 7q-5 2-8.500 0 0-5 3.500-8zM24 18q6-2 11.500 1 0 8-7 12.500-4-2-3-6.500t-1.500-7z" fill="#7be08f" stroke="${INK}" stroke-width="2"/>`,
  lock: `<path d="M12 19v-6a8 8 0 0 1 16 0v6" fill="none" stroke="${INK}" stroke-width="7"/><path d="M12 19v-6a8 8 0 0 1 16 0v6" fill="none" stroke="#d9d1f2" stroke-width="2.200"/><rect x="6" y="17" width="28" height="20" rx="6" ${o("#ffd23c")}/><circle cx="20" cy="25" r="3" fill="${INK}"/>${line("M20 26v5")}`,
  clock: `<path d="M9 33l-3 4M31 33l3 4" stroke="${INK}" stroke-width="3.400" stroke-linecap="round"/><circle cx="20" cy="21" r="15" ${o("#ff7dbd")}/><circle cx="20" cy="21" r="10" fill="#fff"/>${line("M20 15v6l4 3")}`,
  flag: `${line("M9 4v33", 4)}<path d="M10 6q7-4 12 0t12 0l-3 8 3 8q-6 4-12 0t-12 0z" ${o("#ff6b80")}/>${shine("M14 10.500q3-1.500 5.500-.5")}`,
  close: line("M10 10l20 20M30 10L10 30", 6, "currentColor"),
  check: `${line("M7 21l9 9L33 10", 10)}${line("M7 21l9 9L33 10", 4.6, "#6fdc84")}`,
  miss: `${line("M10 10l20 20M30 10L10 30", 10)}${line("M10 10l20 20M30 10L10 30", 4.6, "#ff6b80")}`,
  party: `<path d="M4 36l9-22 13 13z" ${o("#ffd23c")}/>${line("M9 25l6 7", 2.6, "#ff7dbd")}${line("M22 13q1-6 6-8M27 19q5-4 10-2", 3)}<circle cx="18" cy="6" r="2.600" ${o("#2fc3f5", 1.8)}/><circle cx="34" cy="10" r="2.600" ${o("#7be08f", 1.8)}/><circle cx="33" cy="27" r="2.600" ${o("#ff7dbd", 1.8)}/>`,
  bulb: `<path d="M20 3a13 13 0 0 1 8 23l-1 4H13l-1-4a13 13 0 0 1 8-23z" ${o("#ffd23c")}/><path d="M14 31h12v3q-6 5-12 0z" ${o("#b9a8ea", 2.6)}/>${eyes(20, 17, 9)}${shine("M12 12q1-3 4-4.500")}`,
  book: `<path d="M20 10Q12 4 3 7v24q9-3 17 3 8-6 17-3V7q-9-3-17 3z" ${o("#fff")}/><path d="M20 10v24" stroke="${INK}" stroke-width="3"/>${line("M8 14q4-1 7 1M8 21q4-1 7 1", 2.4, "#6b3df0")}${line("M32 14q-4-1-7 1M32 21q-4-1-7 1", 2.4, "#ff7dbd")}`,
  film: `<rect x="4" y="15" width="32" height="20" rx="5" ${o("#8a63ff")}/><path d="M4 15L33 5l2 6-26 9" ${o("#fff")}/>${line("M12 12l3 4M20 9l3 5", 3)}<path d="M17 21l8 4.500-8 4.500z" fill="#ffd23c"/>`,
  bin: `<path d="M8 13h24l-2.500 22q-9.500 3-19 0z" ${o("#ff9bb0")}/><path d="M5 13q15-5 30 0M15 9q0-5 5-5t5 5" ${o("none", 3.4)}/>${line("M16 19l1 11M24 19l-1 11", 2.6)}`,
  play: `<path d="M9 7q0-4 4-2l19 12q4 3 0 6L13 35q-4 2-4-2z" ${o("#ffd23c")}/>`,
  brain: `<path d="M20 8q-5-5-9 0-6 1-5 7-4 5 1 9 0 7 7 7 3 4 6 1 3 3 6-1 7 0 7-7 5-4 1-9 1-6-5-7-4-5-9 0z" ${o("#ff9fce")}/>${line("M20 8v8M12 14q4-1 4 3M28 14q-4-1-4 3", 2.2)}${eyes(20, 23, 9)}`,
  pen: `<path d="M27 4l9 9-20 20-11 3 3-11z" ${o("#ffd23c")}/><path d="M27 4l9 9-4 4-9-9z" ${o("#ff7dbd", 2.6)}/><path d="M5 36l1.500-5.500 4 4z" fill="${INK}"/>${line("M24 35h11", 3.4)}`,
  compass: `<circle cx="20" cy="20" r="16" ${o("#fff")}/><circle cx="20" cy="20" r="11.500" fill="#bfeaff"/><path d="M28 12l-5 11-6-6z" ${o("#ff6b80", 2.2)}/><path d="M12 28l5-11 6 6z" ${o("#6b3df0", 2.2)}/>`,
  lens: `${line("M26 26l9 9", 7.5)}${line("M27 27l7.500 7.500", 3, "#ff9b3d")}<circle cx="17" cy="17" r="13" ${o("#c8f0ff", 3.4)}/>${eyes(17, 17, 9)}`,
  target: `<circle cx="19" cy="21" r="15" ${o("#ff6b80")}/><circle cx="19" cy="21" r="9.500" fill="#fff"/><circle cx="19" cy="21" r="4.500" fill="#ff6b80"/>${line("M26 14L36 4", 5)}${line("M26 14L35 5", 2, "#ffd23c")}`,
  bolt: `<path d="M23 3L7 23h10l-3 14 18-21H21z" ${o("#ffd23c")}/>${shine("M20 11l-5 7")}`,
  stone: `<path d="M5 34q-2-12 5-18Q14 5 23 7q9 1 9 12 5 6 3 15-15 3-30 0z" ${o("#b9b3cf")}/>${eyes(20, 19, 10, 3.8)}${line("M15 27h10", 2.6)}`,
  heart: `<path d="M20 35Q3 24 5 13q2-8 9-7 4 .5 6 5 2-4.500 6-5 7-1 9 7 2 11-15 22z" ${o("#ff6b9d")}/>${shine("M10 15q0-4 4-4.500")}`,
  cup: `<path d="M10 8H4q0 10 9 11M30 8h6q0 10-9 11" ${o("none", 3.4)}/><path d="M9 4h22q1 20-8 22v5h5v5H12v-5h5v-5Q8 24 9 4z" ${o("#ffd23c")}/>${eyes(20, 13, 9)}${shine("M13 8v5")}`,
  second: medal("#cfd6ea", "#eef2fb", 2), third: medal("#e79a5b", "#ffc894", 3),
  cards: `<rect x="5" y="8" width="17" height="25" rx="4" transform="rotate(-12 13 20)" ${o("#7be08f")}/><rect x="17" y="8" width="17" height="25" rx="4" transform="rotate(8 26 20)" ${o("#fff")}/>${eyes(26, 19, 8, 3)}`,
  star: `<path d="M20 3l5 11 12 1.500-9 8 2.500 12L20 29.500 9.500 35.500l2.500-12-9-8L15 14z" ${o("#ffd23c")}/>${eyes(20, 20, 8, 3)}`,
  flame: `<path d="M21 3q2 7 8 12t4 13q-3 9-13 9T7 28q-2-8 4-13 1 4 4 5 1-10 6-17z" ${o("#ff8a3d")}/><path d="M20 20q6 5 5 10-1 4-5 4t-5-4q0-5 5-10z" fill="#ffe272"/>`,
  puddle: `<path d="M3 31q0-5 7-6 1-13 10-13t10 13q7 1 7 6 0 5-17 5T3 31z" ${o("#7be08f")}/>${eyes(20, 21, 9)}${line("M17 30q3-2.500 6 0", 2.2)}`,
};
export const icon = (name) => `<svg class="ico" viewBox="0 0 40 40" aria-hidden="true">${ART[name]}</svg>`;
