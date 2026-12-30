// Estatísticas em texto: cada partida terminada vira linhas de um CSV, uma por jogador, sem nome, sala nem aparelho.
// Com DADOS_TOKEN configurado na hospedagem, elas vão sozinhas para o ramo `dados` do GitHub, um arquivo por mês.
const COLUMNS = ["partida", "dia", "jogadores", "bots", "nivel", "relogio", "modo", "rodadas", "segundos", "fim", "ordem", "quem", "rookie", "venceu", "lugar", "declarou", "turnos", "segundos_por_turno", "dicas_posicao", "dicas_pontinhos", "riscos"];
const HEAD = `${COLUMNS.join(",")}\n`, KEEP = 4000;

/** `ordem`: 1 = quem começou. `fim`: acertou, sobrou (os outros erraram ou saíram), tempo (acabou o relógio final), so_bots. Vazio = não se aplica. */
export function rows(room, id) {
  const n = room.players.length, first = Math.max(0, room.players.findIndex((p) => p.id === room.first)), c = room.run;
  const clock = !c ? "padrao" : c.off ? "desligado" : `${c.think}-${c.turn}-${c.clue}`;
  return room.players.map((p, i) => {
    const t = p.tally;
    return [id, new Date(room.endedAt).toISOString().slice(0, 10), n, room.players.filter((q) => q.bot).length, room.players.some((q) => q.bot) ? room.level ?? "facil" : "", clock, room.mode ?? "mixed", Math.max(0, ...room.players.map((q) => q.tally.turns)), Math.round((room.endedAt - room.startedAt) / 1000),
      { exact: "acertou", last: "sobrou", time: "tempo", bots: "so_bots" }[room.winReason] ?? "", ((i - first + n) % n) + 1, p.bot ? "bot" : "pessoa", p.rk ? "sim" : "nao", p.place === 1 ? "sim" : "nao", p.place || "",
      p.left && !p.after ? "saiu" : !p.guess ? "nao" : p.guess.every((n, k) => n === p.tiles[k]) ? "certo" : "errado", t.turns, t.turns ? Math.round(t.ms / t.turns / 1000) : "", t.pos, t.cmp, t.x ?? ""].join(",");
  });
}

export class Journal {
  constructor({ token = process.env.DADOS_TOKEN, repo = process.env.DADOS_REPO || "SpaceInvUK/Gelecos-5", branch = "dados", wait = 4000, fetch = globalThis.fetch } = {}) {
    Object.assign(this, { token, repo, branch, wait, fetch, lines: [], queue: [], fails: 0 });
  }
  text() { return HEAD + this.lines.map((l) => `${l}\n`).join(""); }
  add(list) {
    this.lines.push(...list);
    if (this.lines.length > KEEP) this.lines.splice(0, this.lines.length - KEEP);
    if (!this.token) return;
    this.queue.push(...list);
    this.#soon(this.wait);
  }
  #soon(ms) { this.timer ??= setTimeout(() => { this.timer = null; this.flush(); }, ms); }
  /** Junta o que está na fila ao arquivo do mês. Se falhar, a fila espera e tenta de novo, cada vez mais devagar. */
  async flush() {
    if (!this.queue.length || this.busy) return;
    this.busy = true;
    const month = this.queue[0].split(",")[1].slice(0, 7), sending = this.queue.filter((l) => l.split(",")[1].startsWith(month));
    try {
      await this.#append(`partidas/${month}.csv`, sending);
      this.queue = this.queue.filter((l) => !sending.includes(l));
      this.fails = 0;
    } catch (err) {
      this.fails++;
      console.error("Estatísticas não enviadas:", err.message);
    }
    this.busy = false;
    if (this.queue.length && this.fails < 8) this.#soon(this.wait * 2 ** this.fails);
  }
  async #append(path, lines) {
    const url = `https://api.github.com/repos/${this.repo}/contents/${path}`, headers = { authorization: `Bearer ${this.token}`, accept: "application/vnd.github+json", "user-agent": "gelecos", "x-github-api-version": "2022-11-28" };
    const found = await this.fetch(`${url}?ref=${this.branch}`, { headers, signal: AbortSignal.timeout(20_000) });
    if (!found.ok && found.status !== 404) throw new Error(`leitura ${found.status}`);
    const old = found.ok ? await found.json() : null, before = old ? Buffer.from(old.content, "base64").toString("utf8") : HEAD;
    const fresh = lines.filter((l) => !before.includes(`\n${l}\n`)); // se a resposta se perdeu, a linha já está lá
    if (!fresh.length) return;
    const body = JSON.stringify({ message: "Estatísticas de uma partida", branch: this.branch, content: Buffer.from(before + fresh.map((l) => `${l}\n`).join("")).toString("base64"), ...(old && { sha: old.sha }) });
    const saved = await this.fetch(url, { method: "PUT", headers, body, signal: AbortSignal.timeout(20_000) });
    if (!saved.ok) throw new Error(`gravação ${saved.status}`);
  }
}
