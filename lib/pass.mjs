// Passe de progresso: o servidor assina vitórias e partidas, e o aparelho da pessoa guarda.
// Assim os prêmios sobrevivem a uma hospedagem que apaga a memória quando dorme.
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

// No Render, o identificador do serviço é fixo e só ele o conhece. Para trocar: variável PASS_SECRET.
const secret = process.env.PASS_SECRET || process.env.RENDER_SERVICE_ID || randomBytes(32).toString("hex");
const seal = (pid, text) => createHmac("sha256", secret).update(`${pid}|${text}`).digest();

function write(owner, data) {
  const text = Buffer.from(JSON.stringify(data)).toString("base64url");
  return `${text}.${seal(owner, text).toString("base64url")}`;
}
function read(owner, signed) {
  if (typeof signed !== "string" || signed.length > 400) return null;
  const [text, mark] = signed.split("."), good = seal(owner, text), given = Buffer.from(mark ?? "", "base64url");
  if (given.length !== good.length || !timingSafeEqual(given, good)) return null;
  return JSON.parse(Buffer.from(text, "base64url"));
}
/** Linha do diário de partidas (lib/diary.mjs). */
export const signNote = (note) => write("diario", note);
export const readNote = (signed) => read("diario", signed);

export const signPass = (pid, { wins, games, last }) => write(pid, [wins, games, last]);

/** Devolve o progresso, ou null se o passe não for desta pessoa e deste servidor. */
export function readPass(pid, pass) {
  const kept = read(pid, pass);
  return kept && { wins: kept[0], games: kept[1], last: kept[2] };
}
