// Diário das partidas: como as pessoas jogam, sem dizer quem são. Nada de nomes, salas ou aparelhos.
// Cada partida vira uma linha curta e assinada. O servidor guarda na memória e entrega uma cópia a quem jogou:
// quando a hospedagem dorme e esquece tudo, os aparelhos devolvem as linhas na visita seguinte.
import { randomBytes } from "node:crypto";
import { HABITS } from "./bots.mjs";
import { readNote, signNote } from "./pass.mjs";

const MOST = 3000;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mean = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0);
const round = (v, k = 10) => Math.round(v * k) / k;

/** i: sorteado; b: bots; r: rodadas; s: segundos; p: por pessoa [posição, comparação, riscos (-1 = não veio), declarou (0 não, 1 errou, 2 acertou), segundos por turno] */
export function summarize(room) {
  const people = room.players.filter((p) => !p.bot);
  return {
    i: randomBytes(6).toString("base64url"), b: room.players.length - people.length,
    r: Math.max(0, ...room.players.map((p) => p.tally.turns)), s: Math.round((room.endedAt - room.startedAt) / 1000),
    p: people.map(({ tally: t, guess, id }) => [t.pos, t.cmp, t.x ?? -1, guess ? (room.winnerId === id && room.winReason === "exact" ? 2 : 1) : 0, t.turns ? Math.round(t.ms / t.turns / 1000) : 0]),
  };
}

export class Diary {
  constructor() { this.notes = new Map(); }
  add(note) {
    if (this.notes.has(note.i)) return;
    this.notes.set(note.i, note);
    if (this.notes.size > MOST) this.notes.delete(this.notes.keys().next().value);
    this.sum = null;
  }
  sign(note) { return signNote(note); }
  /** Linhas devolvidas por um aparelho: só valem com a assinatura deste servidor, e repetida não conta duas vezes. */
  restore(list) {
    if (!Array.isArray(list)) return;
    for (const text of list.slice(0, 16)) { const note = readNote(text); if (note) this.add(note); }
  }
  /** Só médias. É o que aparece em /api/dados. */
  summary() {
    if (this.sum) return this.sum;
    const all = [...this.notes.values()], real = all.filter((n) => !n.b), players = all.flatMap((n) => n.p.map((p) => ({ p, b: n.b }))), rows = players.map((k) => k.p).filter((p) => p[0] + p[1] > 0);
    const pos = rows.reduce((a, p) => a + p[0], 0), cmp = rows.reduce((a, p) => a + p[1], 0), said = players.filter((k) => k.p[3]), vs = players.filter((k) => k.b);
    return (this.sum = {
      partidas: all.length, soComGente: real.length, comBots: all.length - real.length, jogadores: players.length,
      rodadasPorPartida: round(mean(all.map((n) => n.r))), minutosPorPartida: round(mean(all.map((n) => n.s / 60))),
      dicasDePosicao: pos + cmp ? `${Math.round((100 * pos) / (pos + cmp))}%` : null, segundosPorTurno: round(mean(rows.map((p) => p[4]))),
      riscosPorPessoa: round(mean(rows.map((p) => p[2]).filter((x) => x >= 0))),
      declararam: said.length, erraramAoDeclarar: said.length ? `${Math.round((100 * said.filter((k) => k.p[3] === 1).length) / said.length)}%` : null,
      vitoriasContraBots: vs.length ? `${Math.round((100 * vs.filter((k) => k.p[3] === 2).length) / vs.length)}%` : null,
      ajusteDosBots: { ...this.habits(rows, said) },
    });
  }
  /** Os bots imitam as pessoas aos poucos: com 20 jogadores registrados, valem meio a meio; com 100, quase só gente. */
  habits(rows, said) {
    if (!rows) return this.summary().ajusteDosBots;
    const trust = rows.length < 8 ? 0 : rows.length / (rows.length + 20), blend = (a, b) => a + (b - a) * trust;
    const pos = rows.reduce((a, p) => a + p[0], 0) / Math.max(1, rows.reduce((a, p) => a + p[0] + p[1], 0));
    const wrong = said.length ? said.filter((k) => k.p[3] === 1).length / said.length : 0.35;
    return { pos: round(blend(HABITS.pos, clamp(pos, 0.2, 0.8)), 100), think: Math.round(blend(HABITS.think, clamp(mean(rows.map((p) => p[4])) * 350, 2500, 7000))), bold: round(blend(HABITS.bold, clamp(wrong / 0.35, 0.4, 2)), 100) };
  }
}
