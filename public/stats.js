// Fim de partida: medalhas e números de cada pessoa. Tudo parado, para a tela final continuar leve.
import { T } from "./i18n.js";
import { chip, colorOf } from "./jelly.js";

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const clock = (ms) => { const s = Math.round(ms / 1000); return s < 60 ? `${s} s` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")} min`; };
const slow = (p) => p.tally.ms / Math.max(1, p.tally.turns);
const right = (p) => (p.guess ? p.guess.filter((n, i) => n === p.tiles[i].n).length : 0);
const loved = (p) => { const count = [0, 0, 0, 0, 0]; for (const n of p.tally.got) count[colorOf(n)]++; const most = Math.max(...count); return { most, c: count.indexOf(most) }; };

/** Quem tem o maior valor. Se todo mundo empatou, ninguém leva. */
function best(list, value, least = 1) {
  const top = Math.max(...list.map(value)), who = list.filter((p) => value(p) === top);
  return top >= least && (who.length < list.length || list.length === 1) ? { who, top } : null;
}

export function medals(S) {
  const all = S.players.filter((p) => p.tally), champs = all.filter((p) => p.place === 1), played = all.filter((p) => p.tally.turns > 1), M = T.medals, out = [];
  const give = (icon, found, title, text) => { if (found) out.push({ icon, title, who: found.who.map((p) => (p.id === S.me ? T.you : esc(p.name))).join(" + "), text }); };
  if (champs.length && S.winReason === "exact") give("🧠", { who: champs }, M.brain[0], M.brain[1](Math.max(1, champs[0].tally.turns)));
  const pen = best(all, (p) => p.tally.x ?? 0), pos = best(all, (p) => p.tally.pos), cmp = best(all, (p) => p.tally.cmp);
  give("🌪️", pen, M.pen[0], M.pen[1](pen?.top));
  give("🧭", pos, M.pos[0], M.pos[1](pos?.top));
  give("🔎", cmp, M.cmp[0], M.cmp[1](cmp?.top));
  const near = best(all.filter((p) => right(p) < 5), right, 2);
  give("🤏", near, M.near[0], M.near[1](near?.top));
  if (played.length > 1) {
    const quick = best(played, (p) => 1e7 - Math.round(slow(p) / 100)), long = best(played, (p) => p.tally.slow, 8000);
    give("⚡", quick, M.fast[0], M.fast[1](clock(quick ? slow(quick.who[0]) : 0)));
    give("🗿", long, M.slow[0], M.slow[1](clock(long?.top ?? 0)));
  }
  const fan = best(all, (p) => loved(p).most, 3);
  if (fan?.who.length === 1) { const { c, most } = loved(fan.who[0]); give("💘", fan, M.fan[0](T.colors[c]), M.fan[1](most)); }
  return out;
}

export function endStats(S) {
  const all = S.players.filter((p) => p.tally), turns = all.reduce((n, p) => n + p.tally.turns, 0), rounds = Math.max(0, ...all.map((p) => p.tally.turns));
  const fact = (value, name) => `<div><b>${value}</b><small>${name}</small></div>`;
  return `<div class="facts">${fact(clock(S.ms), T.st.time)}${fact(rounds, T.st.rounds(rounds))}${fact(turns, T.st.turns(turns))}</div>
    <h3>${T.st.medals}</h3><ul class="medals">${medals(S).map((m) => `<li><i aria-hidden="true">${m.icon}</i><span><b>${m.title}</b><strong>${m.who}</strong><small>${m.text}</small></span></li>`).join("")}</ul>
    <h3>${T.st.each}</h3>${[...all].sort((a, b) => (a.place || 9) - (b.place || 9)).map((p) => `<section class="sheet"><h4>${p.place === 1 ? "🏆 " : p.place && S.players.length > 2 ? `${["🥈", "🥉", "4º"][p.place - 2]} ` : ""}${p.id === S.me ? T.you : esc(p.name)}${p.bot ? " 🤖" : ""}</h4>
      <p><small>${T.st.real}</small><span>${p.tiles.map((t) => chip(t.n)).join("")}</span></p>
      ${p.guess && right(p) < 5 ? `<p><small>${T.st.guess}</small><span>${p.guess.map((n, i) => chip(n, "", n === p.tiles[i].n ? "" : "miss")).join("")}</span></p>` : ""}
      ${p.tally.got.length ? `<p><small>${T.st.got}</small><span class="tiny">${p.tally.got.map((n) => chip(n)).join("")}</span></p>` : ""}
      <div class="facts">${fact(p.tally.pos, T.st.pos)}${fact(p.tally.cmp, T.st.cmp)}${fact(p.tally.x ?? "–", T.st.x)}${fact(clock(slow(p)), T.st.avg)}</div></section>`).join("")}`;
}
