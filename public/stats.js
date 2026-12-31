// Fim de partida: medalhas e números de cada pessoa. Tudo parado, para a tela final continuar leve.
import { icon } from "./icons.js";
import { T } from "./i18n.js";
import { chip, colorOf, dotsOf } from "./jelly.js";

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const clock = (ms) => { const s = Math.round(ms / 1000); return s < 60 ? `${s} s` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")} min`; };
const slow = (p) => p.tally.ms / Math.max(1, p.tally.turns);
const right = (p) => (p.guess ? p.guess.filter((n, i) => n === p.tiles[i].n).length : 0);
const loved = (p) => { const count = [0, 0, 0, 0, 0]; for (const n of p.tally.got) count[colorOf(n)]++; const most = Math.max(...count); return { most, c: count.indexOf(most) }; };

/** Por que cada um ganhou ou perdeu: quem acertou tem uma fila só; quem errou tem o palpite em cima e a ordem certa embaixo. */
export function results(S) {
  const R = T.res, row = (label, nums, real, cls = "") => `<div class="res ${cls}"><b>${label}</b><div>${nums.map((n, i) => { const bad = n !== real[i]; return `<span class="cell c${colorOf(n)} ${bad ? "bad" : ""}" ${bad ? `aria-label="${n}, ${R.wrong}"` : ""}><b>${n}</b><i aria-hidden="true">${"•".repeat(dotsOf(n))}</i></span>`; }).join("")}</div></div>`;
  return `<section class="results">${[...S.players].sort((a, b) => (b.id === S.me) - (a.id === S.me) || (a.place || 9) - (b.place || 9)).filter((p) => p.tiles.length === 5 && p.tiles.every((t) => t.n)).map((p) => {
    const real = p.tiles.map((t) => t.n), mine = p.id === S.me, who = mine ? T.you : esc(p.name), hits = right(p), won = p.guess && hits === 5, lost = p.guess && !won;
    const why = won ? R.right : lost ? R.miss(5 - hits) : p.left ? R.left : p.place ? R.auto : R.none;
    return `<article class="${won ? "won" : lost ? "lost" : ""}"><h4>${p.place && S.players.length > 2 ? `${p.place}º ` : ""}${who}<small>${won ? `${icon("check")} ` : lost ? `${icon("miss")} ` : ""}${why}</small></h4>
      ${lost ? row(mine ? R.youChose : R.chose(who), p.guess, real) : ""}${row(R.order, real, real, "ok")}</article>`;
  }).join("")}</section>`;
}

/** Quem tem o maior valor. Se todo mundo empatou, ninguém leva. */
function best(list, value, least = 1) {
  const top = Math.max(...list.map(value)), who = list.filter((p) => value(p) === top);
  return top >= least && (who.length < list.length || list.length === 1) ? { who, top } : null;
}

export function medals(S) {
  const all = S.players.filter((p) => p.tally), champs = all.filter((p) => p.place === 1), played = all.filter((p) => p.tally.turns > 1), M = T.medals, out = [];
  const give = (art, found, title, text) => { if (found) out.push({ art, title, who: found.who.map((p) => (p.id === S.me ? T.you : esc(p.name))).join(" + "), text }); };
  if (champs.length && S.winReason === "exact") give("brain", { who: champs }, M.brain[0], M.brain[1](Math.max(1, champs[0].tally.turns)));
  const pen = best(all, (p) => p.tally.x ?? 0), pos = best(all, (p) => p.tally.pos), cmp = best(all, (p) => p.tally.cmp);
  give("pen", pen, M.pen[0], M.pen[1](pen?.top));
  give("compass", pos, M.pos[0], M.pos[1](pos?.top));
  give("lens", cmp, M.cmp[0], M.cmp[1](cmp?.top));
  const near = best(all.filter((p) => right(p) < 5), right, 2);
  give("target", near, M.near[0], M.near[1](near?.top));
  if (played.length > 1) {
    const quick = best(played, (p) => 1e7 - Math.round(slow(p) / 100)), long = best(played, (p) => p.tally.slow, 8000);
    give("bolt", quick, M.fast[0], M.fast[1](clock(quick ? slow(quick.who[0]) : 0)));
    give("stone", long, M.slow[0], M.slow[1](clock(long?.top ?? 0)));
  }
  const fan = best(all, (p) => loved(p).most, 3);
  if (fan?.who.length === 1) { const { c, most } = loved(fan.who[0]); give("heart", fan, M.fan[0](T.colors[c]), M.fan[1](most)); }
  return out;
}

/** Histórico de alguém, sem moedas: elas são só da pessoa. As partidas de antes deste histórico têm só jogos e vitórias. */
export function careerFacts({ games, wins, best, fast, melts, real }) {
  const P = T.career, fact = (art, value, name) => `<div>${icon(art)}<b>${value}</b><small>${name}</small></div>`;
  return `<div class="feats">${fact("cards", games, P.games)}${fact("cup", wins, P.wins)}${fact("star", games ? `${Math.min(100, Math.round((wins / games) * 100))}%` : "–", P.rate)}${fact("flame", Math.max(best, wins ? 1 : 0), P.best)}${fact("bolt", fast ? clock(fast) : "–", P.fast)}${fact("puddle", melts, P.melts)}</div><p class="versus">${icon("heart")} ${P.real(real)}</p>`;
}

export function endStats(S) {
  const all = S.players.filter((p) => p.tally), turns = all.reduce((n, p) => n + p.tally.turns, 0), rounds = Math.max(0, ...all.map((p) => p.tally.turns));
  const fact = (value, name) => `<div><b>${value}</b><small>${name}</small></div>`;
  return `<div class="facts">${fact(clock(S.ms), T.st.time)}${fact(rounds, T.st.rounds(rounds))}${fact(turns, T.st.turns(turns))}</div>
    <h3>${T.st.medals}</h3><ul class="medals">${medals(S).map((m) => `<li><i aria-hidden="true">${icon(m.art)}</i><span><b>${m.title}</b><strong>${m.who}</strong><small>${m.text}</small></span></li>`).join("")}</ul>
    <h3>${T.st.each}</h3>${[...all].sort((a, b) => (a.place || 9) - (b.place || 9)).map((p) => `<section class="sheet"><h4>${p.place === 1 ? `${icon("cup")} ` : p.place && S.players.length > 2 ? `${[icon("second"), icon("third"), "4º"][p.place - 2]} ` : ""}${p.id === S.me ? T.you : esc(p.name)}${p.bot ? ` ${icon("bot")}` : ""}</h4>
      ${p.tally.got.length ? `<p><small>${T.st.got}</small><span class="tiny">${p.tally.got.map((n) => chip(n)).join("")}</span></p>` : ""}
      <div class="facts">${fact(p.tally.pos, T.st.pos)}${fact(p.tally.cmp, T.st.cmp)}${fact(p.tally.x ?? "–", T.st.x)}${fact(clock(slow(p)), T.st.avg)}</div></section>`).join("")}`;
}
