import { LANGS, LANG_NAMES, NAME, T, detect, use } from "./i18n.js";
import { candidates } from "./deduce.js";
import { GOODS, ITEMS, WALLS, cleanLook } from "./gear.js";
import { MOODS, brief, colorOf, dotsOf, guest, jelly, verdict, word } from "./jelly.js";
import { buzz, calm, setBuzz, setCalm } from "./motion.js";
import { careerFacts, endStats, results } from "./stats.js";
import { coin, haul, purse, shopPage, videoRow } from "./shop.js";
import { scribble, setMuted, setVolume, sfx, tock, voice } from "./sound.js";
import { icon } from "./icons.js";
import { Start } from "./start.js";
import { merge } from "./sync.js";
import { TurnScreen, simple } from "./turn.js";
import { Wake } from "./wake.js";
import { Wheel } from "./wheel.js";
import qrcode from "./vendor/qrcode.js";

const $ = (sel, root = document) => root.querySelector(sel);
const app = $("#app"), dlg = $("#dlg");
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// Armazenamento que não quebra em navegação privada restrita.
const memory = {};
// Dentro do app Android: ele guarda uma cópia do que não pode se perder (moedas, perfil) fora do navegador.
const shell = window.GelecosApp, KEPT = ["chave", "passe", "progresso", "nome", "perfil", "idioma", "bloqueados"];
if (shell) try {
  // Aparelho novo ou endereço novo do jogo: a cópia volta.
  if (!localStorage.getItem("gelecos:chave")) for (const key of KEPT) { const kept = shell.kept(key); if (kept) localStorage.setItem(`gelecos:${key}`, kept); }
} catch { /* sem armazenamento, segue sem a cópia */ }
const store = {
  get(key) { try { return JSON.parse(localStorage.getItem(`gelecos:${key}`)); } catch { return memory[key] ?? null; } },
  set(key, value) { memory[key] = value; if (KEPT.includes(key)) shell?.keep(key, JSON.stringify(value)); try { localStorage.setItem(`gelecos:${key}`, JSON.stringify(value)); } catch { /* fica só na memória */ } },
  del(key) { delete memory[key]; try { localStorage.removeItem(`gelecos:${key}`); } catch { /* idem */ } },
};
const newToken = () => Array.from(crypto.getRandomValues(new Uint8Array(20)), (b) => b.toString(16).padStart(2, "0")).join("");
const cleanCode = (raw) => String(raw ?? "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4);

// Perfil: a chave secreta identifica a pessoa no servidor, que é quem conta as vitórias.
if (!store.get("chave")) store.set("chave", newToken());
let stats = { wins: 0, games: 0, coins: 0, owned: [], ...store.get("progresso") };
if (!store.get("perfil")) store.set("perfil", { avatar: Math.floor(Math.random() * 5) });
let look = cleanLook(store.get("perfil"), stats.owned);
function setLook(patch) {
  look = cleanLook({ ...look, ...patch }, stats.owned);
  store.set("perfil", look);
  if (S) send("look", { look });
}
/** Guarda a carteira contada pelo servidor. O que a pessoa vestia volta sozinho, se for dela. */
function setStats({ wins, games, coins, owned, career, videos, pass }) {
  stats = { wins, games, coins, owned, career, videos };
  store.set("progresso", stats);
  if (pass) store.set("passe", pass);
  look = cleanLook(store.get("perfil"), owned);
}
/** Fala com o servidor sobre a carteira: só lê, compra `buy` ou credita um vídeo (`video`). */
async function wallet(buy, video) {
  const res = await fetch("/api/perfil", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ profile: store.get("chave"), pass: store.get("passe"), buy, video }) });
  const data = await res.json();
  if (!res.ok) throw new Error(data.err ?? "server");
  setStats(data);
}
const lang = () => document.documentElement.lang.slice(0, 2);
const identity = () => ({ profile: store.get("chave"), pass: store.get("passe"), look: store.get("perfil"), slim: true, hey: true, clock: store.get("relogio"), mode: store.get("modo") ?? "mixed", mute: blocked().map((b) => b.tag) });
/** Pessoas que bloqueei nas salas públicas: [{ tag, name }]. A lista fica neste aparelho. */
const blocked = () => store.get("bloqueados") ?? [];

// Segue o idioma do aparelho; a escolha manual, se houver, tem prioridade.
function setLang(lang) {
  use(lang);
  document.documentElement.lang = { pt: "pt-BR" }[lang] ?? lang;
  setTitle();
}

let S = null;            // último estado recebido do servidor
let code = cleanCode(new URLSearchParams(location.search).get("sala"));
let pick = null;         // dica sendo montada: { n, by, cmp }
let told = "";            // partida cujos riscos já foram contados ao servidor
let openTimer = 0;
let calling = false;      // apertou o botão da faixa e a multidão está chegando
let training = false;     // sala de treino: chama um bot e começa sozinha
let heldUp = false;       // a multidão espera a janela de declarar fechar
let flying = 0;           // número voando para o centro: o lugar dele fica vazio até chegar
let shownLog = 0;        // última jogada já anunciada
let muted = store.get("mudo") ?? false, volume = store.get("volume") ?? 100;
setMuted(muted);
setVolume(volume / 100);
const turn = new TurnScreen($("#turn"), app, pickFromCrowd), wheel = new Wheel($("#wheel"), app);
const power = new Wake($("#wake"), app, awake, () => !wanted || Boolean(S));
let dueAt = 0;            // fim do prazo atual, no relógio deste aparelho
let screen = "inicio";    // antes de entrar numa sala: inicio, salas ou perfil
const start = new Start($("#start"));
let gain = null;          // moedas desta partida: { play, win, beat }
let openRooms = null;     // lista de salas públicas

// ================= conexão =================
let lastHey = 0; // na minha vez o servidor chama a cada 3 s: silêncio quer dizer que a ligação morreu
let ws = null, wanted = null, retry = 0, retryTimer = 0, pingTimer = 0, hiddenTimer = 0, busy = false, seated = false, lastPong = 0;

function connect() {
  clearTimeout(retryTimer);
  if (!wanted || (ws && ws.readyState < 2)) return;
  seated = false;
  const sock = ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws`);
  const giveUp = setTimeout(() => sock.close(), S ? 8000 : 25_000); // no meio do jogo o servidor está acordado: tenta de novo mais cedo
  lastHey = 0;
  sock.onopen = () => {
    clearTimeout(giveUp);
    lastPong = Date.now();
    sock.send(JSON.stringify(wanted));
    clearInterval(pingTimer);
    pingTimer = setInterval(() => {
      if (sock.readyState !== 1) return;
      if (!document.hidden && Date.now() - lastPong > 60_000) return drop(sock);
      sock.send('{"t":"ping"}');
    }, 25_000);
  };
  sock.onmessage = (e) => {
    if (sock !== ws) return;
    lastPong = Date.now();
    const msg = JSON.parse(e.data);
    if (msg.t === "hey") { lastHey = Date.now(); sock.send('{"t":"ping"}'); } // o servidor quer saber se ainda estou aqui
    else if (msg.t !== "pong") receive(msg);
  };
  sock.onclose = (e) => {
    clearTimeout(giveUp);
    if (sock !== ws) return;
    ws = null;
    busy = false;
    clearInterval(pingTimer);
    if (!wanted) return;
    if (e.code === 4000) return net(T.rested, true);
    if (document.hidden) return;
    power.check(S ? 5000 : 2300);
    net(retry || !S ? T.connecting : T.reconnecting);
    retryTimer = setTimeout(connect, e.code === 1012 ? 200 : Math.min(8000, 500 * 2 ** retry++));
  };
}
// Conexão que morreu calada: não espera o navegador perceber.
function drop(sock) {
  if (sock !== ws) return;
  sock.onclose({ code: 1006 });
  sock.close();
}

function net(text, button) {
  const box = $("#net");
  box.hidden = !text;
  box.innerHTML = text ? `<span>${text}</span>${button ? `<button class="btn small" data-do="wake">${T.backToGame}</button>` : ""}` : "";
}
function wake() { retry = 0; net(T.connecting); connect(); }

function enter(msg) {
  wanted = msg;
  busy = true;
  net(T.entering);
  if (ws?.readyState === 1) ws.send(JSON.stringify(msg));
  else { connect(); setTimeout(() => { if (busy && ws?.readyState !== 1) power.check(100); }, 2300); }
}
function send(a, args = {}) {
  if (ws?.readyState !== 1) return toast(T.noConn);
  ws.send(JSON.stringify({ t: "act", a, args }));
}

document.addEventListener("visibilitychange", () => {
  clearTimeout(hiddenTimer);
  // Aba esquecida no bolso se desliga sozinha, e volta quando a pessoa volta.
  if (document.hidden) hiddenTimer = setTimeout(() => ws?.close(), 3 * 60_000);
  else if (wanted && !ws) wake();
  else if (!ws) power.check();
  else if (ws?.readyState === 1) {
    probe(5000);
  }
});
/** A ligação ainda responde? Se não, troca por outra na hora. */
function probe(ms) {
  const sock = ws, at = Date.now();
  sock.send('{"t":"ping"}');
  setTimeout(() => { if (lastPong < at) drop(sock); }, ms);
}
addEventListener("online", () => { if (wanted && ws?.readyState === 1) probe(1500); else if (wanted) { const stuck = ws; ws = null; stuck?.close(); wake(); } }); // uma tentativa feita sem sinal não segura a nova
setInterval(() => {
  if (!S || !myTurn() || ws?.readyState !== 1) lastHey = 0;
  else if (lastHey && !document.hidden && Date.now() - lastHey > 7000) { lastHey = 0; drop(ws); }
}, 1000);

let base; // último estado completo recebido nesta conexão
function receive(msg) {
  if (msg.t === "hello") {
    base = undefined;
    turn.cancel(); // se a escolha se perdeu na queda, dá para tocar de novo
    code = msg.code;
    store.set(`sala:${code}`, wanted.token);
    store.set("ultima", code);
    wanted = { t: "resume", code, token: wanted.token, ...identity() };
    history.replaceState(null, "", msg.open ? location.pathname : `?sala=${code}`); // sala pública não mostra código nem no endereço
    retry = 0;
    busy = false;
    seated = true;
    net("");
    setStats(msg);
    wanted.pass = store.get("passe");
    // Devolve ao servidor as linhas do diário (só jogadas, sem nomes) que ele possa ter esquecido ao dormir.
    if (!receive.told && store.get("diario")?.length) ws.send(JSON.stringify({ t: "diario", list: store.get("diario") }));
    receive.told = true;
  } else if (msg.t === "diario") {
    store.set("diario", [...(store.get("diario") ?? []), msg.d].slice(-16));
  } else if (msg.t === "me") {
    setStats(msg);
    if (wanted) wanted.pass = msg.pass;
    if (msg.gain) { gain = msg.gain; if (dlg.open && ["fim", "lugar"].includes(dlg.dataset.kind)) payday(); }
  } else if (msg.t === "state") {
    if ("due" in msg.d) dueAt = msg.d.due ? Date.now() + msg.d.due - (msg.now ?? Date.now()) : 0;
    base = merge(base, msg.d);
    base.players = base.players.map((p, i) => (p.name ? p : { ...p, name: T.hiddenName(i + 1) })); // nome escondido: pessoa bloqueada
    update(base);
  } else if (msg.t === "blocked") {
    store.set("bloqueados", [...blocked().filter((b) => b.tag !== msg.tag), { tag: msg.tag, name: msg.name }].slice(-40));
    if (wanted) wanted.mute = blocked().map((b) => b.tag);
    toast(msg.told ? T.reported : T.blockedNow);
  } else if (msg.t === "bye") {
    lost();
  } else if (msg.t === "err") {
    net("");
    turn.cancel();
    const wasResume = wanted?.t === "resume";
    if (msg.code === "gone" && wasResume) { lost(); if (!orphan) toast(T.err[msg.key] ?? T.err.server); }
    else if (wasResume && !seated) ws?.close(); // falha passageira: tenta de novo
    else {
      if (wanted && !wasResume) { wanted = null; busy = false; ws?.close(); }
      toast(T.err[msg.key] ?? T.err.server);
      refreshRooms();
    }
  }
}

/** A sala acabou para mim, mas o resultado está na tela: ele fica até a pessoa sair. */
let exiting = false, orphan = false, later = null;
function lost() {
  if (S?.phase !== "over" || exiting) return goHome();
  store.del(`sala:${code}`); store.del("ultima");
  orphan = true; wanted = null; busy = false;
  net(""); ws?.close();
}
/** Sair do fim de partida: sem perguntas (não há o que perder), direto para a primeira tela. */
function exitRoom() {
  exiting = true;
  if (orphan || ws?.readyState !== 1) return goHome();
  send("leave");
  setTimeout(() => { if (exiting) goHome(); }, 1500);
}

function goHome() {
  if (code) store.del(`sala:${code}`);
  store.del("ultima");
  wanted = null;
  busy = false;
  S = null;
  pick = null;
  code = "";
  openRooms = null;
  screen = "inicio";
  exiting = orphan = false; later = null;
  if (dlg.open) dlg.close();
  turn.close(true);
  wheel.hide();
  clearTimeout(openTimer);
  history.replaceState(null, "", location.pathname);
  net("");
  ws?.close();
  render();
  refreshRooms();
}

// ================= estado =================
const me = () => S.players.find((p) => p.id === S.me);
const who = (id) => S.players.find((p) => p.id === id);
const name = (id) => (id === S.me ? T.you : esc(who(id)?.name ?? T.someone));
const setTitle = () => { document.title = S && myTurn() ? T.yourTurnTitle : T.title; };
const myTurn = () => S.phase === "play" && S.turnId === S.me;
/** Na preparação: o que eu já peguei nesta etapa, ou null se não é hora de eu escolher. */
const mySet = () => (S.phase !== "pick" || me().left ? null : S.step === "own" ? me().tiles : S.step === "middle" && S.pickerId === S.me ? S.table.map((n) => ({ c: colorOf(n), n })) : null);
/** Ainda disputa: não errou, não saiu, não se classificou e não parou na votação. */
const alive = (p) => !p.out && !p.left && !p.place && !p.done;
const canPlay = () => S.phase === "play" && alive(me());
const canVote = () => canPlay() && S.step === "vote" && !(S.me in S.votes);
/** Quem já garantiu as moedas pode sair sem perder nada. */
const safe = () => Boolean(me().earned?.play);

/** No fim da partida, conta num canto quem saiu e quem já quer outra. */
function comings(prev, next) {
  for (const p of prev.players) {
    if (p.bot || p.left || p.gone || p.id === S.me) continue;
    const now = next.players.find((q) => q.id === p.id);
    if (!now || now.gone) corner(T.leftRoom(esc(p.name)));
    else if (next.phase === "lobby" && !now.away && (prev.phase === "over" || p.away)) corner(T.wantsMore(esc(p.name)));
  }
}

function update(next) {
  const before = S;
  if (before?.phase === "over" && before.code === next.code) {
    comings(later ?? before, next);
    // Alguém pediu outra partida: eu continuo no meu resultado até apertar "Mais uma!".
    if (next.phase === "lobby" && next.players.find((p) => p.id === next.me)?.away) return void (later = next);
  }
  later = null;
  S = next;
  if (S.phase === "lobby" && me().away) send("again"); // recarregou a página: já não está no resultado
  if (!before || before.game !== S.game || before.phase !== S.phase) {
    pick = null;
    if (before && dlg.open && (S.phase === "pick" || !["regras", "tutorial"].includes(dlg.dataset.kind))) dlg.close();
    if (!before || before.phase !== S.phase) scrollTo(0, 0);
    if (!before || before.game !== S.game) shownLog = before ? 0 : S.log.at(-1)?.id ?? 0;
  }
  if (pick && (!myTurn() || S.step !== "ask" || !S.table.includes(pick.n))) pick = null;
  if (["lobby", "pick"].includes(S.phase)) gain = null;
  if (S.phase === "pick") return prepare(before);
  wheel.hide();
  intro();
  const landed = S.lastRevealed, choosing = myTurn() && S.step === "reveal";
  if (turn.isOpen && myTurn() && S.step === "ask" && landed && !turn.busy) land(landed);
  else if (turn.isOpen && !turn.busy && !choosing) turn.close();
  render();
  // Chegou a vez: só a faixa avisa, e a pessoa segue riscando. A multidão vem quando ela aperta o botão ou acabam os 30 segundos.
  const was = before && before.game === S.game && before.turnId === S.me && before.step === "reveal" && before.called;
  if (choosing && S.called && !was && !turn.isOpen && !calling && callCrowd()) DO.openturn();
  if (training && S.phase === "lobby" && S.hostId === S.me) {
    if (S.players.length < 2) send("bots", { total: 2, level: "facil" }); else { training = false; send("start"); }
    return;
  }
  if (S.phase === "lobby" && !before) offerTutorial(); // quem chegou direto por um convite
  for (const entry of S.log) if (entry.id > shownLog) announce(entry);
  shownLog = S.log.at(-1)?.id ?? 0;
  if (myTurn() && !(before && before.turnId === S.me && before.phase === "play")) {
    sfx("turn"); voice(look.avatar, "yes", 0.1, 0.45);
    buzz(90);
  }
  setTitle();
  // Votação: a pergunta abre para quem ainda disputa, e some quando a mesa decide.
  if (canVote() && !(before?.step === "vote" && before.game === S.game)) setTimeout(openVote, before ? 500 : 0);
  if (dlg.open && dlg.dataset.kind === "voto" && !canVote()) dlg.close();
  if (dlg.open && ["declarar", "pronto", "palpite"].includes(dlg.dataset.kind) && !canPlay()) dlg.close();
  if (S.phase === "play" && before?.phase === "play" && me().place && !me().left && !before.players.find((p) => p.id === S.me)?.place) setTimeout(openPlace, 900);
  if (S.phase === "over") {
    if (me().tally?.x === null && told !== `${S.code}${S.game}`) { told = `${S.code}${S.game}`; send("tally", { x: notes().k }); }
    if (before && before.phase !== "over") setTimeout(openEnd, 700);
    else if (dlg.open && dlg.dataset.kind === "fim") put("#stats", endStats(S));
  }
}

/** Fecha janelas que tapariam a multidão com o tempo correndo; quem está declarando não é interrompido: ela vem depois. */
function callCrowd() {
  heldUp = dlg.open && ["declarar", "pronto"].includes(dlg.dataset.kind);
  if (heldUp) return false;
  if (dlg.open) dlg.close();
  return true;
}
/**
 * A faixa do alto diz de quem é a vez, o que falta fazer e quanto tempo resta. Está sempre no mesmo lugar e com a
 * mesma altura: quando chega a minha vez, nada na tela sai de baixo do dedo e nenhum botão fica tapado.
 */
function renderStrip() {
  const box = $("#strip"), on = S.phase === "play", mine = myTurn(), phase = ["check", "vote", "final"].includes(S.step) ? S.step : S.step === "ask" ? "clue" : S.called ? "choose" : "think";
  box.hidden = !on && S.phase !== "over";
  if (S.phase === "over") { box.className = "ended"; return put("#strip", `<button class="btn sun" data-do="stats">${T.statsBtn}</button><button class="btn exit" data-do="leave">${T.leave}</button>`); }
  if (!on) return put("#strip", "");
  const lit = mine || (phase === "final" && canPlay()) || canVote();
  box.className = `${lit ? "mine" : ""} ${["check", "vote", "final"].includes(phase) ? `all-${phase}` : phase}`;
  const say = (big, small, btn = "") => put("#strip", `<span class="clock" data-clock hidden></span><div role="status"><b>${big}</b><small>${small}</small></div>${btn}<span class="timebar" data-bar hidden><i></i></span>`);
  if (phase === "check") return say(T.checking(name(S.claims[0]), S.claims[0] === S.me), T.checkSub);
  if (phase === "vote") return say(T.voting(S.nextPlace), canPlay() && !canVote() ? T.voteSent : T.voteSub, canVote() ? `<button class="btn sun" data-do="openvote">${T.voteBtn}</button>` : "");
  if (phase === "final") return say(T.finalTitle, T.finalSub, canPlay() ? `<button class="btn sun" data-do="declare">${T.lastCall}</button>` : "");
  if (S.pause) return say(T.pausedFor(name(S.pause.id), S.pause.id === S.me), T.pausedSub);
  const step = { think: 1, choose: 2, clue: 3 }[phase], what = phase !== "clue" ? phase : !pick ? "clue" : pick.cmp ? "compare" : "ask", tips = !store.get("semdicas");
  const shout = !S.due ? { think: T.yourTurn, choose: T.chooseNow, clue: T.clueNow }[phase] : phase === "think" ? T.hurry[(S.log.at(-1)?.id ?? 0) % T.hurry.length] : phase === "choose" ? T.chooseNow : T.clueNow;
  put("#strip", `<span class="clock" data-clock hidden></span><div role="status">${mine
    ? `<b><i class="step">${step}/3</i>${shout}</b><small>${T.hurrySub[what]}</small>${phase === "clue" ? `<b class="rush">${T.clueLate}</b>` : ""}`
    : `<b>${T.turnOf(name(S.turnId))}</b><small>${T.doing[phase]}${tips && canPlay() ? ` ${T.meanwhile}` : ""}</small>`}</div>${mine && phase !== "clue" ? `<button class="btn sun" data-do="openturn">${T.goPick}</button>` : ""}<span class="timebar" data-bar hidden><i></i></span>`);
}
/** Título com uma cor por letra. */
const fun = (text) => `<span class="fun" aria-label="${text}">${text.split(" ").map((w) => `<span aria-hidden="true">${[...w].map((ch) => `<b>${ch}</b>`).join("")}</span>`).join(" ")}</span>`;
/** Preparação: roleta, alguém pega as 5 do meio, cada um pega as suas, outra roleta. */
function prepare(before) {
  shownLog = S.log.at(-1)?.id ?? 0;
  const key = `${S.code}:${S.game}:${S.step}`, mine = mySet();
  render();
  setTitle();
  if (S.spin) {
    clearTimeout(openTimer);
    turn.close(true);
    if (dlg.open) dlg.close();
    const you = S.spin.to === S.me, first = S.step === "wheel1", p = name(S.spin.to), early = dueAt - Date.now() - S.spin.ms;
    if (first && early > 900) intro(early);
    return wheel.show(key + S.spin.to, { list: S.players.filter((q) => !q.left), spin: S.spin, left: dueAt - Date.now(), title: first ? T.wheelMiddle : T.wheelStart, result: first ? T.wheelMiddleWho(p, you) : T.logStart(p, you) });
  }
  wheel.hide();
  intro();
  if (turn.isOpen && turn.key !== key) turn.close(true);
  if (!mine || mine.length === 5) {
    clearTimeout(openTimer);
    if (turn.isOpen) openTimer = setTimeout(() => { if (turn.key === key) turn.close(); }, 750); // deixa o último pousar
  } else if (turn.isOpen) turn.update(S.supply, mine);
  else if (!before || before.step !== S.step || before.game !== S.game) {
    clearTimeout(openTimer);
    openTimer = setTimeout(openDraft, 350);
  }
}
/** Abertura da partida: os jogadores pulam para o palco enquanto a roleta se arma atrás. Sem `ms`, some. */
function intro(ms = 0) {
  const box = $("#intro"), key = `${S.code}${S.game}`;
  if (!ms) { if (!box.hidden) { box.hidden = true; box.innerHTML = ""; } return; }
  if (intro.key === key) return;
  intro.key = key;
  box.innerHTML = `<div class="show"><h2>${fun(T.introTitle)}</h2><div class="cast">${S.players.filter((p) => !p.left).map((p, i) => `<figure style="--i:${i}">${jelly(p.look.avatar, 0, { gear: p.look.gear, label: "", mood: ["feliz", "sapeca", "brilho", "curioso"][i] })}<figcaption>${name(p.id)}</figcaption></figure>`).join("")}</div></div>`;
  box.className = "";
  box.hidden = false;
  sfx("begin");
  S.players.forEach((p, i) => voice(p.look.avatar, "pick", 0.09, 0.25 + i * 0.22));
  setTimeout(() => { box.className = "bye"; }, ms - 260);
  setTimeout(() => { if (S) intro(); }, ms);
}
function openDraft() {
  const mine = S && mySet();
  if (!mine || mine.length === 5 || !callCrowd()) return;
  const own = S.step === "own";
  turn.open(S.supply, { key: `${S.code}:${S.game}:${S.step}`, draft: { have: mine, title: own ? T.draftOwn : T.draftMiddle, say: own ? T.draftOwnSay : T.draftMiddleSay } })
    .then(() => { const now = S && mySet(); if (now) turn.update(S.supply, now); });
}

// ---------- relógio ----------
/** Mostra os segundos em todo lugar que tem relógio. Nos últimos 5 ele pulsa; só quem está escolhendo ouve. */
let shownLeft = -1;
function clock() {
  if (!turn.isOpen) document.body.classList.remove("under"); // a mesa nunca fica escondida sem a multidão na frente
  const mine = S && (myTurn() || canVote() || (S.step === "final" && canPlay()) || (mySet()?.length ?? 5) < 5), max = (S?.span ?? 0) / 1000 || 30, on = S && dueAt && !S.spin, ms = S?.pause ? S.pause.left : dueAt - Date.now(), left = on ? Math.min(max, Math.max(0, Math.ceil(ms / 1000))) : -1;
  for (const el of document.querySelectorAll("[data-clock]")) {
    if (el._left === left) continue;
    el._left = left;
    el.hidden = left < 0;
    el.textContent = left < 0 ? "" : left > 59 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : left;
    el.classList.toggle("long", left > 59);
    el.style.setProperty("--p", `${(left / max) * 100}%`);
    el.classList.toggle("hurry", left <= 5);
  }
  // A barrinha desliza sem redesenhar nada: só transform.
  for (const el of document.querySelectorAll("[data-bar]")) {
    el.hidden = left < 0;
    el.firstElementChild.style.transform = `scaleX(${on ? Math.min(1, Math.max(0, ms / (max * 1000))).toFixed(3) : 0})`;
    el.classList.toggle("hurry", left <= 5);
  }
  if (left === shownLeft) return;
  shownLeft = left;
  // Na dica o aviso começa antes: 15 segundos dão para decidir.
  const rush = S?.phase === "play" && left >= 0 && left <= (S.step === "ask" ? Math.min(15, max / 4) : 5);
  $("#strip")?.classList.toggle("rush", rush);
  if (rush && mine && S.step === "ask" && left === 15) { sfx("late"); buzz([40, 60, 40]); }
  if (mine && left > 0 && left <= 5) { tock(left); if (left === 5) buzz(40); }
}
setInterval(clock, 200);

async function land(n) {
  flying = n;
  const target = () => { const r = $(`#table [data-tile="${n}"] .jelly`)?.getBoundingClientRect(); return r && { x: r.left, y: r.top, w: r.width }; };
  target.area = () => $("#center")?.getBoundingClientRect();
  render();
  $("#center")?.scrollIntoView({ block: "center", behavior: "instant" });
  await turn.reveal(colorOf(n), n, target);
  flying = 0;
  if (S?.phase === "play") render();
}

const show = (sel) => $(sel)?.scrollIntoView({ block: "center", behavior: calm.matches ? "auto" : "smooth" });

function announce(e) {
  const mine = e.p === S.me;
  if (e.t === "reveal" && !mine) voice(colorOf(e.n), "show", 0.1);
  // Leva o olhar para onde a coisa aconteceu, sem roubar a rolagem dos outros.
  if (mine && (e.t === "pos" || e.t === "cmp")) show("#mine");
  const face = who(e.p)?.look.avatar ?? 0;
  if (e.t === "pos") { sfx("place"); voice(colorOf(e.n), "poke", 0.12, 0.12); }
  if (e.t === "cmp") { sfx(e.same ? "same" : "differ"); voice(e.c, e.same ? "yes" : "no", 0.14, 0.15); }
  if (e.t === "wrong") { sfx("wrong"); voice(face, "lose", 0.15, 0.1); toast(T.toastWrong(name(e.p), mine)); }
  if (e.t === "left") toast(T.toastLeft(name(e.p), mine));
  if (e.t === "late") { toast(T.logLate(`<b>${name(e.p)}</b>`, mine)); if (mine) { sfx("late"); voice(look.avatar, "no", 0.14, 0.3); } }
  if (e.t === "win" && e.place > 1) {
    if (S.players.length > 2 && !mine) toast(describe(e));
    if (mine && S.players.length > 2) { sfx("right"); voice(look.avatar, "yes", 0.13, 0.4); }
  } else if (e.t === "win" && me().place === 1 && !mine) return; // empate: cada um ouve só a própria vitória
  else if (e.t === "win" && !me().left) {
    const exact = mine && e.reason === "exact";
    if (S.phase === "play" && !mine) toast(describe(e));
    if (exact) sfx("right");
    setTimeout(() => sfx(mine ? "win" : "lose"), exact ? 620 : 0);
    voice(look.avatar, mine ? "win" : "lose", 0.13, exact ? 0.75 : 0.25);
  }
}

function describe(e) {
  const mine = e.p === S.me, p = `<b>${name(e.p)}</b>`;
  if (e.t === "start") return T.logStart(p, mine);
  if (e.t === "reveal") return (e.auto ? T.logAuto : T.logReveal)(p, mine, word(e.n));
  if (e.t === "pos") return T.logPos(p, mine, word(e.n), `<b>${T.place(e.slot)}</b>`);
  if (e.t === "cmp") return T.logCmp(p, mine, word(e.n), e.slot + 1, T.colors[e.c], `<b class="${e.same ? "yes" : "no"}">${e.same ? T.yes : T.no}</b>`);
  if (e.t === "wrong") return T.logWrong(p, mine, e.nums.join(", "), (w) => `<b class="no">${w}</b>`);
  if (e.t === "left") return T.toastLeft(p, mine);
  if (e.t === "late") return T.logLate(p, mine);
  if (e.t === "skip") return T.logSkip(p, mine);
  if (e.t === "win") return e.place > 1 ? T.tookPlace(p, mine, e.place, e.tie) : e.tie ? T.wonTie(p, mine) : T.logWin(p, mine);
  if (e.t === "end") return T.endWhy[e.reason] ?? T.ended;
  return "";
}

// ================= prancheta (só neste aparelho) =================
const notesKey = () => `notas:${S.code}:${S.game}:${S.me}`;
function notes() {
  const n = store.get(notesKey());
  return { x: Array.isArray(n?.x) ? n.x : [], s: Array.isArray(n?.s) ? n.s : [], a: Array.isArray(n?.a) ? n.a : [], box: Array.isArray(n?.box) ? n.box : [0, 0, 0, 0, 0], k: n?.k ?? 0 }; // x = riscados à mão, s = pelo Auto-riscar, a = os que ele já tratou, k = quantas vezes riscou
}
const saveNotes = (n) => { if (S?.phase === "over") return; store.set(notesKey(), n); if (S && S.phase !== "lobby") { renderMine(); } };
/** Tudo o que está à vista na mesa e portanto não pode ser meu. */
function visibleNumbers() {
  const seen = [...S.table];
  for (const p of S.players) {
    if (p.id !== S.me) for (const t of p.tiles) seen.push(t.n);
    for (const list of p.slots) seen.push(...list);
    for (const list of p.cmp) for (const h of list) seen.push(h.n);
  }
  return [...new Set(seen)];
}

/** Auto-riscar ligado: risca o que está à vista, uma vez cada número. Se a pessoa desmarcar um deles, ele fica desmarcado. */
const autoOn = () => Boolean(store.get("autoriscar"));
function crossVisible(n) {
  if (!autoOn() || !(S.phase === "pick" || canPlay())) return n;
  const fresh = visibleNumbers().filter((v) => !n.a.includes(v));
  if (!fresh.length) return n;
  const marks = fresh.filter((v) => !n.x.includes(v) && !n.s.includes(v));
  n.a = [...n.a, ...fresh]; n.s = [...n.s, ...marks]; n.k += marks.length;
  store.set(notesKey(), n);
  return n;
}

// ================= telas =================
// Só troca o HTML do pedaço que mudou, para as animações não recomeçarem à toa.
function put(sel, html) {
  const el = $(sel);
  if (el && el._html !== html) { el._html = html; el.innerHTML = html; }
}
function frame(kind, html) {
  const view = `${kind}:${document.documentElement.lang}`;
  if (app.dataset.view === view) return;
  app.dataset.view = view;
  app.innerHTML = html;
}

function render() {
  if (start.isOpen) start.paint(gearBtn());
  if (!S) return code.length === 4 || (!store.get("nome") && screen !== "perfil") ? renderWelcome() : ({ salas: renderRooms, perfil: renderProfile }[screen] ?? renderPlay)();
  if (S.phase === "lobby") return renderLobby();
  renderGame();
}

const langs = () => `<div class="langs" role="group" aria-label="${T.langLabel}">${Object.keys(LANGS).map((l) => `<button type="button" data-do="lang" data-lang="${l}" lang="${l}" aria-pressed="${T === LANGS[l]}">${LANG_NAMES[l]}</button>`).join("")}</div>`;

const badge = (p) => (p.bot ? `<span class="rookie bot">${icon("bot")} Bot</span>` : p.look.rookie ? '<span class="rookie">Rookie</span>' : "");
const brand = () => `<h1 class="brand" aria-label="${NAME}"><span aria-hidden="true">${[..."GELEC"].map((ch) => `<b>${ch}</b>`).join("")}<b class="o"></b><b>5</b></span></h1>`;
const logo = () => `<span class="logo" role="img" aria-label="${NAME}">${[...NAME].map((ch) => `<b aria-hidden="true">${ch}</b>`).join("")}</span>`;
const purseBtn = () => `<button type="button" class="pursebtn" data-do="shop" aria-label="${T.openShop}. ${T.coins(stats.coins)}">${coin()}<b>${stats.coins}</b></button>`;
const portrait = (l) => `<span class="ava">${jelly(l.avatar, 0, { gear: l.gear, label: "" })}</span>`;
const muteBtn = () => `<button type="button" class="icon mute" data-do="mute" aria-label="${muted ? T.soundOff : T.soundOn}" title="${muted ? T.soundOff : T.soundOn}"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/>${muted ? '<path d="M16 9.5l5 5M21 9.5l-5 5"/>' : '<path d="M15.5 9a4 4 0 0 1 0 6M18.3 6.5a8 8 0 0 1 0 11"/>'}</svg></button>`;
const rookieSwitch = () => {
  const stuck = ["pick", "play", "over"].includes(S?.phase) || (S && S.mode !== "mixed"), on = stuck ? me().look.rookie : look.rookie;
  return `<label class="switch"><input type="checkbox" data-rookie ${on ? "checked" : ""} ${stuck ? "disabled" : ""}><span><b>${T.rookie}</b><small>${T.rookieInfo}${stuck && S.phase !== "lobby" ? ` ${T.rookieLocked}` : ""}</small></span></label>`;
};
/** Convite para a loja, com o saldo. */
const shopBar = () => `<button type="button" class="prize" data-do="shop">${coin()}<span><b>${T.coins(stats.coins)}</b><small>${T.howEarn}</small></span><em>${T.shop}</em></button>`;
const banner = (tag, inner = "") => `<${tag} class="banner w-${look.wall} ${GOODS.get(look.wall)?.bling ? "bling" : ""}"><span class="hero">${jelly(look.avatar, 0, { gear: look.gear, label: "" })}</span><span class="plate"><b id="plate">${esc(store.get("nome") ?? "") || "…"}</b><small>${T.record(stats.wins, stats.games)}</small></span>${inner}</${tag}>`;
const gearBtn = () => `<button type="button" class="icon lines" data-do="settings" aria-label="${T.settings}" title="${T.settings}"><i></i><i></i><i></i></button>`;

const NAV = {
  inicio: ["tabPlay", "tabto", '<path d="M8 5.200c0-1 1.100-1.600 2-1l9.500 6.800c.7.500.7 1.500 0 2L10 19.800c-.9.600-2 0-2-1z"/>'],
  salas: ["tabRooms", "tabto", '<circle cx="12" cy="12" r="9"/><path d="M3.500 12h17M12 3c-5 5.500-5 12.500 0 18M12 3c5 5.500 5 12.500 0 18" fill="none" stroke="#fff" stroke-width="1.700"/>'],
  perfil: ["tabMe", "tabto", '<path d="M4 21c0-10 1-17 8-17s8 7 8 17q-2-1.800-4 0-2-1.800-4 0-2-1.800-4 0-2-1.800-4 0z"/><g fill="#fff"><circle cx="9" cy="11.500" r="2"/><circle cx="15" cy="11.500" r="2"/></g>'],
  loja: ["shop", "shop", '<path d="M4.500 9h15l1 10.500c.1 1-.6 1.500-1.500 1.500H5c-.9 0-1.600-.5-1.500-1.500z"/><path d="M8 11V7.500a4 4 0 0 1 8 0V11" fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round"/>'],
};
const nav = () => `<nav class="nav">${Object.entries(NAV).map(([k, [text, act, icon]]) => `<button type="button" data-do="${act}" data-to="${k}" ${screen === k ? 'aria-current="page"' : ""}><svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">${icon}</svg><span>${T[text]}</span></button>`).join("")}</nav>`;
const homeBar = () => `<header class="bar"><span id="who"></span><span class="sp"></span><span class="mypurse"></span>${gearBtn()}</header>`;
/** O topo das telas fora das salas: quem eu sou (leva ao perfil) e o saldo (leva à loja). */
function putBar() {
  put("#who", `<button type="button" class="whobtn" data-do="tabto" data-to="perfil" aria-label="${T.tabMe}">${portrait(look)}<b>${esc(store.get("nome"))}</b></button>`);
  put(".mypurse", purseBtn());
}
const avatars = () => `<div class="avatars" role="radiogroup" aria-label="${T.chooseAvatar}">${[0, 1, 2, 3, 4].map((c) => `<button type="button" role="radio" data-do="avatar" data-c="${c}" aria-checked="${look.avatar === c}" aria-label="${T.colors[c]}">${jelly(c, 0, { gear: look.gear })}</button>`).join("")}</div>`;
const nameField = () => `<label for="nome">${T.yourName}</label><input id="nome" maxlength="14" autocomplete="nickname" enterkeyhint="go" required placeholder="${T.namePh}" value="${esc(store.get("nome") ?? "")}">`;

/** Primeira visita, ou chegada por convite: só o geleco e o nome. O resto se descobre depois. */
function renderWelcome() {
  const invited = code.length === 4;
  frame(`oi${invited}`, `<section class="home hi"><header class="bar"><span class="sp"></span>${gearBtn()}</header>${brand()}
    <form id="form" class="card" data-kind="perfil"><h2>${T.chooseAvatar}</h2><div id="avatars"></div>${nameField()}
      <button class="btn big">${invited ? T.enterRoom(code) : T.letsGo}</button>${invited ? `<button type="button" class="link" data-do="nocode">${T.goHome}</button>` : ""}</form>
    <p class="hint terms">${T.agree((t) => `<a href="privacidade.html#${lang()}" target="_blank" rel="noopener">${t}</a>`)}</p></section>`);
  put("#avatars", avatars());
}

/** Início: o meu geleco e o que dá para jogar. */
function renderPlay() {
  frame("inicio", `<section class="home main">${homeBar()}${brand()}<div id="stage"></div>
    <div class="ways"><button class="btn big sun" data-do="create">${T.withFriends}<small>${T.friendsSub}</small></button><button class="btn big pinky" data-do="create" data-open="1">${T.newPublic}<small>${T.openSub}</small></button><button class="btn big alt" data-do="train">${T.train}<small>${T.trainSub}</small></button>
      <div class="pair"><button class="btn small" data-do="code">${T.haveCode}</button><button class="btn small" data-do="tutorial">${T.how}</button></div></div></section>${nav()}`);
  putBar();
  put("#stage", banner("div"));
}
const openCode = () => open("codigo", `<h2>${T.haveCode}</h2><form id="form" data-kind="codigo"><input id="codigo" class="code" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCD" aria-label="${T.roomCode}"><button class="btn big">${T.join}</button></form>${closeBtn()}`);

function renderRooms() {
  frame("salas", `<section class="home rooms">${homeBar()}<div class="card"><h2>${T.openRooms}</h2><div id="list" aria-live="polite"></div>
    <button class="btn big sun" data-do="create" data-open="1">${T.newPublic}</button><p class="hint">${T.publicInfo}</p></div></section>${nav()}`);
  putBar();
  put("#list", openRooms === null ? `<p class="hint">${T.looking}</p>` : openRooms.length ? openRooms.map((r) => {
    const from = r.code.charCodeAt(0) + r.code.charCodeAt(1);
    return `<button class="roomcard" data-do="joinroom" data-code="${r.code}" aria-label="${T.seats(r.n)}. ${T.jump}"><span class="crew">${[0, 1, 2, 3].map((i) => `<span class="${i < r.n ? "" : "free"}">${jelly((from + i) % 5, 0, { label: "" })}</span>`).join("")}</span><strong>${r.n}/4</strong><em>${T.jump}</em></button>`;
  }).join("") : `<p class="hint none">${T.noRooms}</p>`);
}

let part = "eu"; // aba do perfil: quem sou, roupas ou fundo
function renderProfile() {
  frame("perfil", `<section class="home me">${homeBar()}<div id="stage"></div><div class="card"><div id="parts"></div><div id="part"></div></div></section>${nav()}`);
  putBar();
  put("#stage", banner("div"));
  put("#parts", `<div class="seg tabs" role="group" aria-label="${T.tabMe}">${[["eu", T.partMe], ["roupa", T.gearTab], ["fundo", T.wallTab]].map(([k, t]) => `<button type="button" data-do="part" data-v="${k}" aria-pressed="${part === k}">${t}</button>`).join("")}</div>`);
  const mine = ITEMS.filter((item) => stats.owned.includes(item.id));
  if (part === "eu") {
    if (!$("#part #nome")) { $("#part")._html = ""; put("#part", `<form id="form" data-kind="nome">${nameField()}</form><div id="avatars"></div><div id="feats"></div><div id="rook"></div>`); }
    put("#avatars", avatars()); put("#feats", stats.career ? careerFacts(stats.career) : ""); put("#rook", rookieSwitch());
  } else if (part === "roupa") put("#part", (mine.length ? `<div class="gear">${mine.map((item) => `<button type="button" data-do="equip" data-id="${item.id}" aria-pressed="${look.gear.includes(item.id)}">${jelly(item.c, 0, { gear: [item.id], label: "" })}<b>${item.name[lang()]}</b></button>`).join("")}</div>` : `<p class="hint">${T.noGear}</p>`) + shopBar());
  else put("#part", `<div class="walls" role="radiogroup" aria-label="${T.wallTitle}">${WALLS.filter((w) => !w.price || stats.owned.includes(w.id)).map((w) => `<button type="button" role="radio" class="wall w-${w.id}" data-do="wall" data-w="${w.id}" aria-checked="${look.wall === w.id}" aria-label="${w.name[lang()]}" title="${w.name[lang()]}"></button>`).join("")}<button type="button" class="wall more" data-do="shop" data-tab="wall" aria-label="${T.openShop}: ${T.wallTab}">${coin()}<b>+</b></button></div><p class="hint">${T.wallInfo}</p>`);
}

// A lista se atualiza sozinha enquanto a pessoa está olhando para ela.
let touched = Date.now();
addEventListener("pointerdown", () => { touched = Date.now(); }, { passive: true });
async function refreshRooms() {
  if (S || busy || power.job || screen !== "salas" || document.hidden || Date.now() - touched > 10 * 60_000) return;
  try {
    const mute = blocked().map((b) => b.tag).join(","), res = await fetch(`/api/salas${mute ? `?b=${mute}` : ""}`);
    if (!res.ok) return void power.check();
    openRooms = await res.json();
    if (!S && screen === "salas" && code.length !== 4) renderRooms();
  } catch { power.check(); }
}
setInterval(refreshRooms, 4000);

const inviteUrl = () => `${location.origin}${location.pathname}?sala=${S.code}`;
function qrSvg(text) {
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  let path = "";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) path += `M${c + 4} ${r + 4}h1v1h-1z`;
  return `<svg class="qr" viewBox="0 0 ${n + 8} ${n + 8}" shape-rendering="crispEdges" role="img" aria-label="${T.qr}"><path fill="#fff" d="M0 0h${n + 8}v${n + 8}H0z"/><path fill="#2a1c4a" d="${path}"/></svg>`;
}
const invite = () => `<div class="invite">${qrSvg(inviteUrl())}<div><p>${T.roomCode}</p><strong class="bigcode">${S.code}</strong>
  <button class="btn small alt" data-do="share">${navigator.share || shell ? T.sendInvite : T.copyLink}</button></div></div>`;

/** Gente de verdade nesta sala pública, fora eu: quem dá para denunciar ou bloquear. */
const strangers = () => (S?.open ? S.players.filter((p) => !p.bot && p.id !== S.me) : []);
const LEVELS = ["facil", "normal", "esperto"];
function renderLobby() {
  frame("lobby", `<section class="lobby"><header class="bar">${logo()}<span class="sp"></span><span class="mypurse">${purseBtn()}</span><button class="pill" data-do="leave">${T.leave}</button>${gearBtn()}</header>
    <div class="side"><h2 id="calling"></h2><div id="inv" class="card"></div></div>
    <div class="side"><h2 id="count"></h2><ul id="people"></ul><div id="go"></div><div id="prize"></div></div></section>`);
  put("#prize", shopBar()); put(".mypurse", purseBtn());
  const host = S.hostId === S.me, n = S.players.length;
  put("#calling", S.open ? T.openRoom : T.invite);
  put("#inv", S.open ? `<p class="kindtag open">${icon("globe")} <b>${T.isPublic}</b> ${T.openInfo}</p>` : `<p class="kindtag">${icon("lock")} <b>${T.isPrivate}</b> ${T.privateInfo}</p>${invite()}<p class="hint">${T.scan}</p>`);
  put("#count", `${T.inRoom(n)}<small>${T.tapWho}</small>`);
  put("#people", S.players.map((p) => `<li class="seat w-${p.look.wall}">${badge(p)}<button type="button" class="visit" data-do="visit" data-id="${p.id}" aria-label="${T.seeStats(esc(p.name))}"><span class="hero">${jelly(p.look.avatar, 0, { gear: p.look.gear, label: "", mood: p.online || p.bot ? "feliz" : "susto" })}</span><span class="who"><b>${esc(p.name)}</b><small>${p.id === S.me ? `${T.youTag} ` : ""}${p.bot ? `${T.levels[S.level]}. ${T.botReady}` : !p.online ? T.offline : p.away ? T.viewing : p.id === S.hostId ? T.madeRoom : T.ready}</small></span></button>
    ${host && p.id !== S.me ? `<button class="icon kick" data-do="kick" data-id="${p.id}" aria-label="${T.removeWho(esc(p.name))}" title="${T.remove}">${icon("close")}</button>` : ""}</li>`).join("") + `<li class="seat free" aria-hidden="true"><b>?</b><small>${T.freeSeat}</small></li>`.repeat(Math.max(0, 4 - n)));
  const humans = S.players.filter((p) => !p.bot).length, slow = S.players.find((p) => p.away && p.online);
  put("#go", (host ? `<div class="bots"><b>${T.botsTitle}</b><div class="seg" role="group" aria-label="${T.botsTitle}">${[0, 2, 3, 4].map((k) => `<button data-do="bots" data-total="${k}" aria-pressed="${(S.fill > humans ? S.fill : 0) === k}" ${k && k <= humans ? "disabled" : ""}>${k ? T.botsTotal(k) : T.botsNone}</button>`).join("")}</div><small>${T.botsInfo}</small>${S.players.some((p) => p.bot) ? `<b>${T.level}</b><div class="seg" role="group" aria-label="${T.level}">${LEVELS.map((k) => `<button data-do="level" data-level="${k}" aria-pressed="${S.level === k}">${T.levels[k]}</button>`).join("")}</div><small>${T.levelInfo[S.level]}</small>` : ""}</div>` : "")
    + `<div class="bots"><b>${T.modeTitle}</b>${host ? `<div class="seg" role="group" aria-label="${T.modeTitle}">${["classic", "mixed", "rookie"].map((k) => `<button data-do="mode" data-mode="${k}" aria-pressed="${S.mode === k}">${T.modes[k]}</button>`).join("")}</div>` : ""}<small>${T.modeInfo[S.mode]}</small>${S.mode === "mixed" ? rookieSwitch() : ""}</div>`
    + (host || !who(S.hostId)?.online
      ? `<button class="btn big sun" data-do="start" ${n < 2 || slow ? "disabled" : ""}>${n < 2 ? T.waitMore : slow ? T.waitView(esc(slow.name)) : T.start}</button>`
      : `<p class="wait">${T.waitHost(name(S.hostId))}</p>`)
    + `<button class="link clocks" data-do="settings">${icon("clock")} ${clockText()}</button>${strangers().length ? `<button class="link" data-do="people">${icon("flag")} ${T.people}</button>` : ""}`);
}

/**
 * Dicas num espaço fixo: quanto mais entram, menores ficam todas, e nada empurra o resto da tela.
 * Cada desenho mede w x h; escolhe quantas por linha deixam tudo maior dentro de W x H pixels.
 */
function shrink(list, draw, [w, h], W, H, label) {
  if (!list.length) return "";
  const fit = (a, b) => list.map((_, i) => ({ cols: i + 1, zoom: Math.min(W / ((i + 1) * a), H / (Math.ceil(list.length / (i + 1)) * b)) })).reduce((x, y) => (y.zoom > x.zoom ? y : x));
  const { cols } = fit(w, h), rows = Math.ceil(list.length / cols);
  return `<svg class="pile" viewBox="0 0 ${cols * w} ${rows * h}" role="img" aria-label="${list.map(label).join("; ")}">${list.map((item, i) => {
    const row = Math.floor(i / cols), inRow = row === rows - 1 ? list.length - row * cols : cols;
    return `<g transform="translate(${((i % cols) + (cols - inRow) / 2) * w} ${row * h})">${draw(item)}</g>`;
  }).join("")}</svg>`;
}
const flatScreen = matchMedia("(orientation: landscape) and (max-height: 559px)");
flatScreen.addEventListener?.("change", () => { if (S) render(); }); // girou o celular: a mesa se redesenha
const saysDots = (h) => `${h.n}, ${T.dots(dotsOf(h.n))}: ${h.same ? T.yes : T.no}`;
const saysPlace = (i) => (n) => `${n}, ${T.dots(dotsOf(n))}: ${T.place(i)}`;

/** O desenho da mesa, escolhido nas Configurações: classico (de fábrica), tela ou colunas. */
const DESKS = ["classico", "tela", "colunas"];
const desk = () => (DESKS.includes(store.get("mesa")) ? store.get("mesa") : "classico");

/** A mesinha dos outros no Clássico: gelecos em cima da estante, dicas em cartões embaixo. */
function bigStand(p) {
  const seats = [], hints = [], wide = [], room = ($("#others")?.clientWidth || 360) / (flatScreen.matches || innerWidth < 640 ? 1 : 2), tall = flatScreen.matches ? 32 : 44;
  const gaps = p.slots.map((l) => (l.length ? 0.6 : 0.26)), unit = room / (5 + gaps.reduce((a, b) => a + b, 0));
  for (let i = 0; i < 6; i++) {
    wide.push(`minmax(0,${gaps[i]}fr)`);
    seats.push("<i></i>");
    hints.push(`<div>${shrink([...p.slots[i]].sort((a, b) => a - b), guest, [46, 53], unit * gaps[i], tall, saysPlace(i))}</div>`);
    if (i === 5) break;
    wide.push("minmax(0,1fr)");
    const t = p.tiles[i];
    seats.push(t ? `<div>${jelly(t.c, t.n, { gear: p.look.gear, cls: p.place === 1 ? "party" : "" })}</div>` : '<i class="hole"></i>');
    hints.push(`<div>${shrink(p.cmp[i], verdict, [52, 66], unit, tall, saysDots)}</div>`);
  }
  const cols = `style="grid-template-columns:${wide.join(" ")}"`;
  return `<article class="stand ${S.turnId === p.id ? "turn" : ""} ${p.out || p.left || p.done ? "gone" : ""}">
    <h3>${portrait(p.look)}<span>${esc(p.name)}</span>${badge(p)}<small>${status(p)}</small>${S.turnId === p.id && S.phase === "play" ? '<span class="clock" data-clock hidden></span>' : ""}</h3>
    <div class="scene w-${p.look.wall}"><div class="seats" ${cols}>${seats.join("")}</div></div>
    <div class="shelf" aria-hidden="true"><b>−</b><b>+</b></div>
    <div class="hints" ${cols}>${hints.join("")}</div></article>`; // o lugar das dicas já existe vazio: a primeira não empurra a prancheta
}

/**
 * A minha fila: os meus 5 gelecos e, entre eles, os que já contaram onde encaixam, todos numa linha só.
 * Debaixo de cada um dos meus: o meu palpite, escrito na tábua, e as respostas sobre os pontinhos dele.
 */
function renderLine(p, n) {
  const target = pick?.cmp, box = n.box, wide = [], row = [], plank = [], mid = [], ready = S.phase !== "pick";
  let at = 0;
  const add = (w, a, b = "") => { wide.push(`minmax(0,${w}fr)`); row.push(`<div>${a}</div>`); plank.push(`<div>${b}</div>`); at += w; };
  for (let i = 0; i < 6; i++) {
    for (const n of [...p.slots[i]].sort((a, b) => a - b)) add(1.12, jelly(colorOf(n), n, { mini: "dots", cls: "guest", label: saysPlace(i)(n) }));
    if (i === 5) break;
    mid.push(at + 0.75);
    const t = p.tiles[i];
    if (!t) { add(1.5, '<i class="hole"></i>'); continue; }
    const c = T.colors[t.c], body = jelly(t.c, t.n, { gear: p.look.gear, mood: t.n ? undefined : MOODS[(i * 2 + S.game) % MOODS.length], cls: p.place === 1 ? "party" : "lively", label: t.n ? undefined : T.mineLabel(i + 1, c) });
    const label = `${T.boxLabel(i + 1, c)}${box[i] ? `: ${box[i]}` : ""}`;
    add(1.5, t.n || !ready ? body : target ? `<button class="tap" data-do="cmp" data-slot="${i}" aria-label="${T.cmpLabel(i + 1, c)}">${body}</button>` : `<button class="tap" data-do="guess" data-i="${i}" aria-label="${label}">${body}</button>`,
      t.n || !ready ? "" : `<button class="tag c${t.c} ${box[i] ? "" : "blank"}" data-do="guess" data-i="${i}" tabindex="-1" aria-hidden="true">${box[i] || "?"}</button>`);
  }
  // Cada pilha de dicas fica centrada no seu geleco e usa também o espaço livre até a metade do caminho para o vizinho.
  const any = p.cmp.some((l) => l.length), cols = `style="grid-template-columns:${wide.join(" ")}"`, room = Math.min(600, ($("#board")?.clientWidth || 360) - 36), tall = flatScreen.matches ? 44 : 68;
  const piles = p.cmp.map((list, i) => {
    const half = Math.min(1.6, mid[i], at - mid[i], i ? (mid[i] - mid[i - 1]) / 2 : 9, i < 4 ? (mid[i + 1] - mid[i]) / 2 : 9);
    return `<div style="left:${((mid[i] - half) / at) * 100}%;width:${((2 * half) / at) * 100}%">${shrink(list, verdict, [52, 66], (2 * half * room) / at, tall, saysDots)}</div>`;
  });
  put("#mine", `<h3>${portrait(p.look)}<span>${T.board}</span>${canPlay() ? `<button class="know" data-do="declare" id="know">${T.shout}</button>` : ""}${badge(p)}<small>${p.out ? T.outSee : ""}</small>${target ? `<button class="pill" data-do="back">${T.back}</button>` : ""}</h3>
    <div class="scene w-${p.look.wall}"><div class="line ${target ? "choose" : ""}" ${cols}>${row.join("")}</div></div>
    <div class="shelf"><b aria-hidden="true">−</b><div class="line" ${cols}>${plank.join("")}</div><b aria-hidden="true">+</b></div>
    <div class="tray">${any ? `<div class="piles">${piles.join("")}</div>` : `<p>${T.cluesHere}</p>`}</div>`);
}

/** Os outros: numa faixa só, nome à esquerda, gelecos em cima e dicas embaixo, para a mesa toda caber na tela. */
function stand(p) {
  const seats = [], hints = [], wide = [], flat = flatScreen.matches, big = !flat && innerWidth >= 900, room = ($("#others")?.clientWidth || 360) / (flat || innerWidth < 640 ? 1 : 2) - (flat ? 48 : 66), tall = big ? 34 : flat ? 20 : 25;
  const gaps = p.slots.map((l) => (l.length ? 0.56 : 0.16)), unit = room / (5 + gaps.reduce((a, b) => a + b, 0));
  for (let i = 0; i < 6; i++) {
    wide.push(`minmax(0,${gaps[i]}fr)`);
    seats.push("<i></i>");
    hints.push(`<div>${shrink([...p.slots[i]].sort((a, b) => a - b), guest, [46, 53], unit * gaps[i], tall, saysPlace(i))}</div>`);
    if (i === 5) break;
    wide.push("minmax(0,1fr)");
    const t = p.tiles[i];
    seats.push(t ? `<div>${jelly(t.c, t.n, { gear: p.look.gear, cls: p.place === 1 ? "party" : "" })}</div>` : '<i class="hole"></i>');
    hints.push(`<div>${shrink(p.cmp[i], brief, [62, 25], unit, tall, saysDots)}</div>`);
  }
  const cols = `style="grid-template-columns:${wide.join(" ")}"`, said = status(p);
  return `<article class="stand ${S.turnId === p.id ? "turn" : ""} ${p.out || p.left || p.done ? "gone" : ""}">
    <h3>${portrait(p.look)}<span${p.name.length > 8 ? ' class="long"' : ""}>${esc(p.name)}</span>${said ? `<small>${said}</small>` : p.bot ? "<small>Bot</small>" : badge(p)}</h3>
    <div class="scene w-${p.look.wall}"><div class="seats" ${cols}>${seats.join("")}</div></div>
    <div class="hints" ${cols}>${hints.join("")}</div></article>`; // o lugar das dicas já existe vazio: a primeira não empurra a prancheta
}

/** A minha prancheta: a fila, a frase do próximo passo, os números e a legenda. Cada pedaço só é trocado se mudou. */
function renderMine() {
  const p = me(), n = crossVisible(notes()), auto = ruledOut();
  if ($("#lanes")) renderLanes(p, n, auto); else renderLine(p, n);
  const say = store.get("semdicas") ? "" : lesson(p, n, auto);
  put("#lesson", say && `<span>${say}</span>`);
  const keys = [["x", T.keyMine], ["s", T.keySeen], ...(p.look.rookie ? [["auto", T.keyRookie]] : [])];
  put("#notes", `${$("#lanes") ? "" : `<div class="grid">${[0, 1, 2, 3, 4].flatMap((c) => Array.from({ length: 12 }, (_, k) => cell(k * 5 + c + 1, n, auto, n.box[p.tiles.findIndex((t) => t.c === c)]))).join("")}</div>`}<p class="legend">${keys.map(([k, text]) => `<span><i class="cell ${k}"></i>${text}</span>`).join("")}</p>
    ${S.phase === "over" ? "" : `<div class="row tools"><button class="autox" data-do="autocross" role="switch" aria-checked="${autoOn()}"><i aria-hidden="true"></i>${T.crossSeen}<em>${autoOn() ? T.on : T.off}</em></button><button class="link" data-do="wipe">${T.clear}</button></div>`}`);
}
/**
 * Colunas e Tela cheia: os 12 números da cor de cada geleco meu, na ordem da fila. As dicas de lugar ficam entre os
 * gelecos; as de pontinhos, debaixo de cada um.
 */
function renderLanes(p, n, auto) {
  const target = pick?.cmp, box = n.box, ready = S.phase !== "pick", unit = Math.min(110, (($("#board")?.clientWidth || 360) - 40) / 5);
  put("#mine", `<h3>${portrait(p.look)}<span>${T.board}</span>${canPlay() ? `<button class="know" data-do="declare" id="know">${T.shout}</button>` : ""}${badge(p)}<small>${p.out ? T.outSee : ""}</small>${target ? `<button class="pill" data-do="back">${T.back}</button>` : ""}</h3>`);
  const lanes = $("#lanes");
  lanes.classList.toggle("choose", Boolean(target));
  $("#wallpaper").className = `w-${p.look.wall}`;
  for (let i = 0; i < 6; i++) {
    $(`#gap${i}`).classList.toggle("has", p.slots[i].length > 0);
    put(`#gap${i}`, [...p.slots[i]].sort((a, b) => a - b).map((v) => `<svg viewBox="0 0 46 53" role="img" aria-label="${saysPlace(i)(v)}">${guest(v)}</svg>`).join(""));
    if (i === 5) break;
    const t = p.tiles[i];
    if (!t) { for (const part of ["top", "hint"]) put(`#${part}${i}`, part === "top" ? '<i class="hole"></i>' : ""); put(`#nums${i}`, '<span class="cell"></span>'.repeat(12)); continue; }
    const c = T.colors[t.c], body = jelly(t.c, t.n, { gear: p.look.gear, mood: t.n ? undefined : MOODS[(i * 2 + S.game) % MOODS.length], cls: p.place === 1 ? "party" : "lively", label: t.n ? undefined : T.mineLabel(i + 1, c) });
    const tag = `<span class="tag c${t.c} ${box[i] ? "" : "blank"}" aria-hidden="true">${box[i] || "?"}</span>`, label = `${T.boxLabel(i + 1, c)}${box[i] ? `: ${box[i]}` : ""}`;
    put(`#top${i}`, `${t.n || !ready ? body : target ? `<button class="tap" data-do="cmp" data-slot="${i}" aria-label="${T.cmpLabel(i + 1, c)}">${body}</button>` : `<button class="tap" data-do="guess" data-i="${i}" aria-label="${label}">${body}${tag}</button>`}`);
    put(`#hint${i}`, shrink(p.cmp[i], brief, [62, 25], unit, flatScreen.matches ? 24 : 27, saysDots));
    put(`#nums${i}`, Array.from({ length: 12 }, (_, k) => cell(k * 5 + t.c + 1, n, auto, box[i])).join(""));
  }
}
/** Quem riscou: x = a própria pessoa, s = o Auto-riscar, auto = o modo Rookie. */
const markOf = (v, n, auto) => (n.x.includes(v) ? "x" : n.s.includes(v) ? "s" : auto(v) ? "auto" : "");
function cell(v, n, auto, guess) {
  const by = markOf(v, n, auto), said = { x: `, ${T.crossed}: ${T.keyMine}`, s: `, ${T.crossed}: ${T.keySeen}`, auto: `, ${T.autoOut}` }[by] ?? "";
  return `<button class="cell c${colorOf(v)} ${by} ${guess === v ? "on" : ""}" data-do="cross" data-n="${v}" ${S.phase === "over" ? "disabled" : ""} aria-pressed="${by === "x" || by === "s"}" aria-label="${v}, ${T.dots(dotsOf(v))}${said}"><b>${v}</b><i>${"•".repeat(dotsOf(v))}</i></button>`;
}
/**
 * O próximo passo na prancheta, em uma frase. Só traduz as dicas que já estão na mesa: o que cada uma manda riscar,
 * da mais nova para a mais velha, até a pessoa ter riscado tudo.
 */
function lesson(p, n, auto) {
  if (S.phase === "pick") return T.tip.build;
  if (!canPlay()) return "";
  const open = (i) => Array.from({ length: 12 }, (_, k) => k * 5 + p.tiles[i].c + 1).filter((v) => !markOf(v, n, auto));
  for (const e of S.log.filter((k) => k.p === S.me && (k.t === "pos" || k.t === "cmp")).reverse()) {
    if (e.t === "pos" && p.tiles.some((_, i) => open(i).some((v) => (i < e.slot ? v >= e.n : v <= e.n)))) return e.slot === 0 ? T.tip.low(e.n) : e.slot === 5 ? T.tip.high(e.n) : T.tip.mid(e.n, e.slot);
    if (e.t === "cmp" && open(e.slot).some((v) => (dotsOf(v) === dotsOf(e.n)) !== e.same)) return (e.same ? T.tip.same : T.tip.differ)(e.n, T.dots(dotsOf(e.n)), T.colors[p.tiles[e.slot].c]);
  }
  if (!autoOn() && visibleNumbers().some((v) => !markOf(v, n, auto))) return T.tip.seen;
  return p.tiles.some((_, i) => open(i).length === 1 && !n.box[i]) ? T.tip.one : n.box.every(Boolean) ? T.tip.sure : T.tip.more;
}

function renderGame() {
  // "Tela cheia": as fileiras de números saem de baixo de cada geleco e ocupam a largura toda. Deitado, fica igual a "Colunas".
  const plan = desk() === "tela" && flatScreen.matches ? "colunas" : desk(), wide = plan === "tela", big = plan === "classico", rows = (i) => `<div class="nums" id="nums${i}"></div>`;
  frame(`game-${plan}`, `<div class="game ${plan}"><div class="head">
    <header class="bar">${logo()}<button class="pill" data-do="invite" id="codepill"></button><span class="sp"></span>${muteBtn()}<button class="pill" data-do="menu">${T.menu}</button></header><div id="strip" hidden></div></div>
    <div class="cols" id="cols"><section id="others" aria-label="${T.others}"></section>
      <section id="center" aria-label="${T.center}"><div id="event" aria-live="polite"></div><div id="table"></div><div id="call"></div></section>
      <section id="board" aria-label="${T.board}"><div class="frame"><div id="mine" class="mine"></div><p id="lesson" role="status"></p>${big ? "" : `<div id="lanes"><i id="wallpaper"></i>${[0, 1, 2, 3, 4, 5].map((i) => `<div class="gap" id="gap${i}"></div>${i < 5 ? `<div class="lane"><div class="top" id="top${i}"></div><div class="hint5" id="hint${i}"></div>${wide ? "" : rows(i)}</div>` : ""}`).join("")}</div>${wide ? `<div id="grid">${[0, 1, 2, 3, 4].map((i) => `<div class="line">${rows(i)}</div>`).join("")}</div>` : ""}`}<div id="notes"></div></div></section></div></div>`);
  $("#codepill").hidden = S.open;
  if (!S.open) put("#codepill", T.room(S.code));
  renderStrip();

  const at = S.players.findIndex((p) => p.id === S.me);
  const others = S.players.map((_, i) => S.players[(at + i) % S.players.length]).slice(1);
  $("#cols").dataset.n = others.length;
  put("#others", others.map(big ? bigStand : stand).join(""));

  const last = S.log.filter((e) => e.t !== "reveal" || e === S.log.at(-1)).at(-1);
  const watch = '<span class="timer"><span class="clock" data-clock hidden></span><span class="timebar" data-bar hidden><i></i></span></span>', waiting = S.phase === "pick" && S.step === "own" ? S.players.filter((p) => !p.left && p.tiles.length < 5) : [];
  put("#event", S.phase === "pick" ? `${watch}<span>${S.step === "middle" ? T.pickingMiddle(`<b>${name(S.pickerId)}</b>`, S.pickerId === S.me) : waiting.length && !waiting.some((p) => p.id === S.me) ? T.waitingFor(waiting.map((p) => `<b>${esc(p.name)}</b>`).join(", ")) : ""}</span>`
    : `<span class="tale">${last ? describe(last) : ""}</span>`);
  const choosing = myTurn() && S.step === "ask";
  $("#center").classList.toggle("lit", myTurn() && S.step !== "final");
  // A vaga do próximo fica aqui, junto das outras peças: é nela que o geleco revelado pousa, e dali não sai mais.
  const spot = S.phase === "play" && S.step === "reveal" ? `<div class="spot" role="img" aria-label="${T.spot}"><b aria-hidden="true">?</b></div>` : "";
  put("#table", S.table.map((n) => {
    const j = jelly(colorOf(n), n, { cls: n === flying ? "ghost" : n === S.lastRevealed && S.turnId !== S.me ? "new" : S.phase === "pick" ? (n === S.table.at(-1) ? "new" : "") : choosing ? "lively" : "" });
    return choosing && n !== flying ? `<button class="tap ${pick?.n === n ? "on" : ""}" data-do="tile" data-n="${n}" data-tile="${n}" aria-pressed="${pick?.n === n}">${j}</button>` : `<div data-tile="${n}" class="${n === flying ? "spot" : ""}">${j}</div>`;
  }).join("") + spot || `<p class="hint">${S.phase === "pick" ? T.soonHere : T.noTable}</p>`);
  renderCall();
  renderMine();
  (window.requestIdleCallback ?? setTimeout)(() => turn.warm());
  clock();
}

function status(p) {
  if (p.left) return T.left;
  if (p.place && (p.place === 1 || S.players.length > 2)) return p.place === 1 ? T.won : T.placeName(p.place);
  if (S.phase === "over") return p.out ? T.wrong : "";
  if (p.done) return T.stopped;
  if (p.out) return T.wrongOut;
  if (!p.online) return T.offline;
  return S.turnId === p.id && !p.bot && !p.look.rookie ? T.playing : "";
}

/** No modo Rookie, diz se o computador já eliminou um número. */
function ruledOut() {
  const m = me();
  if (!m.look.rookie || !canPlay()) return () => false;
  const open = candidates({ tiles: m.tiles, slots: m.slots, cmp: m.cmp, seen: visibleNumbers() }).flat();
  return (v) => !open.includes(v);
}
function openGuess(i) {
  const c = me().tiles[i].c, n = notes(), auto = ruledOut();
  open("palpite", `<h2 class="guess c${c}">${T.guessOne(T.colors[c])}</h2>
    <div class="twelve">${Array.from({ length: 12 }, (_, k) => k * 5 + c + 1).map((v) => `<button class="cell c${c} ${markOf(v, n, auto)} ${n.box[i] === v ? "on" : ""}" data-do="setguess" data-i="${i}" data-v="${v}" aria-pressed="${n.box[i] === v}"><b>${v}</b><i>${"•".repeat(dotsOf(v))}</i></button>`).join("")}</div>
    <div class="row"><button class="btn small alt" data-do="setguess" data-i="${i}" data-v="0">${T.guessNone}</button><button class="link" data-do="close">${T.close}</button></div>`);
}
const options = (c, value, crossed, auto = () => false) => `<option value="0">?</option>${Array.from({ length: 12 }, (_, k) => k * 5 + c + 1).map((v) => `<option value="${v}" ${v === value ? "selected" : ""}>${v}${crossed.includes(v) || auto(v) ? " ×" : ""}</option>`).join("")}`;

/** O que fazer agora, sempre dentro da área do meio. */
function renderCall() {
  const flash = `<strong class="flash">${T.yourTurn}</strong>`;
  let html = "";
  if (S.phase === "over") {
    html = `<p><b>${S.winnerId ? champions().map((p) => describe({ t: "win", p: p.id, place: 1, tie: champions().length > 1 })).join(" ") : T.endWhy[S.winReason] ?? T.ended}</b></p><button class="btn" data-do="again">${T.again}</button>`;
  } else if (S.phase === "pick") {
    if ((mySet()?.length ?? 5) < 5) html = `<button class="btn" data-do="openturn">${T.pickNow}</button>`;
  } else if (S.step === "final") {
    html = `<p>${T.noMore}</p>`;
  } else if (["check", "vote"].includes(S.step)) {
    html = "";
  } else if (!myTurn()) {
    if (S.canSkip) html = `<button class="btn small alt" data-do="skip">${T.skip}</button>`;
  } else if (S.step === "reveal") {
    html = ""; // o botão está na faixa; aqui nada muda de tamanho quando a vez chega
  } else if (!pick) {
    html = `${flash}<p class="then">${T.pickClue}</p>`;
  } else if (pick.cmp) {
    // Sem cópias: os meus gelecos já estão na minha fila, e é lá que se toca.
    html = `<p>${T.sameAs(word(pick.n))}</p><p class="tapme">${T.tapMine}</p><button class="link" data-do="back">${T.back}</button>`;
  } else {
    html = `<p>${T.askWith(word(pick.n))}</p><div class="acts"><button class="btn" data-do="pos">${T.pos}<small>${T.posSub}</small></button><button class="btn alt" data-do="tocmp">${T.cmp}<small>${T.cmpSub}</small></button></div>`;
  }
  put("#call", html);
}

// ================= janelas =================
function open(kind, html) {
  dlg.dataset.kind = kind;
  document.body.append($("#toast"), $("#corner"));
  dlg.innerHTML = html;
  if (!dlg.open) dlg.showModal();
  if ($("#corner").childElementCount) dlg.append($("#corner"));
  dlg.scrollTop = 0;
}
const closeBtn = () => `<button class="btn small alt" data-do="close">${T.close}</button>`;

function openDeclare() {
  const n = notes();
  open("declarar", `<h2>${T.guessTitle}</h2><p>${T.guessWarn}</p>
    <div class="boxes">${me().tiles.map((t, i) => `<label><span class="nth c${t.c}">${i + 1}</span><select class="box c${t.c}" data-guess="${i}" aria-label="${T.guessLabel(i + 1, T.colors[t.c])}">${options(t.c, n.box[i], [...n.x, ...n.s])}</select></label>`).join("")}</div>
    <p id="dwarn" class="no" role="alert"></p>
    <div class="row"><button class="btn" data-do="shout">${T.declare}</button><button class="link" data-do="close">${T.think}</button></div>`);
}
/** Os cinco palpites estão na tábua: oferece declarar. A regra da ordem é dita a todos; se a fila está fora de ordem, o jogo não avisa. */
function openReady() {
  const { box } = notes();
  open("pronto", `<h2>${T.readyTitle}</h2><div class="parade">${me().tiles.map((t, i) => jelly(t.c, box[i], { gear: me().look.gear })).join("")}</div>
    <p>${T.readySay}</p>
    <div class="row"><button class="btn big sun" data-do="claim" disabled>${T.readyYes}</button><button class="btn alt" data-do="close">${T.readyNo}</button></div>`);
  // O dedo ainda está em cima da tela: um toque duplo não pode declarar sem querer.
  setTimeout(() => { const yes = $("[data-do=claim]", dlg); if (yes) yes.disabled = false; }, 700);
}
function submitGuess() {
  const nums = [...dlg.querySelectorAll("[data-guess]")].map((s) => Number(s.value));
  const warn = $("#dwarn");
  if (nums.some((n) => !n)) return void (warn.textContent = T.allFive);
  heldUp = false;
  dlg.close();
  send("declare", { nums });
}
const champions = () => S.players.filter((p) => p.place === 1);
/** Continuar pela próxima colocação? Fechar a janela não vota: o botão da faixa traz de volta. */
function openVote() {
  if (!S || !canVote()) return;
  if (dlg.open) dlg.close();
  const w = S.players.filter((p) => p.place).sort((a, b) => b.place - a.place);
  open("voto", `<h2 class="ask"><span class="clock" data-clock hidden></span>${T.voteAsk}</h2><div class="parade">${w.map((p) => jelly(p.look.avatar, 0, { gear: p.look.gear, label: esc(p.name), mood: "feliz" })).join("")}</div>
    <p><b>${S.log.filter((e) => e.t === "win").map(describe).join(" ")}</b></p><p>${T.voteSay(S.nextPlace)}</p>
    <div class="row"><button class="btn big sun" data-do="votenow" data-yes="1" disabled>${T.voteYes}</button><button class="btn alt" data-do="votenow" data-yes="0" disabled>${T.voteNo}</button></div>`);
  setTimeout(() => dlg.querySelectorAll("[data-do=votenow]").forEach((b) => { b.disabled = false; }), 700); // um toque que vinha de antes não vota
}
/** Já me classifiquei, mas a mesa continua: mostra as moedas, que não dependem do resto. */
function openPlace() {
  if (S?.phase !== "play" || !me().place) return;
  if (dlg.open) dlg.close();
  const first = me().place === 1;
  open("lugar", `<div class="final mine"><i class="beams"></i><h2>${fun(first ? (champions().length > 1 ? T.tied : T.youWon) : T.placeName(me().place))}</h2><div class="podium"><span class="champ">${jelly(look.avatar, 0, { gear: me().look.gear, label: "", mood: "feliz", cls: "party" })}<b>${T.you}</b></span></div></div>
    <div id="coins"></div><p>${T.stillOn}</p><div class="row endrow"><button class="btn" data-do="close">${T.watch}</button><button class="link" data-do="leave">${T.leave}</button></div>`);
  payday();
}
function openEnd() {
  if (S?.phase !== "over") return;
  const champs = champions(), w = champs[0], mine = me().place === 1, rest = S.players.filter((p) => p.place !== 1 && !p.left).sort((a, b) => (a.place || 9) - (b.place || 9)), many = S.players.length > 2;
  const title = !w ? T.nobodyWon : mine ? (champs.length > 1 ? T.tied : T.youWon) : me().place && many ? `${T.placeName(me().place)}!` : T.youLost;
  open("fim", `${mine ? `<div class="confetti" aria-hidden="true">${Array.from({ length: 28 }, (_, i) => `<i class="c${i % 5}" style="left:${(i * 37) % 100}%;animation-delay:${(i % 9) * 0.13}s"></i>`).join("")}</div>` : ""}
    <div class="final ${mine ? "mine" : ""}"><i class="beams"></i><h2>${fun(title)}</h2>
      <div class="podium ${champs.length > 1 ? "tie" : ""}">${rest.map((p, i) => `<span class="melt" style="--i:${i};order:${i % 2 ? 3 : 1}">${jelly(p.look.avatar, 0, { gear: p.look.gear, label: "", mood: p.place && many ? "sapeca" : "susto" })}<small>${p.place && many ? `<b>${p.place}º</b> ` : ""}${name(p.id)}</small></span>`).join("")}${champs.map((p) => `<span class="champ">${jelly(p.look.avatar, 0, { gear: p.look.gear, label: "", mood: "feliz", cls: "party" })}<b>${name(p.id)}</b></span>`).join("")}</div></div>
    <div id="coins"></div>
    <p>${w ? `${mine ? "" : `<b>${champs.map((p) => describe({ t: "win", p: p.id, place: 1, tie: champs.length > 1 })).join(" ")}</b> `}${S.winReason === "exact" ? T.exact : T.last}` : T.endWhy[S.winReason] ?? T.ended}</p>
    ${results(S)}
    <div id="stats"></div>
    <div class="row endrow"><button class="btn" data-do="again">${T.again}</button><button class="btn alt" data-do="close">${T.seeTable}</button><button class="btn exit" data-do="leave">${T.leave}</button></div>`);
  payday();
  put("#stats", endStats(S));
}
function openRules() {
  const all = Array.from({ length: 60 }, (_, i) => i + 1);
  const grid = `<div class="dotkey">${[3, 7, 14].map((n) => { const d = dotsOf(n); return `<section>${jelly(colorOf(n), n, { cls: "still", label: "" })}<div><h4><i aria-hidden="true">${"<u></u>".repeat(d)}</i>${T.dots(d)}</h4><p>${all.filter((v) => dotsOf(v) === d).map((v) => `<b class="c${colorOf(v)}">${v}</b>`).join(" ")}</p></div></section>`; }).join("")}</div>`;
  open("regras", T.help(grid) + `<div class="row">${closeBtn()}<button class="link" data-do="tutorial">${T.tutorial}</button></div>`);
}

// ---------- tutorial ----------
// Uma ideia, uma frase e um desenho por tela. Sem animação (modo calmo), cada desenho já aparece no estado final.
let step = 0, offered = false;
const FIVE = [4, 16, 27, 43, 55], row5 = (nums, cls = "", opt = {}) => `<div class="fila ${cls}">${nums.map((n, i) => `<span style="--k:${i}">${jelly(colorOf(n), opt.face ? 0 : n, { label: "", cls: "still", ...opt })}</span>`).join("")}</div>`;
const LESSONS = [
  () => row5(FIVE, "pop5", { face: true, mood: "feliz" }),
  () => `<div class="sides"><section><b class="whose">${T.you}</b>${row5(FIVE, "ask5", { face: true })}</section><section><b class="whose">${T.others}</b>${row5(FIVE)}</section></div>`,
  () => `<div class="fila fit"><span class="mystery">${jelly(1, 0, { label: "", cls: "still", mood: "feliz" })}</span><span class="clue">${jelly(colorOf(33), 33, { label: "", cls: "still" })}${icon("check")}</span><span class="mystery">${jelly(2, 0, { label: "", cls: "still", mood: "feliz" })}</span></div>`,
  () => `<div class="fila cut">${[3, 8, 13, 18, 23].map((v, i) => `<span class="cell c2 ${i === 2 ? "" : "x"}" style="--k:${i}"><b>${v}</b></span>`).join("")}</div>`,
  () => row5(FIVE, "stairs"),
  () => `<div class="oops"><div class="fila two"><span>${jelly(4, 55, { label: "", cls: "still" })}</span><span>${jelly(2, 43, { label: "", cls: "still" })}</span><i>${icon("miss")}</i></div><div class="goo">${jelly(0, 0, { label: "", cls: "still", mood: "susto" })}</div></div>`,
];
function openTutorial() {
  const last = step === LESSONS.length - 1;
  open("tutorial", `<header class="learn"><span class="beads" role="img" aria-label="${T.stepOf(step + 1, LESSONS.length)}">${LESSONS.map((_, i) => `<u class="${i <= step ? "on" : ""}"></u>`).join("")}</span><button class="link" data-do="close">${last ? T.close : T.skipTut}</button></header>
    <div class="lesson" aria-hidden="true">${LESSONS[step]()}</div><p class="lead" aria-live="polite"><span>${T.tut[step]}</span></p>
    <div class="row">${step ? `<button class="btn alt" data-do="tutprev">${T.prev}</button>` : ""}<button class="btn big sun" data-do="${last ? "close" : "tutnext"}">${last ? T.letsGo : T.next}</button></div>`);
}
function offerTutorial() {
  if (offered || store.get("semtutorial") || dlg.open) return false;
  offered = true;
  step = 0;
  openTutorial();
  return true;
}
const openMenu = () => open("menu", `<h2>${T.menu}</h2><div class="menu">${[["rules", T.rules], ["tutorial", T.tutorial], ["history", T.moves], ["shop", T.shop], ["settings", T.settings], ...(strangers().length ? [["people", T.people]] : []), ["simplemode", simple.on ? T.simpleOff : T.simpleOn], ["leave", T.leave]].map(([a, t]) => `<button data-do="${a}">${t}</button>`).join("")}</div>${rookieSwitch()}${closeBtn()}`);

const CLOCKS = { think: [15, 30, 60, 120], turn: [10, 15, 30, 60], clue: [60, 120, 180, 300] };
const myClock = () => ({ think: 30, turn: 15, clue: 120, ...((S && S.clock) || store.get("relogio")) });
const span = (s) => (s < 60 ? `${s} s` : `${s / 60} min`);
const clockText = () => { const c = myClock(); return c.off ? T.clocksOff : `${T.clockThink} ${span(c.think)} · ${T.clockTurn} ${span(c.turn)} · ${T.clockClue} ${span(c.clue)}`; };
/** Os relógios valem para a sala toda: numa sala, só quem a criou mexe. */
function setClock(patch) {
  const { off, ...rest } = { ...myClock(), ...store.get("relogio"), ...patch }, next = off ? { ...rest, off: true } : rest;
  store.set("relogio", next);
  if (S && S.hostId === S.me) { S = { ...S, clock: next }; send("clock", { clock: next }); }
  openSettings();
}
function clockRows() {
  const c = myClock(), mine = !S || S.hostId === S.me, row = (key, text) => `<div class="opt"><b>${text}</b><div class="seg" role="group" aria-label="${text}">${CLOCKS[key].map((v) => `<button data-do="clock" data-key="${key}" data-v="${v}" aria-pressed="${!c.off && c[key] === v}" ${mine && !c.off ? "" : "disabled"}>${span(v)}</button>`).join("")}</div></div>`;
  return `<label class="opt line"><b>${T.clocks}</b><input type="checkbox" role="switch" class="toggle" data-clocks ${c.off ? "" : "checked"} ${mine ? "" : "disabled"}></label>
    <p class="hint">${mine ? T.clocksWho : T.clocksHost}</p>${c.off ? "" : row("think", T.clockThinkLong) + row("turn", T.clockTurnLong) + row("clue", T.clockClueLong)}`;
}
/** Configurações em três abas, para nunca mostrar tudo de uma vez. */
const VERSION = "1.3";
let setTab = "geral";
const toggle = (key, on, title, info = "") => `<label class="opt line"><b>${title}${info ? `<small>${info}</small>` : ""}</b><input type="checkbox" role="switch" class="toggle" data-${key} ${on ? "checked" : ""}></label>`;
const SETTINGS = {
  geral: () => `<div class="opt"><b>${T.langLabel}</b>${langs()}</div>${toggle("sound", !muted, T.sound)}
    <label class="opt"><b>${T.volume}</b><input type="range" min="0" max="100" step="5" value="${volume}" data-volume ${muted ? "disabled" : ""}></label>
    <div class="menu"><button data-do="tutorial">${icon("bulb")} ${T.how}</button><button data-do="rules">${icon("book")} ${T.rules}</button>${shell?.hasChoices?.() ? `<button data-do="adchoices">${icon("film")} ${T.adChoices}</button>` : ""}
      <a href="privacidade.html#${lang()}" target="_blank" rel="noopener">${icon("lock")} ${T.privacy}</a>${S ? "" : `<button data-do="erase">${icon("bin")} ${T.erase}</button>`}</div>
    <p class="hint version">${NAME} · ${T.version} ${VERSION}</p>`,
  jogo: () => `${toggle("tips", !store.get("semdicas"), T.tips, T.tipsInfo)}
    <div class="opt"><b>${T.desk}</b><div class="seg desks" role="group" aria-label="${T.desk}">${DESKS.map((k) => `<button data-do="desk" data-v="${k}" aria-pressed="${desk() === k}"><i class="mini ${k}" aria-hidden="true">${"<u></u>".repeat(5)}</i>${T.desks[k]}</button>`).join("")}</div></div>
    ${clockRows()}${blockedRows()}`,
  conforto: () => toggle("buzz", !store.get("semvibrar"), T.buzz, T.buzzInfo) + toggle("calm", store.get("calmo"), T.calm, T.calmInfo) + toggle("simple", simple.on, T.simple, T.simpleInfo),
};
function openSettings() {
  const at = dlg.open && dlg.dataset.kind === "ajustes" ? dlg.scrollTop : 0;
  open("ajustes", `<header class="till"><h2>${T.settings}</h2><button class="icon" data-do="close" aria-label="${T.close}" title="${T.close}">${icon("close")}</button></header>
    <div class="seg tabs" role="group" aria-label="${T.settings}">${Object.keys(SETTINGS).map((k) => `<button data-do="settab" data-v="${k}" aria-pressed="${setTab === k}">${T.setTabs[k]}</button>`).join("")}</div>${SETTINGS[setTab]()}`);
  dlg.scrollTop = at;
}
/** Apaga tudo o que o jogo sabe desta pessoa: no servidor, neste aparelho e na cópia do app. */
async function eraseAll() {
  try {
    const res = await fetch("/api/perfil", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ profile: store.get("chave"), forget: true }) });
    if (!res.ok) throw new Error();
  } catch { return toast(T.noConn); }
  for (const key of KEPT) shell?.keep(key, "");
  try { for (const key of Object.keys(localStorage)) if (key.startsWith("gelecos:")) localStorage.removeItem(key); } catch { /* sem armazenamento */ }
  location.href = location.pathname;
}

// ---------- quem é quem ----------
/** O histórico de quem está na sala. As moedas são particulares e nem chegam aqui. */
function openVisit(id) {
  const p = S?.phase === "lobby" && who(id);
  if (!p) return;
  open("visita", `<div class="banner w-${p.look.wall} ${GOODS.get(p.look.wall)?.bling ? "bling" : ""}"><span class="hero">${jelly(p.look.avatar, 0, { gear: p.look.gear, label: "", mood: "feliz" })}</span><span class="plate"><b>${esc(p.name)}</b><small>${id === S.me ? T.thatsYou : p.bot ? `Bot · ${T.levels[S.level]}` : T.rival}</small></span></div>
    ${p.bot ? `<p class="versus">${icon("bot")} ${T.botStats}</p>` : p.career ? careerFacts(p.career) : `<p class="versus">${T.offline}</p>`}<div class="row">${closeBtn()}</div>`);
}

// ---------- convivência ----------
function openPeople() {
  const list = strangers();
  open("pessoas", `<h2>${T.whoSay}</h2>${list.length ? `<div class="menu">${list.map((p) => `<button class="crewbtn" data-do="person" data-id="${p.id}">${jelly(p.look.avatar, 0, { gear: p.look.gear, label: "" })}<b>${esc(p.name)}</b></button>`).join("")}</div>` : `<p>${T.nobodyElse}</p>`}${closeBtn()}`);
}
function openPerson(id) {
  if (!S || !who(id)) return openPeople();
  open("pessoas", `<h2>${T.whatSay(name(id))}</h2><div class="menu">${Object.entries(T.whys).map(([k, t]) => `<button data-do="report" data-id="${id}" data-why="${k}">${t}</button>`).join("")}<button data-do="block" data-id="${id}">${T.blockIt}</button></div><p class="hint">${T.blockInfo}</p>${closeBtn()}`);
}
const blockedRows = () => (blocked().length ? `<div class="opt"><b>${T.blockedList}</b><ul class="blocked">${blocked().map((b) => `<li><span>${esc(b.name)}</span><button class="btn small alt" data-do="unblock" data-tag="${b.tag}">${T.unblock}</button></li>`).join("")}</ul></div>` : "");
function tell(msg) {
  dlg.close();
  if (ws?.readyState !== 1) return toast(T.noConn);
  ws.send(JSON.stringify(msg));
}

// ---------- loja ----------
let tab = "gear", asking = "", paying = false;
function openShop() {
  const at = dlg.open && dlg.dataset.kind === "loja" ? dlg.scrollTop : 0;
  open("loja", `${shopPage({ tab, asking, look, lang: lang(), ...stats, video: videoSlot() })}`);
  dlg.scrollTop = at;
}
/** Veste ou tira. No mesmo lugar do corpo cabe um só: o novo substitui o antigo. */
function equip(id, on) {
  const item = ITEMS.find((k) => k.id === id);
  if (!item) return setLook({ wall: on ? id : WALLS[0].id });
  const rest = look.gear.filter((k) => { const other = ITEMS.find((q) => q.id === k); return other.c !== item.c || other.slot !== item.slot; });
  setLook({ gear: on ? [...rest, id] : rest });
}
async function buy(id) {
  if (paying) return;
  if (asking !== id) { asking = id; sfx("select"); return openShop(); } // o segundo toque confirma
  paying = true;
  let said;
  try {
    await wallet(id);
    if (wanted) wanted.pass = store.get("passe");
    equip(id, true);
    sfx("buy"); voice(GOODS.get(id).c ?? look.avatar, "yes", 0.14, 0.35);
    said = `${T.bought(GOODS.get(id).name[lang()])}`;
  } catch (err) {
    sfx("poor");
    said = T.err[err.message] ?? T.noConn;
    if (!T.err[err.message]) power.check();
  }
  paying = false;
  asking = "";
  render();
  if (dlg.open && dlg.dataset.kind === "loja") { openShop(); $(`[data-ware="${id}"]`, dlg)?.classList.add("fresh"); $(".till .purse", dlg)?.classList.add("bump"); }
  toast(said);
}
// ---------- vídeo com prêmio, só no app ----------
// Nada de anúncio é carregado antes de a pessoa tocar no botão, e nunca com partida em andamento ou sala à espera.
let filming = false;
const videoSlot = () => (shell?.video && (!S || S.phase === "over") ? videoRow({ videos: stats.videos ?? 3, loading: filming }) : "");
function showVideo(on) {
  filming = on;
  if (dlg.open && dlg.dataset.kind === "loja") return openShop();
  for (const el of document.querySelectorAll("[data-video]")) el.outerHTML = videoSlot();
}
async function watchVideo() {
  if (filming) return;
  showVideo(true);
  try { await wallet(); } catch { showVideo(false); return toast(T.noConn); }
  if (!stats.videos) { showVideo(false); return toast(T.err.videoLimit); }
  shell.video();
}
/** O app chama no fim: "won" (viu até o fim), "skip" (fechou antes) ou "none" (não havia vídeo). */
window.gelecosVideo = (how) => { videoDone(how); return true; };
async function videoDone(how) {
  if (how !== "won") { showVideo(false); return toast(how === "skip" ? T.videoSkip : T.videoNone); }
  let left = filming ? stats.videos : null, said = T.noConn; // sem `filming`, a página recarregou durante o vídeo
  for (let tries = 0; tries < 6; tries++) {
    try {
      if (left === null) { await wallet(); left = stats.videos; }
      await wallet(undefined, left);
      if (wanted) wanted.pass = store.get("passe");
      said = T.videoWon;
      break;
    } catch (err) {
      if (T.err[err.message]) { said = T.err[err.message]; break; }
      await new Promise((ok) => setTimeout(ok, 1500));
    }
  }
  showVideo(false);
  const shown = $("#coins .purse b");
  if (shown) shown.textContent = stats.coins;
  if (said === T.videoWon) sfx("coin");
  render();
  toast(said);
}

/** As moedas da partida caem uma linha por vez, e o saldo sobe junto. */
function payday() {
  const box = $("#coins");
  if (!box) return;
  put("#coins", haul(gain, stats.coins, videoSlot()));
  if (!gain || calm.matches) return;
  const rows = [...box.querySelectorAll(".earn")], shown = $(".purse b", box);
  let sum = stats.coins - rows.reduce((n, el) => n + Number(el.dataset.n), 0);
  shown.textContent = sum;
  rows.forEach((el, i) => setTimeout(() => {
    if (!el.isConnected) return;
    sum += Number(el.dataset.n);
    shown.textContent = sum;
    const bag = shown.parentElement; bag.classList.remove("bump"); void bag.offsetWidth; bag.classList.add("bump");
    sfx("coin", i * 2);
  }, 700 + i * 500));
}
const openHistory = () => open("jogadas", `<h2>${T.moves}</h2><ol class="hist">${S.log.slice().reverse().map((e) => `<li>${describe(e)}</li>`).join("")}</ol>${closeBtn()}`);
function confirmBox(text, yes, action) {
  open("confirmar", `<h2>${text}</h2><div class="row"><button class="btn" data-do="yes">${yes}</button><button class="link" data-do="close">${T.cancel}</button></div>`);
  confirmBox.action = action;
}

/** Aviso pequeno, num canto, que some sozinho. */
function corner(text) {
  const box = $("#corner"), line = document.createElement("p");
  (dlg.open ? dlg : document.body).append(box);
  line.innerHTML = text;
  box.append(line);
  setTimeout(() => line.remove(), 5000);
}
let toastTimer = 0;
function toast(text) {
  const box = $("#toast");
  // Um <dialog> aberto cobre a página: o aviso precisa estar dentro dele.
  (dlg.open ? dlg : document.body).append(box);
  box.innerHTML = text;
  box.classList.add("on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { box.classList.remove("on"); }, 4200);
}
dlg.addEventListener("close", () => {
  if (dlg.dataset.kind === "tutorial") store.set("semtutorial", true); // visto ou pulado: só volta se a pessoa pedir
  document.body.append($("#toast"), $("#corner"));
  if (heldUp && !dlg.open && S && myTurn() && S.step === "reveal" && S.called) { heldUp = false; DO.openturn(); }
});

async function share() {
  const url = inviteUrl();
  if (shell) return shell.share(`${T.shareText(S.code)}\n${url}`);
  try {
    if (navigator.share) return await navigator.share({ title: NAME, text: T.shareText(S.code), url });
    await navigator.clipboard.writeText(url);
    toast(T.copied);
  } catch (err) {
    if (err.name !== "AbortError") toast(T.sendThis(esc(url)));
  }
}

// ================= toques =================
const DO = {
  lang(d) {
    store.set("idioma", d.lang);
    if ($("#nome")) store.set("nome", $("#nome").value.trim());
    setLang(d.lang);
    render();
    if (dlg.open && dlg.dataset.kind === "ajustes") openSettings();
  },
  clock: (d) => setClock({ [d.key]: Number(d.v) }),
  rules: openRules, settings: openSettings, people: openPeople, person: (d) => openPerson(Number(d.id)),
  report: (d) => tell({ t: "report", id: Number(d.id), why: d.why }), block: (d) => tell({ t: "block", id: Number(d.id) }),
  unblock(d) { store.set("bloqueados", blocked().filter((b) => b.tag !== d.tag)); if (wanted) wanted.mute = blocked().map((b) => b.tag); openSettings(); }, history: openHistory, share, wake,
  video: watchVideo, adchoices: () => shell.choices(),
  shop(d) { asking = ""; if (d.tab) tab = d.tab; openShop(); },
  shoptab(d) { tab = d.tab; asking = ""; dlg.scrollTop = 0; openShop(); },
  buy: (d) => buy(d.id),
  poor(d) {
    sfx("poor");
    const el = $(`[data-ware="${d.id}"]`, dlg); el.classList.remove("nope"); void el.offsetWidth; el.classList.add("nope");
  },
  equip(d) {
    const on = !(look.gear.includes(d.id) || look.wall === d.id);
    equip(d.id, on);
    sfx(on ? "equip" : "unequip"); voice(GOODS.get(d.id)?.c ?? look.avatar, on ? "yes" : "land", 0.12, 0.12);
    render();
    if (dlg.open && dlg.dataset.kind === "loja") openShop();
  },
  close: () => dlg.close(),
  nocode() {
    if (!keepName()) return;
    code = "";
    history.replaceState(null, "", location.pathname);
    render(); refreshRooms();
  },
  /** O primeiro toque: quem já tem nome e veio por convite vai direto para a sala. */
  go() {
    if (start.root.classList.contains("bye")) return;
    voice(0, "yes", 0.14, 0.1); voice(1, "hop", 0.1, 0.35);
    start.close();
    app.inert = Boolean($("#wake:not([hidden]):not(.bye)"));
    if (code.length === 4 && store.get("nome") && !busy && !S) join(code);
    else if (!S) offerTutorial();
  },
  tabto(d) {
    if (screen === "perfil" && !keepName()) return;
    screen = d.to; render(); scrollTo(0, 0);
    if (screen === "salas") refreshRooms();
  },
  part(d) { if (part === "eu" && !keepName()) return; part = d.v; render(); },
  code() { openCode(); $("#codigo").focus(); },
  settab(d) { setTab = d.v; openSettings(); dlg.scrollTop = 0; },
  erase: () => confirmBox(T.eraseSure, T.erase, eraseAll),
  create(d) { if (!busy) enter({ t: "create", open: Boolean(d.open), name: store.get("nome"), token: newToken(), ...identity() }); },
  train() { if (busy) return; training = true; enter({ t: "create", open: false, name: store.get("nome"), token: newToken(), ...identity(), clock: { off: true }, mode: "mixed" }); },
  joinroom(d) { if (!busy) join(d.code); },
  guess(d) { openGuess(Number(d.i)); },
  setguess(d) {
    const n = notes(), full = n.box.every(Boolean);
    n.box[Number(d.i)] = Number(d.v);
    dlg.close(); scribble(); saveNotes(n);
    if (!full && n.box.every(Boolean) && canPlay()) // acabou de preencher o último
      openReady();
  },
  claim() { heldUp = false; const nums = notes().box; dlg.close(); send("declare", { nums }); },
  invite: () => open("convite", `<h2>${T.room(S.code)}</h2>${invite()}<p class="hint">${T.comeBack}</p>${closeBtn()}`),
  mute(d, on = muted) {
    muted = !on;
    store.set("mudo", muted);
    setMuted(muted);
    for (const el of document.querySelectorAll(".mute")) el.outerHTML = muteBtn();
    if (!muted) voice(look.avatar, "yes", 0.12);
  },
  menu: openMenu,
  tutorial() { step = 0; openTutorial(); },
  tutnext() { step++; openTutorial(); },
  tutprev() { step--; openTutorial(); },
  avatar(d) { setLook({ avatar: Number(d.c) }); voice(look.avatar, "ask", 0.14); render(); },
  wall(d) { setLook({ wall: d.w }); sfx("equip"); render(); },
  async openturn() {
    if (S.phase === "pick") return openDraft();
    if (calling || !myTurn() || S.step !== "reveal") return;
    if (ws?.readyState !== 1) return toast(T.noConn);
    if (!S.called) send("call");
    calling = true; // a mesa continua à vista até a multidão aparecer: nunca há um vazio no meio
    const btn = $("#strip .btn"); if (btn) btn.disabled = true;
    await turn.open(S.supply, { table: S.table });
    calling = false;
  },
  simple: () => { turn.drop(); toast(T.simpleNow); },
  simplemode() { simple.set(!simple.on); dlg.close(); toast(simple.on ? T.simpleNow : T.simpleGone); },
  peek: () => turn.close(),
  stats: () => openEnd(), visit: (d) => openVisit(Number(d.id)),
  leave: () => S.phase === "over" ? exitRoom() : confirmBox(!["pick", "play"].includes(S.phase) ? T.leaveRoom : safe() ? T.leaveSafe : T.leaveGame, T.leave, () => {
    if (ws?.readyState === 1) send("leave"); else goHome();
  }),
  yes() { dlg.close(); confirmBox.action?.(); },
  start: () => send("start"),
  bots: (d) => send("bots", { total: Number(d.total), level: store.get("nivel") ?? "facil" }),
  level(d) { store.set("nivel", d.level); send("bots", { total: S.fill, level: d.level }); },
  desk(d) { store.set("mesa", d.v); if (S) render(); openSettings(); },
  kick: (d) => send("kick", { id: Number(d.id) }),
  again() {
    if (orphan) { goHome(); return toast(T.err.noRoom); }
    if (dlg.open) dlg.close();
    if (S.phase === "over") send("again");
  },
  skip: () => send("skip"),
  reveal: (d) => pickFromCrowd(Number(d.c)),
  tile(d) {
    const n = Number(d.n);
    voice(colorOf(n), "ask", 0.14);
    pick = pick?.n === n ? null : { n, cmp: pick?.cmp ?? false };
    render();
  },
  back() { pick.cmp = false; render(); },
  tocmp() { pick.cmp = true; render(); show($("#lanes") ? "#lanes" : "#mine"); },
  pos: () => send("ask", { n: pick.n, kind: "pos" }),
  cmp: (d) => send("ask", { n: pick.n, kind: "cmp", slot: Number(d.slot) }),
  cross(d) {
    if (S.phase === "over") return;
    const v = Number(d.n), n = notes();
    const had = n.x.includes(v) || n.s.includes(v);
    scribble(had);
    if (!had) n.k++;
    n.x = had ? n.x.filter((k) => k !== v) : [...n.x, v];
    n.s = n.s.filter((k) => k !== v);
    saveNotes(n);
    $(`#board [data-n="${v}"]`)?.focus({ preventScroll: true });
  },
  autocross() {
    const on = !autoOn(), n = notes();
    store.set("autoriscar", on);
    if (on) { scribble(); setTimeout(scribble, 170); setTimeout(scribble, 340); n.a = []; } else sfx("unequip"); // desligar não apaga o que já foi riscado
    saveNotes(n);
    $("#notes .autox")?.focus({ preventScroll: true });
  },
  wipe: () => confirmBox(T.wipe, T.clear, () => saveNotes({ x: [], s: [], a: [], box: [0, 0, 0, 0, 0], k: notes().k })),
  openvote: openVote,
  votenow(d) { dlg.close(); send("vote", { yes: d.yes === "1" }); },
  mode(d) { store.set("modo", d.mode); send("mode", { mode: d.mode }); },
  declare: openDeclare, shout: submitGuess,
};
/** Som de cada botão; `null` = a própria ação já tem o seu. O resto faz "blup". */
const CLICK = {
  clock: "select", train: "start", start: "start", again: "start", create: "start", openturn: "start",
  tile: "select", tocmp: "select", mode: "select", bots: "select", level: "select", desk: "select", shoptab: "select", lang: "select",
  pos: "ask", cmp: "ask", shout: "ask", claim: "ask",
  go: "start", tabto: "select", part: "select", settab: "select", code: "slide", erase: "slide", menu: "slide", settings: "slide", people: "slide", visit: "slide", person: "slide", rules: "slide", shop: "slide", history: "slide", invite: "slide", guess: "slide", declare: "slide", openvote: "slide", votenow: "ask", tutorial: "slide", tutnext: "slide", tutprev: "slide", close: "slide", peek: "slide",
  cross: null, autocross: null, setguess: null, buy: null, poor: null, equip: null, wall: null, avatar: null, mute: null, reveal: null,
};
function pickFromCrowd(c, one) {
  if (ws?.readyState !== 1) return toast(T.noConn);
  if (turn.choose(c, one)) send(turn.draft ? "choose" : "reveal", { color: c });
}
/** O nome é obrigatório para sair da tela de perfil. */
function keepName() {
  const nome = $("#nome")?.value.trim() ?? store.get("nome");
  if (!nome) { toast(T.err.name); $("#nome")?.focus(); return false; }
  store.set("nome", nome);
  return true;
}
const join = (to) => enter({ t: "join", code: to, name: store.get("nome"), token: store.get(`sala:${to}`) ?? newToken(), ...identity() });

document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-do], #form .btn");
  if (el && !el.disabled && CLICK[el.dataset.do] !== null) sfx(CLICK[el.dataset.do] ?? "tap");
  if (el && !el.disabled) DO[el.dataset.do]?.(el.dataset);
  else if (e.target === dlg) dlg.close();
});
document.addEventListener("change", (e) => {
  const { box, guess } = e.target.dataset;
  if ("rookie" in e.target.dataset) {
    setLook({ rookie: e.target.checked });
    for (const el of document.querySelectorAll("[data-rookie]")) el.checked = e.target.checked;
  }
  if ("sound" in e.target.dataset) { DO.mute(null, e.target.checked); $("[data-volume]", dlg).disabled = muted; }
  if ("tips" in e.target.dataset) { store.set("semdicas", !e.target.checked); if (S) render(); }
  if ("buzz" in e.target.dataset) { store.set("semvibrar", !e.target.checked); setBuzz(e.target.checked); buzz(40); }
  if ("calm" in e.target.dataset) { store.set("calmo", e.target.checked); setCalm(e.target.checked); }
  if ("simple" in e.target.dataset) { simple.set(e.target.checked); toast(simple.on ? T.simpleNow : T.simpleGone); }
  if ("clocks" in e.target.dataset) setClock({ off: !e.target.checked });
  if ("volume" in e.target.dataset) { store.set("volume", volume); voice(look.avatar, "yes", 0.14); }
  if (box ?? guess) {
    const n = notes();
    n.box[Number(box ?? guess)] = Number(e.target.value);
    saveNotes(n);
  }
});
document.addEventListener("input", (e) => { 
  if ("volume" in e.target.dataset) { volume = Number(e.target.value); setVolume(volume / 100); }
  if (e.target.id === "codigo") e.target.value = cleanCode(e.target.value);
  if (e.target.id === "nome") { store.set("nome", e.target.value.trim()); for (const el of document.querySelectorAll("#plate, .whobtn b")) el.textContent = e.target.value || "…"; }
});
document.addEventListener("submit", (e) => {
  e.preventDefault();
  if (busy) return;
  if (e.target.dataset.kind === "perfil") {
    if (!keepName()) return;
    if (code.length === 4) return join(code);
    render(); scrollTo(0, 0);
    return;
  }
  if (e.target.dataset.kind === "nome") { if (keepName()) $("#nome").blur(); return; }
  const typed = cleanCode($("#codigo").value);
  if (typed.length < 4) { toast(T.codeLen); return $("#codigo").focus(); }
  dlg.close();
  join(typed);
});

// Só se mexe o que está à vista: o resto fica parado até a pessoa rolar a página.
const seen = new IntersectionObserver((list) => { for (const e of list) e.target.classList.toggle("off", !e.isIntersecting); }, { rootMargin: "60px" });
new MutationObserver(() => { seen.disconnect(); for (const el of document.querySelectorAll(".stand, #lanes, .mine .scene, #table, .banner, .roomcard")) seen.observe(el); }).observe(app, { childList: true, subtree: true });
// Piscadas e olhares: cada geleco à vista pisca (os olhos todos juntos) a cada poucos segundos e às vezes espia para o lado.
// Só alguns por vez, em vez de dezenas de animações constantes.
const flick = (el, act, ms) => { el.classList.add(act); setTimeout(() => el.classList.remove(act), ms); };
setInterval(() => {
  if (document.hidden || (turn.isOpen && turn.live) || calm.matches) return;
  const root = start.isOpen && !dlg.open ? $("#start") : !$("#wake").hidden ? $("#wake") : !$("#intro").hidden ? $("#intro") : dlg.open ? dlg : turn.isOpen ? $("#turn") : !$("#wheel").hidden ? $("#wheel") : app, all = root.querySelectorAll(".jelly");
  const weak = document.documentElement.classList.contains("leve");
  for (let left = Math.min(weak ? 2 : 5, Math.ceil(all.length / (weak ? 24 : 12))); left > 0; left--) {
    const one = all[Math.floor(Math.random() * all.length)];
    if (!one || one.closest(".off")) continue;
    const luck = Math.random();
    if (luck < 0.58) { flick(one, "shut", 130); if (luck < 0.12) setTimeout(() => flick(one, "shut", 110), 270); } // às vezes, piscada dupla
    else { const [a, b] = luck < 0.79 ? ["left", "right"] : ["right", "left"]; flick(one, a, 900); if (luck > 0.9 || luck < 0.68) setTimeout(() => flick(one, b, 800), 900); }
  }
}, 240);

// De vez em quando, alguém na mesa solta um barulhinho.
setInterval(() => { if (S?.phase === "play" && !turn.isOpen && Math.random() < 0.22) voice(Math.floor(Math.random() * 5), Math.random() < 0.7 ? "hop" : "poke", 0.028); }, 2500);

/** Botão "voltar" do Android: desfaz um passo por vez. Devolve false na primeira tela, e o app se fecha. */
window.gelecosBack = () => {
  if (dlg.open) dlg.close();
  else if (turn.isOpen) turn.close();
  else if (S) DO.leave();
  else if (!start.isOpen && screen !== "inicio" && store.get("nome")) DO.tabto({ to: "inicio" });
  else return false;
  return true;
};

// ================= início =================
if (code || store.get("ultima")) { const back = code || store.get("ultima"); if (store.get(`sala:${back}`)) start.close(true); } // volta direto para a partida
app.inert = start.isOpen;
window.gelecosOk = true; // avisa o boot.js que o jogo abriu
setLang(LANGS[store.get("idioma")] ? store.get("idioma") : detect());
render();
refreshRooms();
{
  const back = code || (store.get("ultima") ?? "");
  const token = back && store.get(`sala:${back}`);
  if (token) { code = back; enter({ t: "resume", code, token, ...identity() }); }
}

/** O servidor respondeu: acerta a carteira, volta para a sala se a conexão ficou no caminho e guarda a cópia do jogo. */
function awake() {
  if (wanted && ws?.readyState !== 1) { if (ws) { ws.onclose = null; ws.close(); ws = null; } wake(); }
  if (awake.done) return refreshRooms();
  awake.done = true;
  wallet().then(() => { if (wanted) wanted.pass = store.get("passe"); else if (!S) render(); }, () => { awake.done = false; });
  setTimeout(refreshRooms, 600);
  setTimeout(() => navigator.serviceWorker?.ready.then((reg) => reg.active?.postMessage("guardar")), 5000);
}
power.check();
// Cópia do jogo no aparelho: com o servidor dormindo, o jogo abre mesmo assim (sw.js).
navigator.serviceWorker?.register("sw.js").catch(() => {});
navigator.serviceWorker?.addEventListener("message", (e) => { if (e.data === "versao-nova" && !S && !wanted && !dlg.open) location.reload(); });
