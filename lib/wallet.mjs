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

/** Moedas de uma partida. `rev` cresce a cada mudança: é como se sabe qual cópia é a mais nova. `fresh`: primeira vez que esta partida paga. */
export function credit(w, match, { coins, won = false, fresh = true }) {
  return { ...w, wins: w.wins + (won ? 1 : 0), games: w.games + (fresh ? 1 : 0), coins: w.coins + coins, last: match, rev: w.rev + 1 };
}
export function purchase(w, id) {
  const good = GOODS.get(id);
  if (!good) throw new GameError("noItem");
  if (w.owned.includes(id)) throw new GameError("haveItem");
  if (w.coins < good.price) throw new GameError("noCoins");
  return { ...w, coins: w.coins - good.price, owned: [...w.owned, id], rev: w.rev + 1 };
}
