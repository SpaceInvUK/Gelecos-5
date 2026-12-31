// Passe de progresso: o servidor assina vitórias, partidas, moedas e compras, e o aparelho da pessoa guarda.
// Assim os prêmios sobrevivem a uma hospedagem que apaga a memória quando dorme.
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { modern } from "./wallet.mjs";

// No Render, o identificador do serviço é fixo e só ele o conhece. Para trocar: variável PASS_SECRET.
const secret = process.env.PASS_SECRET || process.env.RENDER_SERVICE_ID || randomBytes(32).toString("hex");
const seal = (pid, text) => createHmac("sha256", secret).update(`${pid}|${text}`).digest();

function write(owner, data) {
  const text = Buffer.from(JSON.stringify(data)).toString("base64url");
  return `${text}.${seal(owner, text).toString("base64url")}`;
}
function read(owner, signed) {
  if (typeof signed !== "string" || signed.length > 1600) return null;
  const [text, mark] = signed.split("."), good = seal(owner, text), given = Buffer.from(mark ?? "", "base64url");
  if (given.length !== good.length || !timingSafeEqual(given, good)) return null;
  return JSON.parse(Buffer.from(text, "base64url"));
}
/** Apelido fixo de uma pessoa para as listas de bloqueio: não revela quem é nem serve de chave. */
export const tagOf = (pid) => seal(pid, "bloqueio").toString("base64url").slice(0, 12);
/** Linha do diário de partidas (lib/diary.mjs). */
export const signNote = (note) => write("diario", note);
export const readNote = (signed) => read("diario", signed);

export const signPass = (pid, { wins, games, last, coins, owned, rev, ads, past }) => write(pid, [wins, games, last, coins, owned, rev, ...(ads || past ? [ads ?? 0] : []), ...(past ? [past] : [])]);

/** Devolve o progresso, ou null se o passe não for desta pessoa e deste servidor. */
export function readPass(pid, pass) {
  const kept = read(pid, pass);
  if (!kept) return null;
  const [wins, games, last, coins, owned, rev, ads, past] = kept;
  return modern(rev === undefined ? { wins, games, last } : { wins, games, last, coins, owned, rev, ...(ads && { ads }), ...(past && { past }) });
}
