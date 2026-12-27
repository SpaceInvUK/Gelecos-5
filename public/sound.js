// Todos os sons são criados na hora, sem arquivos: vozes dos gelecos, canetinha, vitória e derrota.
let ctx = null, out = null, noise = null, muted = false;
const last = {};

export const setMuted = (v) => { muted = v; if (out) out.gain.value = v ? 0 : 0.9; };
// O navegador só libera som depois de um toque (o iPhone, só no fim do toque).
for (const ev of ["pointerdown", "pointerup", "click", "keydown"]) addEventListener(ev, () => {
  try {
    if (!ctx) {
      ctx = new AudioContext();
      const soft = ctx.createDynamicsCompressor();
      out = ctx.createGain();
      out.gain.value = muted ? 0 : 0.9;
      out.connect(soft).connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state !== "running") ctx.resume();
  } catch { /* aparelho sem áudio */ }
}, { passive: true });

const ready = (kind, gap = 0) => {
  if (muted || ctx?.state !== "running" || document.hidden) return false;
  if (ctx.currentTime - (last[kind] ?? -9) < gap) return false;
  last[kind] = ctx.currentTime;
  return true;
};

/** Uma sílaba: `line` são alturas em Hz ao longo do tempo; o filtro abre e fecha como uma boquinha. */
function syllable(line, at, len, vol, { type = "sawtooth", wob = 0, rate = 26, open = [500, 2200, 900] } = {}) {
  const t = ctx.currentTime + at, n = 48, f = new Float32Array(n), osc = ctx.createOscillator(), mouth = ctx.createBiquadFilter(), g = ctx.createGain();
  for (let i = 0; i < n; i++) {
    const k = (i / (n - 1)) * (line.length - 1), a = Math.min(line.length - 2, Math.floor(k));
    f[i] = (line[a] + (line[a + 1] - line[a]) * (k - a)) * (1 + wob * Math.sin((i / n) * len * rate * 6.28));
  }
  osc.type = type;
  osc.frequency.setValueCurveAtTime(f, t, len);
  mouth.type = "lowpass"; mouth.Q.value = 7;
  mouth.frequency.setValueCurveAtTime(new Float32Array(open), t, len);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + Math.min(0.02, len / 4));
  g.gain.setTargetAtTime(0, t + len * 0.6, len / 6);
  osc.connect(mouth).connect(g).connect(out);
  osc.start(t); osc.stop(t + len);
}

// Cada cor é um bichinho: curioso, fofinho, bolha, resmungão e tagarela.
const VOICE = [
  { f: 430, type: "triangle", wob: 0.03, rate: 14 },
  { f: 760, type: "triangle", wob: 0.05, rate: 22 },
  { f: 540, type: "sine", wob: 0.02, rate: 9 },
  { f: 210, type: "sawtooth", wob: 0.09, rate: 34 },
  { f: 610, type: "square", wob: 0.04, rate: 28 },
];
export function voice(c, kind = "hop", vol = 0.1) {
  const quiet = kind === "hop" || kind === "land";
  if (!ready(quiet ? "bicho" : kind, quiet ? 0.13 : 0)) return;
  const v = VOICE[c], f = v.f * (0.9 + Math.random() * 0.22), say = (line, at, len, k = 1) => syllable(line.map((x) => x * f), at, len, vol * k * (v.type === "square" ? 0.55 : v.type === "sawtooth" ? 0.8 : 1.3), v);
  if (kind === "hop") say([1, 1.25, 1.7], 0, 0.1);
  else if (kind === "land") say([1.2, 0.75, 0.9], 0, 0.09, 0.7);
  else if (kind === "poke") { say([1, 1.5, 1.2], 0, 0.12); say([1.3, 1.9], 0.13, 0.1); }
  else if (kind === "pick") { say([1, 1.6, 1.3], 0, 0.14); say([1.2, 2, 1.6], 0.15, 0.14); say([1.6, 2.6, 2.2, 2.7], 0.31, 0.28); }
  else if (kind === "ask") { say([1.1, 0.9, 1.1], 0, 0.14); say([1, 1.2, 1.9], 0.17, 0.2); }
  else if (kind === "yes") { say([1.2, 1.7], 0, 0.1); say([1.5, 2.2], 0.12, 0.16); }
  else if (kind === "no") { say([1.1, 0.95], 0, 0.14); say([0.9, 0.6], 0.17, 0.22); }
}
export const cheer = () => { for (let c = 0; c < 5; c++) setTimeout(() => voice(c, ["hop", "poke", "yes", "poke", "yes"][c], 0.06), c * 70); };

/** Canetinha no papel: dois risquinhos quase inaudíveis. */
export function scribble(undo = false) {
  if (!ready("caneta")) return;
  for (const [at, len, hz] of undo ? [[0, 0.09, 1700]] : [[0, 0.07, 2900], [0.085, 0.1, 2300]]) {
    const t = ctx.currentTime + at, src = ctx.createBufferSource(), band = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noise; band.type = "bandpass"; band.Q.value = 1.4;
    band.frequency.setValueAtTime(hz, t); band.frequency.linearRampToValueAtTime(hz * 1.35, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.045, t + 0.012); g.gain.linearRampToValueAtTime(0, t + len);
    src.connect(band).connect(g).connect(out);
    src.start(t, Math.random() * 0.8); src.stop(t + len);
  }
}

function note(hz, at, len, vol, type = "triangle") {
  const t = ctx.currentTime + at, osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type; osc.frequency.value = hz;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(vol * 0.35, t + len * 0.6); g.gain.linearRampToValueAtTime(0, t + len);
  osc.connect(g).connect(out); osc.start(t); osc.stop(t + len);
}
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
/** Trechos curtos: [nota MIDI, começo, duração] em tempos. */
function song(tempo, lead, bass, type) {
  for (const [n, at, len] of lead) { note(hz(n), at * tempo, len * tempo, 0.15, type); note(hz(n + 12), at * tempo, len * tempo * 0.7, 0.035, "sine"); }
  for (const [n, at, len] of bass) note(hz(n), at * tempo, len * tempo, 0.16, "sine");
}
export function tune(kind) {
  if (!ready(kind)) return;
  if (kind === "turn") song(0.11, [[67, 0, 1], [72, 1, 1], [76, 2, 1], [79, 3, 2.4]], [[48, 0, 2], [55, 3, 2]], "triangle");
  else if (kind === "reveal") song(0.075, [[60, 0, 1], [64, 1, 1], [67, 2, 1], [72, 3, 1], [76, 4, 1], [84, 5, 5]], [[48, 5, 5]], "triangle");
  else if (kind === "prize") song(0.1, [[72, 0, 1], [76, 1, 1], [79, 2, 1], [84, 3, 1], [88, 4, 4]], [[60, 4, 4]], "triangle");
  else if (kind === "win") {
    song(0.14, [[67, 0, 1], [67, 1, 0.5], [71, 1.5, 0.5], [74, 2, 1], [79, 3, 2], [76, 5, 1], [72, 6, 1], [76, 7, 1], [81, 8, 2], [79, 10, 1], [78, 11, 1], [79, 12, 1], [83, 13, 1], [86, 14, 1], [91, 15, 5]],
      [[43, 0, 2], [50, 2, 2], [48, 5, 2], [52, 7, 2], [45, 9, 2], [50, 11, 2], [43, 13, 2], [55, 15, 5]], "square");
    setTimeout(cheer, 2100);
  } else if (kind === "lose") {
    song(0.2, [[67, 0, 1], [66, 1.2, 1], [65, 2.4, 1]], [[48, 0, 1], [47, 1.2, 1], [46, 2.4, 1]], "triangle");
    syllable([330, 318, 335, 300, 320, 262, 240], 0.74, 1.3, 0.13, { type: "sawtooth", wob: 0.03, rate: 6, open: [500, 1300, 500, 1100, 400] });
  }
}
/** Estalo da roleta: mais grave conforme ela para. */
export const tick = (t) => { if (ready("estalo", 0.045)) note(1150 - 500 * t, 0, 0.035, 0.05 + 0.05 * t, "square"); };
/** Relógio nos últimos segundos, bem baixinho. */
export const tock = (left) => { if (ready("relogio", 0.5)) note(left % 2 ? 880 : 740, 0, 0.07, 0.05, "triangle"); };
