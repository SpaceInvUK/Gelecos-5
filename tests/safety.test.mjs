import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { once } from "node:events";
import { after, test } from "node:test";
import WebSocket from "ws";
import { createGameServer } from "../lib/http.mjs";
import { assetLinks, movedTo } from "../lib/moved.mjs";
import { Rooms, tags } from "../lib/rooms.mjs";
import { Safety, decent } from "../lib/safety.mjs";
import { memoryStore } from "../lib/stores.mjs";
import { merge } from "../public/sync.js";

test("nomes ofensivos são recusados, e nomes comuns passam", () => {
  for (const bad of ["Puta", "p u t a", "P.U.T.A", "puuuta", "c4ralh0", "FUCK", "xXfuckerXx", "sh1t", "Hitler", "coño", "cabrón", "stronzo", "h1tl3r88"]) assert.equal(decent(bad), false, bad);
  for (const ok of ["Ana", "Rolando", "Cuca", "Scunthorpe", "Disputa", "Bia 2", "Leo10", "Concha", "Analu", "Dickens", "Cássio", "Penélope", "Zé", "Nicolò", "José", "李", "Sussex", "Computação", "Culebra", "🐸"]) assert.equal(decent(ok), true, ok);
});

test("duas pessoas diferentes tiram um nome; a mesma pessoa conta uma vez", () => {
  const notes = [], s = new Safety({ log: (n) => notes.push(n) }), who = { tag: "alvo", name: "Chatão" };
  assert.equal(s.report("a", who, "name"), false);
  assert.equal(s.report("a", who, "name"), false);
  assert.equal(s.allowed("alvo", "Chatão"), true);
  assert.equal(s.report("b", who, "name"), true);
  assert.equal(s.allowed("alvo", "chatao"), false);
  assert.equal(s.allowed("outra", "Chatão"), true, "outra pessoa com o mesmo nome não é punida");
  assert.equal(s.report("c", who, "cheat"), false);
  assert.equal(notes.length, 3);
});

test("a lista de bloqueados aceita só apelidos válidos", () => {
  assert.deepEqual(tags(["abcdefghijkl", "abcdefghijkl", "curto", 5, null, "<script>xxxx"]), ["abcdefghijkl"]);
  assert.deepEqual(tags("x"), []);
  assert.equal(tags(Array.from({ length: 90 }, (_, i) => String(i).padStart(12, "0"))).length, 40);
});

test("mudança de endereço: leva o código da sala junto e só aceita https", () => {
  assert.equal(movedTo("/?sala=BCDF", undefined), null);
  assert.equal(movedTo("/?sala=BCDF", "https://novo.example/x"), "https://novo.example/?sala=BCDF");
  assert.equal(movedTo("//mau.example/", "https://novo.example"), "https://novo.example/");
  assert.equal(movedTo("/", "http://novo.example"), null);
});

test("a prova do app só aceita impressões digitais bem escritas", async () => {
  const print = Array(32).fill("AB").join(":"), base = assetLinks("").flatMap((k) => k.target.sha256_cert_fingerprints);
  assert.deepEqual(assetLinks(`${print.toLowerCase()}, lixo`)[0].target.sha256_cert_fingerprints, [...base, print]);
  const gradle = await readFile(new URL("../android/app/build.gradle", import.meta.url), "utf8");
  assert.ok(gradle.includes(`applicationId "${assetLinks(print)[0].target.package_name}"`));
});

// ---------- com o servidor ----------
const open = [];
after(() => open.forEach((f) => f()));
async function boot() {
  const rooms = new Rooms(memoryStore(), { safety: new Safety({ log() {} }) }), server = createGameServer(rooms).listen(0);
  await once(server, "listening");
  open.push(() => { rooms.shutdown(); server.closeAllConnections(); server.close(); });
  const port = server.address().port;
  const player = async (name, first) => {
    const ws = new WebSocket(`ws://localhost:${port}/ws`), inbox = [], key = name.normalize("NFD").replace(/\W/g, "").padEnd(24, "x"), me = { inbox };
    ws.on("message", (raw) => { const m = JSON.parse(raw); if (m.t === "state") me.s = merge(me.s, m.d); inbox.push(m); });
    await once(ws, "open");
    me.send = (m) => ws.send(JSON.stringify(m));
    me.until = async (ok) => { for (const end = Date.now() + 3000; Date.now() < end; await new Promise((r) => setTimeout(r, 5))) { const got = ok(); if (got) return got; } throw new Error(`${name}: ${JSON.stringify(inbox).slice(-300)}`); };
    me.go = (m) => { inbox.length = 0; me.send({ name, token: key, profile: key, slim: true, ...m }); return me.until(() => inbox.find((k) => k.t === "hello" || k.t === "err")); };
    if (first) me.first = await me.go(first);
    return me;
  };
  return { player, list: async (b = "") => (await fetch(`http://localhost:${port}/api/salas${b}`)).json() };
}

test("bloquear esconde o nome e separa as duas pessoas nas salas públicas, dos dois lados", async () => {
  const { player, list } = await boot(), ana = await player("Ana", { t: "create", open: true }), code = ana.first.code, bia = await player("Bia", { t: "join", code });
  assert.equal(bia.first.t, "hello");
  await ana.until(() => ana.s?.players.length === 2);
  ana.send({ t: "block", id: 2 });
  const { tag, name } = await ana.until(() => ana.inbox.find((m) => m.t === "blocked"));
  assert.equal(name, "Bia");
  await ana.until(() => ana.s.players[1].name === "");
  assert.equal(bia.s.players[0].name, "Ana", "quem foi bloqueado não percebe");
  assert.ok(!JSON.stringify([ana.s, bia.s]).includes(tag), "o apelido não aparece no estado da mesa");
  // Em outra sala: nem quem bloqueou entra na dela, nem ela entra na de quem bloqueou.
  const cid = await player("Cid", { t: "create", open: true });
  assert.equal((await bia.go({ t: "join", code: cid.first.code })).t, "hello");
  await cid.until(() => cid.s?.players.length === 2);
  assert.equal((await ana.go({ t: "join", code: cid.first.code, mute: [tag] })).key, "blockedRoom");
  assert.ok((await list()).some((r) => r.code === cid.first.code));
  assert.ok(!(await list(`?b=${tag}`)).some((r) => r.code === cid.first.code), "a sala dela some da lista");
  const mine = await ana.go({ t: "create", open: true, mute: [tag] });
  assert.equal((await bia.go({ t: "join", code: mine.code })).key, "blockedRoom");
  // Sala privada é entre conhecidos: o código continua valendo.
  const own = await ana.go({ t: "create", mute: [tag] });
  assert.equal((await bia.go({ t: "join", code: own.code })).t, "hello");
});

test("sala pública recusa nome ofensivo; dois avisos trocam o nome para todos", async () => {
  const { player } = await boot(), rude = await player("Porra", { t: "create", open: true });
  assert.equal(rude.first.key, "badName");
  assert.equal((await rude.go({ t: "create" })).t, "hello", "em sala privada, entre amigos, vale");
  const ana = await player("Ana", { t: "create", open: true }), code = ana.first.code, bia = await player("Bia", { t: "join", code }), bad = await player("Feioso", { t: "join", code });
  await bia.until(() => bia.s?.players.length === 3);
  for (const p of [ana, bia]) p.send({ t: "report", id: 3, why: "name" });
  await bad.until(() => /^Geleco \d+$/.test(bad.s.players[2].name));
  assert.equal((await bad.go({ t: "create", open: true })).key, "badName");
  ana.inbox.length = 0;
  ana.send({ t: "report", id: 1, why: "rude" });
  assert.equal((await ana.until(() => ana.inbox.find((m) => m.t === "err"))).key, "notNow", "ninguém denuncia a si mesmo");
  ana.send({ t: "report", id: 2, why: "inventado" });
  await ana.until(() => ana.inbox.some((m) => m.key === "badAction"));
});
