// Passe de progresso: o servidor assina vitórias e partidas, e o aparelho da pessoa guarda.
// Assim os prêmios sobrevivem a uma hospedagem que apaga a memória quando dorme.
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

// No Render, o identificador do serviço é fixo e só ele o conhece. Para trocar: variável PASS_SECRET.
const secret = process.env.PASS_SECRET || process.env.RENDER_SERVICE_ID || randomBytes(32).toString("hex");
const seal = (pid, text) => createHmac("sha256", secret).update(`${pid}|${text}`).digest();

export function signPass(pid, { wins, games, last }) {
  const text = Buffer.from(JSON.stringify([wins, games, last])).toString("base64url");
  return `${text}.${seal(pid, text).toString("base64url")}`;
}

/** Devolve o progresso, ou null se o passe não for desta pessoa e deste servidor. */
export function readPass(pid, pass) {
  if (typeof pass !== "string" || pass.length > 400) return null;
  const [text, mark] = pass.split("."), good = seal(pid, text), given = Buffer.from(mark ?? "", "base64url");
  if (given.length !== good.length || !timingSafeEqual(given, good)) return null;
  const [wins, games, last] = JSON.parse(Buffer.from(text, "base64url"));
  return { wins, games, last };
}
