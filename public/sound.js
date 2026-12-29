// Todos os sons são criados na hora, sem arquivos: as vozes (voices.js) e um efeito curto para cada ação.
import { KINDS, RATE, speak } from "./voices.js";

let ctx = null, out = null, noise = null, muted = false, volume = 1;
const last = {};

// O ouvido não percebe o volume em linha reta: a curva deixa a barrinha natural.
const loud = () => (muted ? 0 : 0.9 * volume ** 1.7);
export const setMuted = (v) => { muted = v; if (out) out.gain.value = loud(); };
/** De 0 a 1. */
export const setVolume = (v) => { volume = v; if (out) out.gain.value = loud(); };
// O navegador só libera som depois de um toque (o iPhone, só no fim do toque).
for (const ev of globalThis.document ? ["pointerdown", "pointerup", "click", "keydown"] : []) addEventListener(ev, () => {
  try {
    if (!ctx) {
      ctx = new AudioContext();
      const soft = ctx.createDynamicsCompressor();
      out = ctx.createGain();
      out.gain.value = loud();
      out.connect(soft).connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      setTimeout(rehearse, 800);
    }
    if (ctx.state !== "running") ctx.resume();
  } catch { /* aparelho sem áudio */ }
}, { passive: true, capture: true });

const ready = (kind, gap = 0) => {
  if (muted || ctx?.state !== "running" || document.hidden) return false;
  if (ctx.currentTime - (last[kind] ?? -9) < gap) return false;
  last[kind] = ctx.currentTime;
  return true;
};

// ---------- vozes ----------
// Cada fala é calculada uma vez e guardada: tocar de novo não custa nada ao celular.
const TAKES = 3, spoken = new Map();
function take(c, kind, k) {
  const key = `${c}${kind}${k}`;
  let buf = spoken.get(key);
  if (!buf) {
    const s = speak(c, kind, k + 1);
    buf = ctx.createBuffer(1, s.length, RATE);
    buf.getChannelData(0).set(s);
    spoken.set(key, buf);
  }
  return buf;
}
/** Prepara as vozes aos pouquinhos, nos momentos de folga. */
function rehearse() {
  const list = [];
  for (let k = 0; k < TAKES; k++) for (const kind of KINDS) for (let c = 0; c < 5; c++) list.push([c, kind, k]);
  const idle = window.requestIdleCallback ?? ((fn) => setTimeout(fn, 60));
  const next = () => { const one = list.shift(); if (!one) return; if (!muted) take(...one); setTimeout(() => idle(next), 45); };
  idle(next);
}
export function voice(c, kind = "hop", vol = 0.1, at = 0) {
  const quiet = kind === "hop" || kind === "land";
  if (!ready(quiet ? "bicho" : `voz${kind}`, quiet ? 0.13 : 0.03)) return;
  const have = [0, 1, 2].filter((k) => spoken.has(`${c}${kind}${k}`)), k = have.length ? have[Math.floor(Math.random() * have.length)] : 0;
  const src = ctx.createBufferSource(), g = ctx.createGain();
  src.buffer = take(c, kind, k);
  src.playbackRate.value = 0.94 + Math.random() * 0.13; // nunca duas vezes igual
  g.gain.value = Math.min(1, vol * 3.4);
  src.connect(g).connect(out);
  src.start(ctx.currentTime + at);
}
export const cheer = () => { for (let c = 0; c < 5; c++) setTimeout(() => voice(c, ["hop", "poke", "yes", "poke", "yes"][c], 0.055), c * 80); };

// ---------- instrumentos ----------
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
function tone(f, at, len, vol, type = "sine", to = f) {
  const t = ctx.currentTime + at, osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(f, t);
  if (to !== f) osc.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0008, t + len);
  osc.connect(g).connect(out); osc.start(t); osc.stop(t + len + 0.01);
}
/** Marimba de brinquedo: uma batida de madeira, redonda e curta. `n` é a nota MIDI. */
const bar = (n, at, len = 0.34, vol = 0.15) => { tone(hz(n), at, len, vol); tone(hz(n) * 3.98, at, Math.min(0.09, len / 3), vol * 0.28); };
/** Sininho brilhante. */
const bell = (n, at, len = 0.5, vol = 0.07) => { tone(hz(n), at, len, vol); tone(hz(n) * 2.76, at, len * 0.4, vol * 0.3); };
/** Bolha: a altura escorrega e estoura. */
const blob = (from, to, at = 0, len = 0.09, vol = 0.16) => tone(from, at, len, vol, "sine", to);
function puff(at, len, vol, from, to = from, q = 1.2) {
  const t = ctx.currentTime + at, src = ctx.createBufferSource(), band = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = noise; band.type = "bandpass"; band.Q.value = q;
  band.frequency.setValueAtTime(from, t); band.frequency.linearRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.linearRampToValueAtTime(0, t + len);
  src.connect(band).connect(g).connect(out);
  src.start(t, Math.random() * 0.5); src.stop(t + len);
}
const drum = (at, vol = 0.26, f = 150) => { tone(f, at, 0.17, vol, "sine", 52); puff(at, 0.05, 0.05, 900); };
/** Trechos curtos: [nota MIDI, começo, duração] em tempos. */
const song = (tempo, list, play = bar, vol) => { for (const [n, at, len = 2] of list) play(n, at * tempo, len * tempo + 0.12, vol); };

// ---------- um som para cada ação ----------
const SFX = {
  /** qualquer botão */
  tap() { blob(420, 690, 0, 0.055, 0.1); },
  /** abrir e fechar janelas e trocar de tela */
  slide() { puff(0, 0.13, 0.05, 700, 2300); blob(300, 520, 0.02, 0.09, 0.06); },
  /** apertou "soltar os gelecos" */
  start() { blob(240, 760, 0, 0.13, 0.2); bar(67, 0.08, 0.2); bar(74, 0.16, 0.3); puff(0.1, 0.3, 0.05, 500, 3200); },
  /** a partida começou */
  begin() {
    for (const [at, v] of [[0, 0.2], [0.16, 0.22], [0.32, 0.24], [0.44, 0.24], [0.56, 0.3]]) drum(at, v, 130 + at * 90);
    song(0.11, [[60, 0], [64, 1], [67, 2], [72, 3], [67, 4, 1], [72, 5, 5], [76, 5, 5], [79, 5, 6]]);
    song(0.11, [[84, 5, 5], [91, 6, 6]], bell); puff(0.55, 0.5, 0.05, 6000, 3000, 0.7);
  },
  /** chegou a hora de escolher */
  turn() { song(0.1, [[67, 0], [72, 1], [76, 2], [79, 3, 4]]); bell(91, 0.32, 0.5, 0.05); },
  /** marcou uma peça ou opção */
  select(n = 0) { bar(69 + [0, 7, 4, -5, 9][n % 5], 0, 0.22, 0.13); blob(500, 760, 0, 0.05, 0.05); },
  /** escolheu o geleco na multidão */
  choose() { blob(260, 980, 0, 0.16, 0.15); bell(84, 0.1, 0.35, 0.05); bell(88, 0.16, 0.4, 0.05); },
  /** o número aparece */
  reveal() { song(0.06, [[60, 0], [64, 1], [67, 2], [72, 3], [76, 4], [79, 5]], bar, 0.1); drum(0.4, 0.22); song(0.4, [[84, 1, 1.4], [88, 1, 1.4], [91, 1, 1.6]], bell, 0.06); },
  /** pediu uma dica */
  ask() { bar(72, 0, 0.16, 0.12); bar(76, 0.1, 0.16, 0.12); blob(520, 1050, 0.22, 0.16, 0.09); },
  /** a dica veio: igual, diferente ou lugar */
  same() { bell(79, 0, 0.3, 0.08); bell(86, 0.09, 0.5, 0.08); },
  differ() { bar(64, 0, 0.18, 0.12); bar(59, 0.11, 0.26, 0.12); },
  place() { blob(700, 330, 0, 0.1, 0.12); bar(67, 0.08, 0.24, 0.12); },
  /** acertou os cinco */
  right() { song(0.08, [[76, 0], [79, 1], [84, 2], [88, 3, 5]], bell, 0.08); },
  /** errou o chute: derrete */
  wrong() { tone(330, 0, 0.55, 0.13, "triangle", 92); blob(260, 90, 0.38, 0.3, 0.14); puff(0.45, 0.22, 0.05, 500, 200); },
  late() { bar(67, 0, 0.16, 0.12); bar(62, 0.13, 0.16, 0.12); bar(57, 0.26, 0.3, 0.12); },
  win() {
    song(0.135, [[67, 0, 1], [67, 1, 1], [72, 2], [76, 3], [79, 4, 3], [76, 6, 1], [79, 7, 6], [81, 9], [83, 10], [84, 11, 7], [79, 11, 6], [76, 11, 6]]);
    song(0.135, [[48, 0], [55, 2], [48, 4], [55, 6], [53, 9], [48, 11, 7]], (n, at, len) => tone(hz(n), at, len, 0.17, "triangle"));
    song(0.135, [[96, 11, 5], [100, 12, 5], [103, 13, 7]], bell, 0.05);
    for (const k of [0, 2, 4, 6, 9, 11]) drum(k * 0.135, 0.17);
    puff(1.48, 0.8, 0.05, 7000, 3500, 0.6);
  },
  lose() { song(0.19, [[67, 0], [66, 1], [65, 2], [64, 3, 4]], bar, 0.13); song(0.19, [[52, 0], [51, 1], [50, 2], [45, 3, 5]], (n, at, len) => tone(hz(n), at, len, 0.12, "triangle")); blob(300, 80, 0.75, 0.5, 0.1); },
  coin(k = 0) { bell(83 + k, 0, 0.09, 0.08); bell(88 + k, 0.07, 0.4, 0.09); },
  buy() { puff(0, 0.05, 0.08, 3000); puff(0.09, 0.05, 0.08, 3600); song(0.07, [[76, 2], [83, 3], [88, 4, 6]], bell, 0.09); },
  poor() { bar(55, 0, 0.12, 0.15); bar(55, 0.13, 0.18, 0.15); },
  equip() { blob(380, 900, 0, 0.07, 0.13); blob(900, 620, 0.08, 0.06, 0.08); },
  unequip() { blob(800, 340, 0, 0.1, 0.11); },
  wake() { song(0.1, [[60, 0], [67, 1], [72, 2, 3]]); bell(84, 0.3, 0.5, 0.05); },
};
export const SOUNDS = Object.keys(SFX);
export function sfx(name, arg) { if (ready(name, 0.04)) SFX[name](arg); }

/** Canetinha no papel: dois risquinhos quase inaudíveis. */
export function scribble(undo = false) {
  if (!ready("caneta")) return;
  for (const [at, len, f] of undo ? [[0, 0.09, 1700]] : [[0, 0.07, 2900], [0.085, 0.1, 2300]]) puff(at, len, 0.05, f, f * 1.35, 1.4);
}
/** Estalo da roleta: mais grave conforme ela para. */
export const tick = (t) => { if (ready("estalo", 0.045)) { const f = 1050 - 480 * t; tone(f, 0, 0.04, 0.09 + 0.06 * t, "sine", f * 0.6); } };
/** Relógio nos últimos segundos, bem baixinho. */
export const tock = (left) => { if (ready("relogio", 0.5)) bar(left % 2 ? 81 : 78, 0, 0.09, 0.06); };
