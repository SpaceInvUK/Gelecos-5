// Gelecos em 3D: motor WebGL mínimo, sem bibliotecas.
// O modelo 3D é "fotografado" uma vez de vários ângulos. A multidão usa essas fotos em malhas que se deformam:
// tudo sai em um único desenho por quadro. Só o geleco escolhido, em tela cheia, é 3D de verdade.
// As medidas são as mesmas do desenho em SVG (caixa de 100 x 114, pés em y = 104).
const INK = [0.165, 0.11, 0.29], WHITE = [1, 1, 1];
const SKIN = [
  [[0.13, 0.66, 0.33], [0.55, 0.93, 0.55]],
  [[1, 0.42, 0.71], [1, 0.76, 0.88]],
  [[0.1, 0.58, 0.93], [0.52, 0.88, 1]],
  [[0.9, 0.14, 0.22], [1, 0.5, 0.45]],
  [[0.98, 0.5, 0.03], [1, 0.82, 0.36]],
];
const H = 82, R = 37.5, DEPTH = 0.86; // corpo: altura, raio e achatamento
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const radiusAt = (y) => R * Math.max(0, 1 - Math.max(0, y / H) ** 2.5) ** 0.36;
const frontAt = (x, y) => DEPTH * Math.sqrt(Math.max(0, radiusAt(y) ** 2 - x * x));

// kind: 0 fixo, 1 olho (pisca), 2 pupila (pisca e olha em volta), 3 corpo (recebe o número nas costas)
class Mesh {
  constructor() { this.v = []; this.i = []; this.n = 0; }
  /** Superfície fechada em anéis: point(anel, segmento) devolve [x, y, z]. */
  rings(rows, cols, point, color, { kind = 0, gloss = 0, eyeY = 0 } = {}) {
    const p = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) p.push(point(r / (rows - 1), (c / cols) * Math.PI * 2));
    const nor = p.map(() => [0, 0, 0]), at = (r, c) => r * cols + (c % cols), tris = [];
    for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols; c++) tris.push([at(r, c), at(r, c + 1), at(r + 1, c)], [at(r + 1, c), at(r, c + 1), at(r + 1, c + 1)]);
    for (const [a, b, c] of tris) {
      const u = p[b].map((k, i) => k - p[a][i]), w = p[c].map((k, i) => k - p[a][i]);
      const f = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      for (const k of [a, b, c]) for (let i = 0; i < 3; i++) nor[k][i] += f[i];
    }
    // Os polos têm vértices repetidos: todos usam a mesma normal.
    for (const r of [0, rows - 1]) {
      const sum = [0, 0, 0];
      for (let c = 0; c < cols; c++) for (let i = 0; i < 3; i++) sum[i] += nor[at(r, c)][i];
      const first = p[at(r, 0)], last = p[at(r, cols >> 1)];
      if (Math.hypot(...first.map((k, i) => k - last[i])) < 0.01) for (let c = 0; c < cols; c++) nor[at(r, c)] = sum;
    }
    p.forEach((q, k) => {
      const l = Math.hypot(...nor[k]) || 1, col = typeof color === "function" ? color(q) : color;
      this.v.push(...q, nor[k][0] / l, nor[k][1] / l, nor[k][2] / l, ...col, kind, gloss, eyeY);
    });
    for (const t of tris) this.i.push(...t.map((k) => k + this.n));
    this.n += p.length;
  }
  ball([x, y, z], [rx, ry, rz], color, opts = {}) {
    const a = opts.turn ?? 0, ca = Math.cos(a), sa = Math.sin(a), d = opts.detail ?? 12;
    this.rings(d, d + 4, (t, s) => {
      const f = Math.PI * (1 - t), px = Math.sin(f) * Math.sin(s) * rx, py = Math.cos(f) * ry, pz = Math.sin(f) * Math.cos(s) * rz;
      return [x + px * ca - py * sa, y + px * sa + py * ca, z + pz];
    }, color, opts);
  }
  /** Cone macio: raio r na base, comprimento len, inclinação e curvatura. */
  horn([x, y, z], r, len, lean, curl, color, sharp = 1) {
    this.rings(12, 14, (t, s) => {
      const k = r * (1 - t ** 1.6) ** sharp, h = t * len, a = lean + curl * t, bx = Math.sin(lean + (curl * t) / 2) * h, by = Math.cos(lean + (curl * t) / 2) * h;
      return [x + bx + Math.cos(a) * Math.sin(s) * k, y + by - Math.sin(a) * Math.sin(s) * k, z + Math.cos(s) * k * 0.8];
    }, color);
  }
  /** Traço arredondado que passa pelos pontos (bocas, cílios, sobrancelhas). */
  line(points, r, color) {
    const last = points.length - 1, dir = points.map((_, i) => {
      const a = points[Math.max(0, i - 1)], b = points[Math.min(last, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    });
    const rows = last + 7;
    this.rings(rows, 10, (t, s) => {
      const k = Math.round(t * (rows - 1)), i = Math.min(last, Math.max(0, k - 3)), cap = k < 3 ? (3 - k) / 3 : k > last + 3 ? (k - last - 3) / 3 : 0;
      const [dx, dy] = dir[i], q = points[i], w = r * Math.sqrt(1 - cap * cap), out = cap * r * (k < 3 ? -1 : 1);
      return [q[0] + dx * out + dy * Math.sin(s) * w, q[1] + dy * out - dx * Math.sin(s) * w, q[2] + Math.cos(s) * w];
    }, color);
  }
}

/** mood: 0 = a cara de sempre daquela cor; 1 = a mesma pessoa, em outro humor. */
function build(c, face, mood = 0, back = false) {
  const m = new Mesh(), [top, low] = SKIN[c];
  const skin = ([, y]) => mix(low, top, Math.min(1, Math.max(0, y / 70)));
  m.rings(34, 44, (t, s) => {
    const wave = Math.sin(s * 7);
    if (t < 0.16) { // barra ondulada, virada para dentro
      const k = t / 0.16;
      return [Math.sin(s) * R * (0.5 + 0.5 * k ** 0.5), 5.5 - 5 * k ** 0.35 + 2.2 * wave * k - 2 * (1 - k), Math.cos(s) * R * DEPTH * (0.5 + 0.5 * k ** 0.5)];
    }
    const a = ((t - 0.16) / 0.84) * (Math.PI / 2), h = Math.sin(a) ** 0.8, fade = Math.exp(-h * 9), r = R * Math.cos(a) ** 0.72 * (1 + 0.035 * wave * fade + 0.03 * Math.sin(h * Math.PI));
    return [Math.sin(s) * r, 0.5 + H * h + 2.2 * wave * fade * (1 - h), Math.cos(s) * r * DEPTH];
  }, skin, { kind: 3 });

  if (c === 0) {
    m.line([82, 85, 88, 91].map((y) => [0, y, 0]), 2.4, top);
    for (const k of [-1, 1]) m.ball([k * 8.5, 96, 0], [10.5, 5, 4], ([, y]) => mix(top, low, (y - 90) / 12), { turn: k * 0.62 });
  } else if (c === 1) {
    for (const k of [-1, 1]) { m.ball([k * 25, 79, -2], [12.5, 12.5, 9], skin); m.ball([k * 25.5, 79.5, 5], [7, 7, 3.6], [1, 0.8, 0.9]); }
  } else if (c === 2) m.horn([0, 63, 0], 27.5, 41, 0, 0.14, top, 1.75);
  else if (c === 3) for (const k of [-1, 1]) m.horn([k * 23, 70, 0], 9.5, 28, k * 0.62, -k * 0.75, ([, y]) => mix(top, [1, 0.86, 0.72], Math.max(0, (y - 82) / 14)));
  else for (const [x, l, a] of [[-15, 20, -0.5], [-8, 25, -0.22], [0, 28, 0], [8, 25, 0.22], [15, 20, 0.5]]) m.horn([x, 75 - Math.abs(x) * 0.3, 0], 7.5, l, a, a * 0.4, ([, y]) => mix(top, [1, 0.88, 0.35], Math.max(0, (y - 82) / 16)));
  m.shell = m.i.length; // até aqui é corpo: só ele ganha contorno
  if (!face) return m;

  const eye = (x, y, r, { pupil = 0.55, ry = r } = {}) => {
    const z = frontAt(x, y) - r * 0.12, o = { kind: 1, gloss: 1, eyeY: y };
    m.ball([x, y, z - r * 0.1], [r + 1.7, ry + 1.7, r * 0.5], INK, { ...o, gloss: 0, detail: 16 });
    m.ball([x, y, z], [r, ry, r * 0.62], WHITE, { ...o, detail: 16 });
    m.ball([x, y - r * 0.05, z + r * 0.46], [r * pupil, r * pupil, r * 0.26], INK, { ...o, kind: 2, detail: 14 });
    m.ball([x + r * 0.2, y + r * 0.22, z + r * 0.74], [r * 0.17, r * 0.17, r * 0.06], WHITE, { ...o, kind: 2, detail: 8 });
  };
  // Olhinhos nas costas, em cima do número, para o escolhido nunca ficar sem olhos quando se vira. Mesmo desenho do 2D.
  if (back) {
    const small = (x, y, r, pupil, ry = r) => {
      const k = 0.56, X = -x * k, Y = 69 + (y - 50) * k, z = -(Math.max(frontAt(X, Y), c === 2 ? 20 : 0) - r * k * 0.1), o = { kind: 1, gloss: 1, eyeY: Y };
      r *= k; ry *= k;
      m.ball([X, Y, z + r * 0.1], [r + 1.4, ry + 1.4, r * 0.5], INK, { ...o, gloss: 0, detail: 16 });
      m.ball([X, Y, z], [r, ry, r * 0.62], WHITE, { ...o, detail: 16 });
      m.ball([X, Y, z - r * 0.46], [r * pupil, r * pupil, r * 0.26], INK, { ...o, kind: 2, detail: 14 });
      m.ball([X - r * 0.2, Y + r * 0.22, z - r * 0.74], [r * 0.17, r * 0.17, r * 0.06], WHITE, { ...o, kind: 2, detail: 8 });
    };
    for (const e of [[[0, 51, 17, 0.54]], [[-14.5, 49, 11.5, 0.68, 13.5], [14.5, 49, 11.5, 0.68, 13.5]], [[-13.5, 51, 13.5, 0.46], [16, 47, 8.6, 0.6]], [[-14.5, 47, 10.5, 0.55], [14.5, 47, 10.5, 0.55]], [[-20, 48, 8, 0.58], [0, 53, 9.8, 0.58], [20, 48, 8, 0.58]]][c]) small(...e);
    if (c === 3) for (const k of [-1, 1]) m.line([0, 0.25, 0.5, 0.75, 1].map((t) => { const x = k * (2 + t * 13), y = 71.5 + t * 5; return [x, y, -frontAt(x, y) - 3.4]; }), 1.7, [0.55, 0.05, 0.12]);
  }
  const on = (x, y, out = 0) => [x, y, frontAt(x, y) + out];
  // Bocão aberto com língua, para os humores mais animados.
  const laugh = (x, y, w, h) => { m.ball(on(x, y, -1.2), [w, h, 2.8], INK, { detail: 14 }); m.ball(on(x, y - h * 0.5, 0.5), [w * 0.6, h * 0.42, 2], [1, 0.42, 0.5]); };
  if (mood) {
    if (c === 0) { eye(0, 52, 17.5, { pupil: 0.64 }); laugh(0, 25, 11, 8); }
    else if (c === 1) { for (const k of [-1, 1]) eye(k * 15, 49, 12, { ry: 13, pupil: 0.72 }); m.line([-1, -0.5, 0, 0.5, 1].map((t) => on(t * 7, 28 + t * t * 4, 0.2)), 1.7, INK); }
    else if (c === 2) { eye(-14, 50, 10, { pupil: 0.62 }); eye(15, 51, 14, { pupil: 0.5 }); laugh(1, 25, 10, 7.5); }
    else if (c === 3) { for (const k of [-1, 1]) { eye(k * 14.5, 48, 11.5, { pupil: 0.6 }); m.line([0, 0.5, 1].map((t) => on(k * (8 + t * 15), 63 + Math.sin(t * Math.PI) * 2.5, 2.4)), 2.3, [0.55, 0.05, 0.12]); } laugh(0, 25, 12, 7.5); for (const k of [-1, 1]) m.ball(on(k * 6, 30, 1.4), [2, 2.8, 1.4], WHITE, { detail: 8 }); }
    else { for (const [x, y, r] of [[-20, 50, 9.4], [0, 47, 7.8], [20, 50, 9.4]]) eye(x, y, r, { pupil: 0.62 }); m.line([-1, -0.5, 0, 0.5, 1].map((t) => on(t * 11, 26 + t * t * 5, 0.2)), 1.8, INK); }
  } else if (c === 0) eye(0, 51, 17, { pupil: 0.54 });
  else if (c === 1) {
    for (const k of [-1, 1]) {
      eye(k * 14.5, 49, 11.5, { ry: 13.5, pupil: 0.68 });
      for (const [dx, dy] of [[7.5, 12], [11.2, 9], [13.4, 4.6]]) m.line([0, 0.5, 1].map((t) => on(k * (14.5 + dx + t * 2.6), 49 + dy + t * 2.6, 1)), 1.05, INK);
    }
  } else if (c === 2) { eye(-13.5, 51, 13.5, { pupil: 0.42 }); eye(16, 47, 8, { pupil: 0.6 }); }
  else if (c === 3) {
    for (const k of [-1, 1]) {
      eye(k * 14.5, 47, 10);
      m.line(Array.from({ length: 9 }, (_, i) => i / 8).map((t) => on(k * (3.5 + t * 23), 53 + t * 9, 4.2 - t * 1.4)), 2.7, [0.55, 0.05, 0.12]);
    }
  } else for (const [x, y, r] of [[-20, 48, 7.6], [0, 53, 9.4], [20, 48, 7.6]]) eye(x, y, r, { pupil: 0.58 });

  const curve = (f, n = 13) => Array.from({ length: n }, (_, i) => f(i / (n - 1) * 2 - 1)).map(([x, y]) => on(x, y, 0.2));
  if (mood) { /* a boca já saiu junto com os olhos */ } else if (c === 0) m.line(curve((t) => [t * 10, 26 + t * t * 5]), 1.7, INK);
  else if (c === 1) m.ball(on(0, 27, -1), [6.5, 5, 2.5], INK);
  else if (c === 2) m.ball(on(3, 26, -1), [4.6, 5.4, 2.4], INK);
  else if (c === 3) { m.line(curve((t) => [t * 10, 27 - t * t * 3.5]), 1.7, INK); m.ball(on(5.5, 23.6, 1), [2, 3, 1.4], WHITE, { detail: 8 }); }
  else { m.ball(on(0, 28, -1.4), [12, 7.5, 2.8], INK); m.ball(on(0, 24, 0.2), [6.5, 3.2, 2], [1, 0.42, 0.5]); }
  for (const k of [-1, 1]) m.ball(on(k * 25, 33, -1.5), [5.4, 3.4, 2.4], mix(SKIN[c][0], [1, 0.3, 0.5], 0.55));
  return m;
}

const VS = `attribute vec3 p,n,col;attribute vec3 k;uniform float hull;uniform vec4 box;uniform vec2 rot;uniform vec4 body;uniform vec3 eyes;uniform vec4 goo;varying vec3 N,C,P;varying vec2 K;
void main(){vec3 q=p+n*hull;
if(k.x>.5&&k.x<2.5){q.y=k.z+(q.y-k.z)*eyes.x;if(k.x>1.5)q.xy+=eyes.yz;}
P=q;float h=q.y/82.;
float ang=atan(p.x,p.z+.001);
q.xz*=1.+goo.x*sin(h*6.5-goo.y)*(1.-.35*h)+goo.x*.45*sin(ang*3.+goo.y*.8)*h+goo.z*(1.-h)*(1.-h);
q.xz*=1.+goo.w*sin(ang*4.+goo.y*5.3)*(.4+h);
q.xz*=body.y;q.y*=body.x;
q.x+=goo.x*20.*sin(h*3.6-goo.y*.9)*h;
q.x+=body.z*h*h*14.+sin(h*4.+body.w)*1.1*h;
q.x*=1.+.012*sin(body.w*1.7-h*5.);
vec3 r=vec3(q.x*rot.x+q.z*rot.y,q.y,-q.x*rot.y+q.z*rot.x);
N=vec3(n.x*rot.x+n.z*rot.y,n.y,-n.x*rot.y+n.z*rot.x);C=col;K=k.xy;
float w=1.-r.z/620.;
gl_Position=vec4(box.x+r.x*box.z/w,box.y+(r.y-41.)*box.w/w+41.*box.w,-r.z*.005,1.);}`;
const FS = `precision mediump float;varying vec3 N,C,P;varying vec2 K;uniform sampler2D num;uniform vec3 fade;
void main(){if(fade.z>.5){gl_FragColor=vec4(.165,.11,.29,1.)*fade.x;return;}vec3 n=normalize(N),l=normalize(vec3(-.45,.75,.62)),v=vec3(0.,0.,1.);
float d=dot(n,l),f=1.-max(n.z,0.);vec3 h=normalize(l+v);float s=max(dot(n,h),0.);vec3 c;
if(K.y>.5){c=C*(.8+.25*d)+pow(s,70.)*.9;}
else{c=C*(.66+.42*(.5+.5*d));
c+=C*C*.30*pow(max(0.,-d*.6+.45),1.5);
c=mix(c,mix(C,vec3(1.),.55),pow(f,2.6)*.62);
c+=vec3(1.)*(pow(s,46.)*.62+pow(s,9.)*.10);
c+=C*.16*smoothstep(40.,0.,P.y);}
if(K.x>2.5&&P.z<0.){vec2 u=vec2(.5-P.x/70.,1.-(P.y-1.)/70.);
if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.){vec4 t=texture2D(num,u);c=mix(c,t.rgb/max(t.a,.001),t.a*fade.y);}}
gl_FragColor=vec4(c,1.)*fade.x;}`;


// Fotos: um quadrado de malha por geleco, com as mesmas deformações de gosma do 3D.
const QVS = `attribute vec2 g;attribute vec4 a,b,c,d;uniform vec2 view;uniform vec4 cell;varying vec4 U;varying vec4 D;varying vec2 G;
vec2 at(float i,vec2 t){float col=mod(i,cell.x);return (vec2(col,(i-col)/cell.x)+t)*cell.yz;}
void main(){float y=g.y*114.-10.,h=max(0.,y/82.),x=g.x*100.-50.;
x*=1.+b.w*sin(h*6.5-c.x)*(1.-.35*h)+c.y*(1.-h)*(1.-h)+d.w*sin(c.x*5.3+h*9.);
x=x*b.x+b.w*20.*sin(h*3.6-c.x*.9)*h+b.y*h*h*14.+sin(h*4.+b.z)*1.1*h*step(.001,abs(b.z));
vec2 q=vec2(a.x+x*a.z,a.y-y*a.w*a.z);
gl_Position=vec4(q.x/view.x*2.-1.,1.-q.y/view.y*2.,0.,1.);
U=vec4(at(c.z,g),at(c.w,g));D=d;G=g*2.-1.;}`;
// Placas de vídeo simples arredondam demais em precisão média: a foto sairia borrada ou trocada.
const QFS = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec4 U;varying vec4 D;varying vec2 G;uniform sampler2D num;uniform float slice;
void main(){if(D.y<0.){float r=1.-dot(G,G);gl_FragColor=vec4(.06,.03,.14,1.)*max(0.,r)*-D.y;return;}
if(D.y>1.5){float r=max(0.,1.-length(G));gl_FragColor=vec4(1.,.95,.62,.0)*r*r*(D.y-2.);return;}
// Entre duas fotos, cada uma desliza conforme a curva do corpo: o rosto gira de verdade, sem fantasma.
float x=G.x*50./37.,y=(G.y*57.+47.)/84.,s=slice*.33*.2618*sqrt(max(0.,1.-x*x-y*y*y*y));
vec4 t=mix(texture2D(num,U.xy-vec2(s*D.x,0.)),texture2D(num,U.zw+vec2(s*(1.-D.x),0.)),D.x);gl_FragColor=vec4(t.rgb*D.z,t.a)*D.y;}`;
// Fotos de cada cor: 24 em volta toda; depois, só de frente, séries de olhos: [humor, fechados?, olhar, quantos ângulos para cada lado].
const ANGLES = 24, SERIES = [[0, 1, 0, 3], [1, 0, 0, 3], [1, 1, 0, 2], [0, 0, -1, 2], [0, 0, 1, 2], [1, 0, -1, 2], [1, 0, 1, 2]];
const GAZE = [5.6, 3.3, 3.4, 3, 2.8]; // quanto a pupila de cada cor anda para o lado
const SHOTS = [...Array.from({ length: ANGLES }, (_, k) => ({ k, mood: 0, shut: 0, side: 0 }))];
for (const row of SERIES) { const [mood, shut, side, half] = row; row.first = SHOTS.length + half; for (let k = -half; k <= half; k++) SHOTS.push({ k, mood, shut, side }); }
const EACH = SHOTS.length, COLS = 18, ROWS = 18, CELLS = SKIN.length * EACH, FLOATS = 16, MOST = 170;
const GX = 5, GY = 9; // divisões da malha

/** Número e pontinhos desenhados nas costas. */
function label(n, dots) {
  const cv = document.createElement("canvas"), g = cv.getContext("2d");
  cv.width = cv.height = 256;
  g.textAlign = "center"; g.lineJoin = "round"; g.strokeStyle = "#2a1c4a"; g.fillStyle = "#fff";
  g.font = '800 150px "Baloo 2", sans-serif'; g.lineWidth = 26;
  g.strokeText(n, 128, 166); g.fillText(n, 128, 166);
  g.lineWidth = 10;
  for (let i = 0; i < dots; i++) { g.beginPath(); g.arc(128 + (i - (dots - 1) / 2) * 56, 215, 18, 0, 7); g.fill(); g.stroke(); }
  return cv;
}

/** Devolve null se o aparelho não tiver WebGL: a tela usa então os desenhos 2D. */
export function createStage(canvas, { face = true, keep = false, solo = false } = {}) {
  // Sem antialias do navegador (caro em tela cheia): as fotos já saem suaves. `solo` é só para gerar imagens.
  const gl = canvas.getContext("webgl", { antialias: solo, depth: solo, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: keep, powerPreference: "default" });
  if (!gl || gl.isContextLost()) return null;
  const link = (vs, fs, names) => {
    const prog = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s);
    }
    // Alguns celulares não desenham nada se o atributo 0 mudar por geleco: ele fica sempre com a malha.
    gl.bindAttribLocation(prog, 0, vs === QVS ? "g" : "p");
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) || "shader");
    return { prog, u: Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(prog, n)])), a: (n) => gl.getAttribLocation(prog, n) };
  };
  const P3 = link(VS, FS, ["hull", "box", "rot", "body", "eyes", "fade", "goo"]), U = P3.u;
  const A3 = [["p", 3, 0], ["n", 3, 12], ["col", 3, 24], ["k", 3, 36]].map(([n, size, off]) => [P3.a(n), size, off]);
  const buffer = (type, data, use = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(type, b); gl.bufferData(type, data, use); return b; };
  const models = [];
  const model = (c, mood = 0, back = false) => (models[c + mood * 5 + (back ? 10 : 0)] ??= (() => {
    const m = build(c, face, mood, back);
    return { vb: buffer(gl.ARRAY_BUFFER, new Float32Array(m.v)), ib: buffer(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(m.i)), count: m.i.length, shell: m.shell };
  })());
  const texture = (w, h, data = null) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  };
  const number = texture(1, 1, new Uint8Array(4)), on = new Set();
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const arrays = (list) => { // liga só os atributos do desenho atual
    for (const k of on) if (!list.includes(k)) { gl.disableVertexAttribArray(k); on.delete(k); }
    for (const k of list) if (k >= 0 && !on.has(k)) { gl.enableVertexAttribArray(k); on.add(k); }
  };

  /** Modelo 3D completo. `box` = centro x, pés y e escala, já em coordenadas de recorte. */
  function solid({ c, mood = 0, back = false, turn = 0, tall = 1, wide = 1, lean = 0, phase = 0, blink = 1, look = [0, 0], alpha = 1, number: ink = 0, goo = [0, 0, 0, 0] }, box) {
    const m = model(c, mood, back);
    gl.useProgram(P3.prog);
    if (div) for (const k of QA) div.vertexAttribDivisorANGLE(k, 0);
    gl.bindTexture(gl.TEXTURE_2D, number);
    gl.enable(gl.DEPTH_TEST);
    gl.uniform4f(U.goo, ...goo); gl.uniform4f(U.box, ...box);
    gl.uniform2f(U.rot, Math.cos(turn), Math.sin(turn)); gl.uniform4f(U.body, tall, wide, lean, phase);
    gl.uniform3f(U.eyes, blink, look[0], look[1]); gl.uniform3f(U.fade, alpha, ink, 1); gl.uniform1f(U.hull, 2.1);
    gl.bindBuffer(gl.ARRAY_BUFFER, m.vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib);
    arrays(A3.map(([k]) => k));
    for (const [loc, size, off] of A3) if (loc >= 0) gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 48, off);
    // Contorno de desenho animado: o corpo um pouco maior, só por trás, e depois o de verdade por cima.
    gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT);
    gl.drawElements(gl.TRIANGLES, m.shell, gl.UNSIGNED_SHORT, 0);
    gl.disable(gl.CULL_FACE);
    gl.uniform3f(U.fade, alpha, ink, 0); gl.uniform1f(U.hull, 0);
    gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0);
    gl.disable(gl.DEPTH_TEST);
  }

  // ---------- fotos ----------
  const Q = solo ? null : link(QVS, QFS, ["view", "cell", "slice"]), QA = Q ? ["a", "b", "c", "d"].map(Q.a) : [], div = Q && gl.getExtension("ANGLE_instanced_arrays");
  const data = new Float32Array(MOST * FLOATS);
  let count = 0, atlas = null, booth = null, grid, cells, bag;
  if (Q) {
    const v = [], e = [];
    for (let y = 0; y <= GY; y++) for (let x = 0; x <= GX; x++) v.push(x / GX, y / GY);
    for (let y = 0; y < GY; y++) for (let x = 0; x < GX; x++) { const k = y * (GX + 1) + x; e.push(k, k + 1, k + GX + 1, k + GX + 1, k + 1, k + GX + 2); }
    grid = buffer(gl.ARRAY_BUFFER, new Float32Array(v)); cells = buffer(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(e));
    bag = buffer(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  }
  const quads = GX * GY * 6;
  /** Desenha tudo o que está em `data` de uma vez. */
  function flush(tex, w, h, cell) {
    if (!count) return;
    gl.useProgram(Q.prog);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform2f(Q.u.view, w, h); gl.uniform4f(Q.u.cell, ...cell, 0); gl.uniform1f(Q.u.slice, cell[1]);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, cells);
    const g = Q.a("g");
    arrays(div ? [g, ...QA] : [g]);
    gl.bindBuffer(gl.ARRAY_BUFFER, grid); gl.vertexAttribPointer(g, 2, gl.FLOAT, false, 0, 0);
    if (div) {
      div.vertexAttribDivisorANGLE(g, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, bag); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(0, count * FLOATS));
      QA.forEach((k, i) => { gl.vertexAttribPointer(k, 4, gl.FLOAT, false, FLOATS * 4, i * 16); div.vertexAttribDivisorANGLE(k, 1); });
      div.drawElementsInstancedANGLE(gl.TRIANGLES, quads, gl.UNSIGNED_SHORT, 0, count);
    } else for (let i = 0; i < count; i++) {
      QA.forEach((k, j) => gl.vertexAttrib4fv(k, data.subarray(i * FLOATS + j * 4, i * FLOATS + j * 4 + 4)));
      gl.drawElements(gl.TRIANGLES, quads, gl.UNSIGNED_SHORT, 0);
    }
    count = 0;
  }
  function add(x, y, s, tall, wide, lean, phase, goo, ripple, sag, c0, c1, blend, alpha, dim, motor) {
    if (count >= MOST) return;
    data.set([x, y, s, tall, wide, lean, phase, goo, ripple, sag, c0, c1, blend, alpha, dim, motor], count++ * FLOATS);
  }
  const target = (tex, depth, w, h) => {
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    if (depth) {
      const rb = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
    }
    return fb;
  };
  const wipe = (bits) => { gl.clearColor(0, 0, 0, 0); gl.clear(bits); };
  const COLOR = gl.COLOR_BUFFER_BIT, BOTH = COLOR | gl.DEPTH_BUFFER_BIT;
  /** Desenha o modelo no estúdio, no dobro do tamanho, para reduzir depois com bordas lisas. */
  function pose3d(p, w, h, wideBox, highBox, feet) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, booth.fb);
    gl.viewport(0, 0, w, h);
    gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, w, h);
    wipe(BOTH);
    solid(p, [0, (feet / highBox) * 2 - 1, 2 / wideBox, 2 / highBox]);
    gl.disable(gl.SCISSOR_TEST);
  }

  return {
    get lost() { return gl.isContextLost(); },
    get ready() { return Boolean(atlas?.done); },
    maxDpr: 2,
    /** Tira as fotos aos poucos, sem prender a tela. `size` = lado do atlas em pixels. */
    async bake(size, pause, lens = 1536) {
      const top = gl.getParameter(gl.MAX_TEXTURE_SIZE), side = Math.min(size, top), cw = Math.floor(side / COLS), ch = Math.min(Math.floor(side / ROWS), Math.floor(cw * 1.14));
      lens = Math.min(lens, top);
      atlas = { tex: texture(side, side), cell: [COLS, cw / side, ch / side], done: false };
      atlas.fb = target(atlas.tex);
      wipe(COLOR);
      booth = { side: lens, tex: texture(lens, lens) };
      booth.fb = target(booth.tex, true, lens, lens);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error("framebuffer");
      if (gl.getError() === gl.OUT_OF_MEMORY) throw new Error("memória de vídeo");
      for (let i = 0; i < CELLS; i++) {
        const c = Math.floor(i / EACH), { k, mood, shut, side } = SHOTS[i % EACH];
        pose3d({ c, mood, turn: (k / ANGLES) * Math.PI * 2, blink: shut ? 0.1 : 1, look: [side * GAZE[c], 0] }, cw * 2, ch * 2, 100, 114, 10);
        gl.bindFramebuffer(gl.FRAMEBUFFER, atlas.fb);
        gl.viewport((i % COLS) * cw, Math.floor(i / COLS) * ch, cw, ch);
        // A malha cobre 100 x 114 com os pés em 10: preenche a célula inteira.
        add(50, 104, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0);
        flush(booth.tex, 100, 114, [1, (cw * 2) / lens, (ch * 2) / lens]);
        if (i % 8 === 7) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); await pause(); if (gl.isContextLost()) return; }
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      atlas.done = true;
    },
    setNumber(n, dots) {
      gl.bindTexture(gl.TEXTURE_2D, number);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, label(n, dots));
    },
    resize() {
      const dpr = Math.min(devicePixelRatio || 1, this.maxDpr);
      this.w = canvas.clientWidth; this.h = canvas.clientHeight; this.dpr = dpr;
      const w = Math.round(this.w * dpr), h = Math.round(this.h * dpr);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    },
    /** Devolve a memória da tela cheia enquanto ela está fechada. */
    rest() { canvas.width = canvas.height = 1; },
    clear() { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); wipe(solo ? BOTH : COLOR); },
    shadow(x, y, w, alpha) { add(x, y + w * 0.075, w / 100, 0.13, 0.82, 0, 0, 0, 0, 0, 0, 0, 0, -alpha, 1, 0); },
    /** Geleco da multidão, na caixa CSS (x, y, w) que equivale à caixa 100 x 114 do SVG. */
    sprite({ c, mood, gaze = 0, x, y, w, turn, tall, wide, lean, phase, blink, goo, dim = 1 }) {
      const s = w / 100, t = turn / (Math.PI * 2) * ANGLES, base = Math.floor(t), first = c * EACH;
      const r = ((base % ANGLES) + ANGLES) % ANGLES, near = r >= ANGLES / 2 ? r - ANGLES : r, shut = blink < 0.5 ? 1 : 0;
      // As duas fotos vizinhas vêm sempre da mesma série: senão os olhos sairiam em dobro.
      const fits = (m, z, g) => SERIES.find((q) => q[0] === m && q[1] === z && q[2] === g && near >= -q[3] && near < q[3]);
      const row = (shut ? fits(mood, 1, 0) ?? fits(0, 1, 0) : fits(mood, 0, gaze)) ?? (mood ? fits(1, 0, 0) : null);
      const cell = (k) => first + (row ? row.first + k : (r + k - near + ANGLES) % ANGLES);
      add(x + 50 * s, y + 104 * s, s, tall, wide, lean, phase, goo[0], goo[1], goo[2], cell(near), cell(near + 1), t - base, 1, dim, goo[3]);
    },
    /** Manda para a tela tudo o que foi pedido até aqui. */
    paint() { flush(atlas.tex, this.w, this.h, atlas.cell); },
    /** O escolhido: 3D de verdade, desenhado no dobro do tamanho e reduzido, com um clarão atrás. */
    hero(p, glow = 0) {
      const s = p.w / 100, span = 150, px = Math.min(booth.side, Math.max(64, Math.ceil(span * s * this.dpr * 2)));
      pose3d(p, px, px, span, span, 15);
      this.view();
      this.paint();
      if (glow > 0) { const k = s * 2.7; add(p.x + 50 * s, p.y + 58 * s + 47 * k, k, 1, 1.14, 0, 0, 0, 0, 0, 0, 0, 0, 2 + glow, 1, 0); this.paint(); }
      // Malha de 100 x 114 com pés em 10 esticada para cobrir o quadro de 150 x 150 com pés em 15.
      add(p.x + 50 * s, p.y + 104 * s + 15 * s - 10 * s * (150 / 114), s, 150 / 114, 1.5, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0);
      flush(booth.tex, this.w, this.h, [1, px / booth.side, px / booth.side]);
    },
    /** Confere a tela logo depois de pintar: verdadeiro se não há nada desenhado em nenhum destes pontos. */
    blank(points) {
      const px = new Uint8Array(4);
      this.view();
      return points.every(([x, y]) => {
        gl.readPixels(Math.round(x * this.dpr), Math.round((this.h - y) * this.dpr), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        return !px[3];
      });
    },
    view() { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); },
    /** Um modelo 3D direto na tela (usado para gerar as imagens da mesa). */
    draw({ x, y, w, ...p }) {
      const s = w / 100, W = canvas.clientWidth, H2 = canvas.clientHeight;
      gl.clear(gl.DEPTH_BUFFER_BIT);
      solid(p, [((x + 50 * s) / W) * 2 - 1, 1 - ((y + 104 * s) / H2) * 2, (2 * s) / W, (2 * s) / H2]);
    },
    triangles: () => models.map((m) => m.count / 3),
  };
}
