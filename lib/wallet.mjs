// Carteira de cada pessoa: vitórias, partidas, moedas e compras. Módulo puro; quem guarda é o rooms.mjs.
import { GOODS } from "../public/gear.js";
import { GameError } from "./game.mjs";

export const empty = () => ({ wins: 0, games: 0, last: null, coins: 0, owned: [], rev: 0 });

// Antes das moedas, os prêmios vinham em ordem fixa por "gotas" (1 por partida, 3 por vitória).
const TRAIL = { festa: 1, laco: 3, cartola: 6, gorro: 9, fones: 12, monoculo: 16, coracao: 20, escuros: 24, mergulho: 28, triplo: 32, borboleta: 37, perolas: 42, corrente: 47, cachecol: 52, medalha: 57, tenis: 63, pantufas: 69, botas: 75, patos: 81, skate: 90 };
/** Perfil do tempo das gotas: os prêmios já ganhos continuam da pessoa, e as gotas que sobraram viram moedas. */
export function modern(data) {
  if (!data || data.rev !== undefined) return data;
  const drops = data.games + data.wins * 2, owned = Object.keys(TRAIL).filter((id) => TRAIL[id] <= drops);
  return { ...data, owned, coins: drops - Math.max(0, ...owned.map((id) => TRAIL[id])), rev: data.games };
}

/** Moedas de uma partida. `rev` cresce a cada mudança: é como se sabe qual cópia é a mais nova. `fresh`: a partida acaba de terminar para a pessoa (conta uma só vez). */
export function credit(w, match, { coins, won = false, fresh = true }) {
  return { ...w, wins: w.wins + (won ? 1 : 0), games: w.games + (fresh ? 1 : 0), coins: w.coins + coins, last: match, rev: w.rev + 1 };
}
/** Histórico: [sequência atual, melhor sequência, vitória mais rápida em ms, derretidas, vitórias contra gente]. */
export function record(w, { won, melted, ms, people }) {
  const [run, best, fast, melts, real] = w.past ?? [0, 0, 0, 0, 0], now = won ? run + 1 : 0;
  return { ...w, past: [now, Math.max(best, now), ms && (!fast || ms < fast) ? ms : fast, melts + (melted ? 1 : 0), real + (won && people ? 1 : 0)], rev: w.rev + 1 };
}
/** O que os outros podem ver de alguém. Moedas e compras nunca entram aqui. */
export function career({ wins, games, past = [0, 0, 0, 0, 0] }) {
  const [run, best, fast, melts, real] = past;
  return { games, wins, run, best, fast, melts, real };
}
/** Vídeos com prêmio, no app: quantos por dia, valendo 1 moeda cada um. */
export const VIDEOS = 3;
const today = () => Math.floor(Date.now() / 864e5);
const watched = (w, day) => (w.ads?.[0] === day ? w.ads[1] : 0);
export const videosLeft = (w, day = today()) => VIDEOS - watched(w, day);
/** `left`: quantos restavam quando a pessoa começou a ver. Um pedido repetido (internet ruim) não paga duas vezes. */
export function video(w, left, day = today()) {
  if (!videosLeft(w, day)) throw new GameError("videoLimit");
  if (left !== videosLeft(w, day)) return w;
  return { ...w, coins: w.coins + 1, ads: [day, watched(w, day) + 1], rev: w.rev + 1 };
}
export function purchase(w, id) {
  const good = GOODS.get(id);
  if (!good) throw new GameError("noItem");
  if (w.owned.includes(id)) throw new GameError("haveItem");
  if (w.coins < good.price) throw new GameError("noCoins");
  return { ...w, coins: w.coins - good.price, owned: [...w.owned, id], rev: w.rev + 1 };
}
