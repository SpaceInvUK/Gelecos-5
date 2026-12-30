// Ajuda dos testes: passa pela preparação (roletas e escolhas) e devolve a partida começando por `first`.
import { expire } from "../lib/game.mjs";

export function deal(room, first, now = Date.now()) {
  while (room.phase === "pick") {
    if (room.step === "wheel2" && first) room.turn = room.players.findIndex((p) => p.id === first);
    room.due = now;
    expire(room, { now });
  }
  return room;
}

/** Passa pela janela de 1 segundo da declaração certa (e, se `no`, deixa a votação acabar sem ninguém querer continuar). */
export function settleDown(room, no = true) {
  if (room.step === "check") expire(room, { now: room.due });
  if (no && room.step === "vote") expire(room, { now: room.due });
  return room;
}
