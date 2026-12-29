// A voz dos gelecos: um macaquinho alienígena para cada cor. Nada é gravado e nada é bipe: cada som é calculado como
// numa garganta de verdade (cordas vocais irregulares + sopro) que passa por uma boca que muda de forma (vogais).
// Módulo puro: devolve as amostras; quem toca é o sound.js.
export const RATE = 22050;

// Forma da boca em cada letra: as três ressonâncias principais, em Hz.
const MOUTH = { a: [860, 1380, 2850], e: [540, 2000, 2850], i: [340, 2450, 3200], o: [510, 920, 2650], u: [370, 820, 2500], w: [300, 640, 2400], y: [290, 2250, 3000], m: [260, 950, 2300] };

/**
 * f = altura; tract = tamanho da boca (maior que 1 = boquinha); rough = rouquidão; air = sopro; wob = tremidinha;
 * pace = velocidade; soft = quão macio. `say` = falas de cada situação: letras.duração:altura>altura>...
 * (h no começo = risadinha soprada; m = boca fechada).
 */
export const WHO = [
  // verde: o normal, curioso e simpático
  { f: 330, tract: 1.06, rough: 0.06, air: 0.1, wob: 0.014, pace: 1, soft: 0.6, say: {
    hop: ["wu.09:1>1.25", "wa.09:1.05>1.3"], land: ["uw.08:1.1>.85", "ou.08:1>.8"], poke: ["wa.1:1>1.25 wi.13:1.2>1.5", "ue.18:1>1.4>1.2"],
    pick: ["u.09:1>1.15 a.1:1.25>1.4 wai.26:1.3>1.75>1.5"], ask: ["ma.12:1>.95 wei.22:1.05>1.2>1.6"], yes: ["ya.1:1.2>1.4 ye.16:1.4>1.65>1.5"], no: ["mo.13:1.1>.98 wou.24:.98>.9>.66"],
    show: ["wa.1:1.1>1.2 wai.36:1.3>1.7>1.6>1.45"], win: ["wa.1:1.2>1.4 wa.1:1.3>1.5 wi.3:1.5>1.9>1.7"], lose: ["wuou.55:1.2>1.1>.8>.6"] } },
  // rosa: fininha, macia, cheia de risadinhas
  { f: 500, tract: 1.24, rough: 0.02, air: 0.2, wob: 0.022, pace: 0.95, soft: 0.8, say: {
    hop: ["wi.08:1>1.18", "yi.08:1.05>1.2"], land: ["iu.08:1.1>.92", "eu.08:1.05>.9"], poke: ["hi.07:1.1>1.2 hi.07:1.2>1.3 hi.1:1.25>1.15", "wiu.2:1>1.35>1.1"],
    pick: ["yi.1:1>1.2 hi.07:1.25>1.3 yui.28:1.2>1.55>1.4"], ask: ["mi.13:1>1.02 wie.24:1.05>1.2>1.45"], yes: ["yi.1:1.2>1.35 hi.07:1.3>1.4 hi.12:1.4>1.3"], no: ["mu.14:1.1>1 iu.26:1.05>.95>.75"],
    show: ["hi.07:1.1>1.2 yei.36:1.25>1.5>1.6>1.4"], win: ["yi.1:1.2>1.4 hi.07:1.3>1.4 hi.07:1.4>1.5 wie.3:1.35>1.65>1.45"], lose: ["miu.6:1.25>1.3>1>.8"] } },
  // azul: o bobinho, voz mole que escorrega e desafina
  { f: 270, tract: 0.94, rough: 0.05, air: 0.09, wob: 0.03, pace: 1.3, soft: 0.45, say: {
    hop: ["wou.11:.85>1.3", "duo.11:.9>1.35>1.1"], land: ["ow.12:1.2>.7", "uou.13:1>.7>.85"], poke: ["wouo.24:.85>1.35>.8>1.05", "ma.1:.9>1 duo.17:.8>1.4"],
    pick: ["duo.15:.8>1.05 waua.38:.9>1.6>.95>1.35"], ask: ["muo.18:.9>.8 wao.26:.85>1>1.55"], yes: ["huo.12:.9>1 huo.12:1>1.1 huao.2:1.1>1.5>1.2"], no: ["duo.18:1.05>.9 wouo.32:1>.75>.85>.55"],
    show: ["uo.12:.85>1 wauo.42:1>1.7>1.15>1.45"], win: ["huo.12:1>1.1 huo.12:1.1>1.2 waue.4:1.1>1.8>1.2>1.6"], lose: ["wouou.7:1.15>.8>1>.65>.5"] } },
  // vermelho: o malvadinho, grosso e rosnado
  { f: 158, tract: 0.8, rough: 0.34, air: 0.12, wob: 0.012, pace: 1.12, soft: 0.35, say: {
    hop: ["wo.09:1>1.15", "ru.09:1>1.1"], land: ["ro.1:1.1>.85", "ou.09:1>.8"], poke: ["ro.12:1>1.2 wa.14:1.15>.95", "rao.22:1>1.3>.9"],
    pick: ["mua.17:1>1.2 ha.09:1.15>1 ha.09:1.1>.95 ha.16:1.05>.8"], ask: ["mo.14:.95>.9 rao.24:.95>1.1>1.35"], yes: ["hea.1:1.1>1.2 heo.18:1.2>1"], no: ["ro.16:1.05>.92 rou.3:.98>.85>.65"],
    show: ["mua.2:.95>1.3 ha.1:1.25>1.1 ha.18:1.15>.9"], win: ["mua.2:1>1.35 ha.09:1.3>1.15 ha.09:1.25>1.1 ha.09:1.2>1.05 ha.2:1.15>.85"], lose: ["rouo.6:1.2>1.05>.8>.6"] } },
  // laranja: o palhaço, tagarela e saltitante
  { f: 395, tract: 1.12, rough: 0.09, air: 0.09, wob: 0.016, pace: 0.86, soft: 0.5, say: {
    hop: ["u.05:1>1.1 a.06:1.3>1.5", "wa.08:1>1.5"], land: ["au.07:1.3>.85", "ou.07:1.2>.8"], poke: ["u.05:1>1.05 u.05:1.05>1.1 a.06:1.4>1.5 a.09:1.5>1.25", "yau.17:.9>1.6>1.1"],
    pick: ["u.06:.9>1 u.06:1>1.1 a.07:1.35>1.5 a.07:1.45>1.6 wai.2:1.3>1.85>1.5"], ask: ["ua.09:1>1.2 ua.09:1.05>1.25 wei.17:1.1>1.7"], yes: ["a.06:1.3>1.4 a.06:1.4>1.5 ya.14:1.5>1.8>1.5"], no: ["au.1:1.3>1 au.1:1.15>.9 wou.2:1>.65"],
    show: ["u.06:1>1.1 u.06:1.1>1.2 yai.3:1.3>1.9>1.55>1.75"], win: ["u.05:1>1.1 u.05:1.1>1.2 a.06:1.4>1.5 a.06:1.5>1.6 a.06:1.4>1.5 wai.3:1.4>2>1.6>1.8"], lose: ["wa.1:1.2>1 wa.1:1.05>.88 wauo.45:1>.9>.65>.5"] } },
];
export const KINDS = Object.keys(WHO[0].say);

const along = (list, t) => { const k = Math.min(list.length - 1, Math.max(0, t * (list.length - 1))), i = Math.min(list.length - 2, Math.floor(k)); return list.length < 2 ? list[0] : list[i] + (list[i + 1] - list[i]) * (k - i); };
const smooth = (t) => t * t * (3 - 2 * t);
function dice(seed) { let s = (seed * 2654435761) >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

/** Um som pronto da cor `c`. A mesma semente dá sempre o mesmo som; outra semente varia um pouquinho, sem perder a identidade. */
export function speak(c, kind, seed = 1) {
  const who = WHO[c], rnd = dice(seed * 97 + c * 13 + kind.length * 7 + kind.charCodeAt(0)), lines = who.say[kind] ?? who.say.poke;
  const words = lines[Math.floor(rnd() * lines.length)].split(" ").map((w) => {
    const [head, line] = w.split(":"), [letters, len] = [head.slice(0, head.indexOf(".")), Number(head.slice(head.indexOf(".")))];
    return { h: letters[0] === "h", d: letters[0] === "d", r: letters[0] === "r", v: [...letters].filter((k) => MOUTH[k]).map((k) => MOUTH[k]), len: len * who.pace * (0.9 + rnd() * 0.22), line: line.split(">").map((x) => Number(x) * (0.97 + rnd() * 0.06)) };
  });
  const gap = 0.028 * who.pace, total = words.reduce((n, w) => n + w.len + gap, 0.05), out = new Float32Array(Math.ceil(total * RATE)), key = who.f * (0.95 + rnd() * 0.1);
  // Quatro ressonadores em fila: é a boca. Os coeficientes mudam aos poucos, como lábios se mexendo.
  const y1 = new Float64Array(4), y2 = new Float64Array(4), A = new Float64Array(4), B = new Float64Array(4), C = new Float64Array(4);
  let ph = 0, odd = 1, jit = 0, jitTo = 0, tilt = 0, hiss = 0, at = 0.004;
  for (const w of words) {
    const from = Math.floor(at * RATE), n = Math.floor(w.len * RATE), tail = Math.floor(0.02 * RATE);
    const rise = (w.h ? 0.03 : w.d ? 0.006 : 0.014) * RATE, fall = Math.min(0.09 * RATE, n * 0.45);
    for (let i = 0; i < n + tail && from + i < out.length; i++) {
      const t = Math.min(1, i / n), f0 = key * along(w.line, smooth(t)) * (1 + jit * 0.02 + who.wob * Math.sin(i / RATE * 6.28 * 6.2) * Math.min(1, i / (0.09 * RATE)));
      if (i % 32 === 0) {
        for (let k = 0; k < 4; k++) {
          let F = (k < 3 ? along(w.v.map((v) => v[k]), smooth(Math.min(1, t * 1.15))) : 3900) * who.tract;
          if (k === 0) F = Math.max(F, f0 * 1.04); // voz aguda: a boca abre para acompanhar
          const wide = [95, 120, 190, 330][k] * (1 + who.air), r = Math.exp(-Math.PI * wide / RATE);
          C[k] = -r * r; B[k] = 2 * r * Math.cos(6.2832 * Math.min(F, RATE * 0.46) / RATE); A[k] = 1 - B[k] - C[k];
        }
      }
      ph += f0 / RATE;
      if (ph >= 1) { ph -= 1; odd = -odd; jitTo = rnd() * 2 - 1; }
      jit += (jitTo - jit) * 0.01;
      // Sopro da corda vocal: abre devagar, fecha de repente. A rouquidão enfraquece um pulso sim, outro não.
      const q = ph / 0.62, pulse = q < 1 ? 2 * q - 3 * q * q : 0, growl = odd > 0 ? 1 : 1 - who.rough * 1.6 * (w.r ? 1.3 : 1);
      tilt += (pulse * growl - tilt) * (1 - who.soft * 0.75);
      hiss += (rnd() * 2 - 1 - hiss) * 0.6;
      const breath = w.h && i < rise * 1.4 ? 0.7 : who.air * (0.35 + 0.65 * (q < 1 ? q : 0));
      let x = tilt * (w.h ? Math.min(1, i / rise) : 1) + hiss * breath * 0.5;
      for (let k = 0; k < 4; k++) { const y = A[k] * x + B[k] * y1[k] + C[k] * y2[k]; y2[k] = y1[k]; y1[k] = y; x = y; }
      const env = (i < rise ? smooth(i / rise) : 1) * (i > n - fall ? smooth(Math.max(0, (n - i) / fall)) : 1);
      out[from + i] += x * env;
    }
    at += w.len + gap;
  }
  // Mesma força percebida em todas as cores, sem estourar.
  let sum = 0, top = 0, last = 0, many = 0;
  for (let i = 0; i < out.length; i++) { const v = out[i] - last; last = out[i]; out[i] = out[i] * 0.45 + v * 1.1; const a = Math.abs(out[i]); if (a > top) top = a; }
  for (const v of out) if (Math.abs(v) > top * 0.03) { sum += v * v; many++; }
  const gain = Math.min(0.95 / (top || 1), 0.24 / (Math.sqrt(sum / (many || 1)) || 1));
  for (let i = 0; i < out.length; i++) out[i] *= gain;
  return out;
}
