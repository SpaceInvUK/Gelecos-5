// Entre uma jogada e outra quase nada muda na mesa: o servidor manda só as partes diferentes.

/** Compara com o que já foi enviado (`sent`, um Map por conexão) e devolve as partes novas. */
export function pack(sent, view) {
  const { players, log, ...rest } = view, delta = {};
  const parts = { ...rest, seats: players.length };
  players.forEach((p, i) => { parts[`p${i}`] = p; });
  for (const [key, value] of Object.entries(parts)) {
    const json = JSON.stringify(value);
    if (sent.get(key) !== json) { sent.set(key, json); delta[key] = value ?? null; }
  }
  // O histórico só cresce: vai apenas o final, a partir da primeira linha diferente.
  const lines = log.map((e) => JSON.stringify(e)), old = sent.get("log") ?? [];
  let from = 0;
  while (from < lines.length && from < old.length && lines[from] === old[from]) from++;
  if (from < lines.length || lines.length !== old.length || !old.length) { delta.from = from; delta.log = log.slice(from); }
  sent.set("log", lines);
  return delta;
}

/** Junta as partes novas ao estado anterior, sem alterar o antigo. */
export function merge(state, delta) {
  const { from = 0, log, seats = state?.players.length, ...rest } = delta;
  const next = { ...state, log: log ? [...(state?.log.slice(0, from) ?? []), ...log] : state.log };
  next.players = Array.from({ length: seats }, (_, i) => rest[`p${i}`] ?? state.players[i]);
  for (const [key, value] of Object.entries(rest)) if (!/^p\d$/.test(key)) next[key] = value;
  return next;
}
