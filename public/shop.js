// Loja: o que se vê da carteira, das prateleiras e das moedas do fim da partida. Quem decide a compra é o servidor.
import { ITEMS, WALLS } from "./gear.js";
import { icon } from "./icons.js";
import { T } from "./i18n.js";
import { jelly } from "./jelly.js";

export const coin = () => '<svg class="coin" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17.5" fill="#ffc928" stroke="#2a1c4a" stroke-width="3.4"/><circle cx="20" cy="20" r="12.6" fill="#ffe272" stroke="#e39a00" stroke-width="2"/><path d="M12.8 28c0-9 1-15.5 7.2-15.500S27.2 19 27.2 28q-1.8-1.6-3.6 0-1.8-1.6-3.6 0-1.8-1.6-3.6 0-1.8-1.6-3.6 0z" fill="#e39a00"/><circle cx="17.3" cy="19.5" r="1.9" fill="#fff8d8"/><circle cx="22.7" cy="19.5" r="1.9" fill="#fff8d8"/><path d="M8.5 15.500Q11 9 17 7.5" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/></svg>';
export const purse = (n) => `<span class="purse" role="img" aria-label="${T.balance}: ${n}">${coin()}<b>${n}</b></span>`;
export const swatch = (wall, inner = "") => `<span class="swatch w-${wall.id} ${wall.bling ? "bling" : ""}">${inner}</span>`;

const wears = (look, id) => look.gear.includes(id) || look.wall === id;

function card(good, { coins, owned, look, lang, asking }) {
  const isWall = good.c === undefined, own = !good.price || owned.includes(good.id), on = wears(look, good.id), label = good.name[lang];
  const art = isWall ? swatch(good, jelly(look.avatar, 0, { gear: look.gear, label: "", mood: "feliz" })) : `<span class="swatch dress c${good.c}">${jelly(good.c, 0, { gear: [good.id], label: "" })}</span>`;
  const act = own ? `<button class="btn small ${on ? "alt" : ""}" data-do="equip" data-id="${good.id}" aria-pressed="${on}" aria-label="${label}: ${on ? T.worn : T.wear}">${on ? `${icon("check")} ${T.worn}` : T.wear}</button>`
    : coins < good.price ? `<button class="btn small lack" data-do="poor" data-id="${good.id}" aria-label="${label}: ${T.coins(good.price)}. ${T.lack(good.price - coins)}">${coin()} ${good.price}</button>`
    : `<button class="btn small sun" data-do="buy" data-id="${good.id}" aria-label="${label}: ${T.buy(T.coins(good.price))}">${asking === good.id ? T.buy(good.price) : `${coin()} ${good.price}`}</button>`;
  return `<li class="ware ${own ? "own" : ""} ${on ? "on" : ""}" data-ware="${good.id}">${art}<b>${label[0].toUpperCase()}${label.slice(1)}</b><small>${own ? (good.price ? T.mine : T.free) : coins < good.price ? T.lack(good.price - coins) : isWall ? "&nbsp;" : T.forWho(T.colors[good.c])}</small>${act}</li>`;
}

/** Vídeo com prêmio (só no app): a pessoa escolhe ver, e a linha diz antes o que ela ganha. `state.loading`: procurando um. */
export const videoRow = ({ videos, loading }) => `<div class="video" data-video>${videos ? `<button class="btn small" data-do="video" ${loading ? "disabled" : ""}><span>${icon("play")} ${loading ? T.videoLoad : T.video}</span>${coin()}</button><small>${T.videoLeft(videos)}</small>` : `<small>${T.err.videoLimit}</small>`}</div>`;

/** `tab`: "gear" ou "wall"; `asking`: item à espera do segundo toque, que confirma a compra. */
export function shopPage(state) {
  const { tab, coins } = state, cheap = (a, b) => (a.price ?? 99) - (b.price ?? 99), list = [...(tab === "wall" ? WALLS : ITEMS)].sort(cheap);
  return `<header class="till"><h2>${T.shop}</h2>${purse(coins)}<button class="icon" data-do="close" aria-label="${T.close}" title="${T.close}">${icon("close")}</button></header><p class="hint">${T.shopSay} ${T.howEarn}</p>${state.video}
    <div class="seg tabs" role="group" aria-label="${T.shop}">${[["gear", T.gearTab], ["wall", T.wallTab]].map(([k, t]) => `<button data-do="shoptab" data-tab="${k}" aria-pressed="${tab === k}">${t}</button>`).join("")}</div>
    <ul class="wares">${list.map((good) => card(good, state)).join("")}</ul>`;
}

const toShop = () => `<button class="btn small sun" data-do="shop">${T.shop}</button>`;
/** Moedas ganhas na partida: uma linha por motivo, que cai com um tilintar. */
export function haul(gain, coins, video) {
  if (!gain) return `<div class="haul"><p class="total"><span>${T.balance}</span>${purse(coins)}${toShop()}</p>${video}</div>`;
  const rows = [[gain.play, T.earnPlay], [gain.win, T.earnWin], [gain.beat, T.earnBeat(gain.beat)]].filter(([n]) => n);
  return `<div class="haul">${rows.map(([n, text], i) => `<p class="earn" data-n="${n}" style="animation-delay:${0.5 + i * 0.5}s"><span>${text}</span><b>+${n}</b>${coin()}</p>`).join("")}
    <p class="total"><span>${T.newBalance}</span>${purse(coins)}${toShop()}</p>${video}</div>`;
}
