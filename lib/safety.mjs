// Convivência nas salas públicas: nomes ofensivos, denúncias e bloqueios.
import { randomInt } from "node:crypto";

// Palavras inteiras que não valem como nome. `BITS` valem também no meio de outra palavra, por isso só entram as inconfundíveis.
const WORDS = "puta puto cu porra piroca rola buceta xota viado viadinho bicha sapatao vadia vagabunda arrombado otario corno macaco penis vagina sexo porno pinto cazzo troia frocio ricchione figa culo stronzo stronza zoccola tette pene fuck shit cunt cock dick pussy bitch whore slut fag nigga porn sex rape tits anal hitler nazi mierda polla coño cono verga maricon zorra culero joto pija pendejo cabron pedo pedofilo pedofilia".split(" ");
const BITS = "caralh putinh bucet arrombad fdpta vaffanc cazzo stronz puttan fuck nigger faggot motherf pornhub hitler nazist pedofil hijodeput hijueput chingad gilipoll siegheil whitepower heilh".split(" ");
const LEET = { 0: "o", 1: "i", 3: "e", 4: "a", 5: "s", 7: "t", "@": "a", $: "s", "!": "i" };
const plain = (raw) => String(raw ?? "").toLowerCase().replace(/[013457@$!]/g, (k) => LEET[k]).normalize("NFD").replace(/\p{M}/gu, "");

/** O nome pode aparecer para estranhos? */
export function decent(raw) {
  const text = plain(raw), parts = text.split(/[^\p{L}]+/u).filter(Boolean), glued = parts.join("");
  // "p u t a" e "p.u.t.a": letras soltas contam como uma palavra só.
  const words = parts.every((p) => p.length < 2) ? [glued] : parts, bad = (w) => WORDS.includes(w) || WORDS.includes(w.replace(/(.)\1+/gu, "$1"));
  return !words.some(bad) && !BITS.some((b) => glued.includes(b));
}

export const WHYS = ["name", "rude", "cheat"];
/** Denúncias desde que o servidor acordou. Cada pessoa conta uma vez por motivo; duas pessoas diferentes tiram o nome de quem foi denunciado. */
export class Safety {
  constructor({ need = 2, log = (note) => console.log("DENUNCIA", JSON.stringify(note)) } = {}) { Object.assign(this, { need, log, seen: new Map(), taken: new Set() }); }
  key(tag, name) { return `${tag}|${plain(name)}`; }
  allowed(tag, name) { return decent(name) && !this.taken.has(this.key(tag, name)); }
  /** Devolve true quando o nome deve sair da tela de todos. */
  report(from, target, why) {
    const key = `${target.tag}|${why}|${why === "name" ? plain(target.name) : ""}`, who = this.seen.get(key) ?? new Set();
    if (who.has(from)) return false;
    if (this.seen.size > 5000) this.seen.delete(this.seen.keys().next().value);
    this.seen.set(key, who.add(from));
    this.log({ motivo: why, nome: target.name, pessoa: target.tag, vezes: who.size });
    if (why !== "name" || who.size < this.need) return false;
    this.taken.add(this.key(target.tag, target.name));
    return true;
  }
  freshName() { return `Geleco ${randomInt(100, 1000)}`; }
}
