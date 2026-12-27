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
