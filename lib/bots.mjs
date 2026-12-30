// Bots: três níveis, todos feitos de distração e de quanto pensam. Só usam o que uma pessoa naquele lugar veria (viewFor), sem trapacear.
import { candidates } from "../public/deduce.js";
import { alive, dotsOf, viewFor } from "./game.mjs";

// Ponto de partida, até haver partidas suficientes de gente de verdade (lib/diary.mjs ajusta isto).
export const HABITS = { pos: 0.5, think: 4200, bold: 1 };
/**
 * miss = não repara num número; deaf = esquece uma dica; slip = risca um número por engano; ideas = quantas perguntas
 * compara; best = chance de fazer a melhor; nerve = vontade de arriscar em dúvida;
 * shout = quanto demora para conferir e gritar quando acha que descobriu [mínimo, a mais], em ms. Todos podem gritar fora da vez, como as pessoas.
 */
export const LEVELS = {
  facil: { miss: 0.28, deaf: 0.13, slip: 0.018, ideas: 2, best: 0.75, nerve: 1, shout: [11_000, 9000] },
  normal: { miss: 0.12, deaf: 0.05, slip: 0.005, ideas: 4, best: 0.85, nerve: 0.5, shout: [8000, 6000] },
  esperto: { miss: 0.02, deaf: 0, slip: 0, ideas: 14, best: 1, nerve: 0.1, shout: [5000, 4000] },
};
export const levelOf = (room) => LEVELS[room.level] ?? LEVELS.facil;

// Descuidos fixos: o mesmo bot repara (ou não) nos mesmos números durante a partida inteira.
function luck(...parts) {
  let h = 2166136261;
  for (const ch of parts.join("|")) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Números que o bot ainda acha possíveis em cada um dos seus 5 lugares. */
export function beliefs(room, bot) {
  const view = viewFor(room, bot.id, { isOnline: () => true, canSkip: false }), me = view.players.find((p) => p.id === bot.id), key = [room.createdAt, room.game, bot.id];
  const seen = [...view.table], { miss, deaf, slip } = levelOf(room);
  for (const p of view.players) {
    if (p !== me) seen.push(...p.tiles.map((t) => t.n));
    seen.push(...p.slots.flat(), ...p.cmp.flat().map((h) => h.n));
  }
  // Os números das próprias dicas ele sempre risca: estão bem na frente dele.
  const own = new Set([...me.slots.flat(), ...me.cmp.flat().map((h) => h.n)]);
  const lists = candidates({
    tiles: me.tiles, slots: me.slots,
    cmp: me.cmp.map((list) => list.filter((h) => luck(...key, "surdo", h.n) > deaf)),
    seen: seen.filter((n) => own.has(n) || luck(...key, "distraido", n) > miss),
  });
  return lists.map((list) => { const kept = list.filter((n) => luck(...key, "engano", n) > slip); return kept.length ? kept : list; });
}

/** Combinações crescentes possíveis, até `most`. */
function combos(lists, most = 60) {
  const found = [], walk = (i, last, line) => {
    if (found.length >= most) return;
    if (i === 5) return void found.push(line);
    for (const n of lists[i]) if (n > last) walk(i + 1, n, [...line, n]);
  };
  walk(0, 0, []);
  return found;
}

/** Os cinco números, se o bot acha que já sabe (os distraídos podem achar errado). Ninguém espera a vez para gritar. */
export function certain(room, bot) {
  if (room.phase !== "play" || !["reveal", "ask"].includes(room.step) || !alive(bot)) return null;
  const options = combos(beliefs(room, bot), 2);
  return options.length === 1 ? options[0] : null;
}

/** O que o bot faz agora: { a, args, x } (x = quantos números ele já teria riscado). */
export function decide(room, bot, habits = HABITS, rnd = Math.random) {
  const lists = beliefs(room, bot), pick = (list) => list[Math.floor(rnd() * list.length)];
  const x = 60 - lists.flat().length, level = levelOf(room), bold = habits.bold * level.nerve;
  if (room.step !== "ask") {
    const options = combos(lists), k = options.length;
    // Com certeza, quase sempre grita. Em dúvida entre poucas, às vezes arrisca antes da hora.
    const nerve = room.step === "final" ? 1 : k === 1 ? 0.85 : k === 2 ? 0.2 * bold : k <= 4 ? 0.07 * bold : k <= 9 ? 0.02 * bold : 0;
    if (k && rnd() < nerve) return { a: "declare", args: { nums: pick(options) }, x };
    if (room.step === "final") { // todas as listas se contradizem: chuta qualquer fila crescente das suas cores
      const any = combos(bot.tiles.map((n) => Array.from({ length: 12 }, (_, i) => i * 5 + ((n - 1) % 5) + 1)), 400);
      return { a: "declare", args: { nums: pick(any) }, x };
    }
    const colors = room.supply.map((pile, c) => (pile.length ? c : -1)).filter((c) => c >= 0);
    return { a: "reveal", args: { color: pick(colors) }, x };
  }
  // Pensa em algumas perguntas e faz a que parece melhor, como quem não examina todas.
  const ideas = Array.from({ length: level.ideas }, () => {
    const n = pick(room.table);
    if (rnd() < habits.pos) return { args: { n, kind: "pos" }, worth: lists.reduce((s, l) => s + Math.min(l.filter((v) => v < n).length, l.filter((v) => v > n).length), 0) };
    const slot = pick([0, 1, 2, 3, 4]), same = lists[slot].filter((v) => dotsOf(v) === dotsOf(n)).length;
    return { args: { n, kind: "cmp", slot }, worth: Math.min(same, lists[slot].length - same) * 1.6 };
  });
  return { a: "ask", args: ideas.sort((a, b) => b.worth - a.worth)[rnd() < level.best ? 0 : 1].args, x };
}

/** Tempo que ele leva para agir, em milissegundos. */
export function pause(room, habits = HABITS, rnd = Math.random) {
  // Se todas as pessoas já caíram, ninguém quer ficar esperando bot pensar.
  if (!room.players.some((p) => !p.bot && alive(p))) return 500 + rnd() * 500;
  // No relógio final, os bots dividem entre si o tempo que resta: todos conseguem tentar, sem atropelar as pessoas.
  if (room.step === "final") return (Math.max(0, room.due - Date.now()) / (room.players.filter((p) => p.bot && alive(p)).length + 1)) * (0.8 + rnd() * 0.2);
  return (room.step === "reveal" ? 0.55 : 1) * habits.think * (0.7 + rnd() * 0.7);
}
