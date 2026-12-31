// Guarda uma cópia do jogo no aparelho. Com o servidor acordado, tudo vem dele, sempre na versão mais nova;
// com ele dormindo (ou sem internet), o jogo abre da cópia na hora e mostra a tela "ligando o servidor".
// A cópia é trocada inteira, de uma vez: nunca mistura arquivos de versões diferentes.
const FILES = ["./", "app.js", "boot.js", "crowd.js", "deduce.js", "gear.js", "gel3d.js", "i18n.js", "icons.js", "jelly.js", "motion.js", "shop.js", "sound.js", "start.js", "stats.js", "sync.js", "turn.js", "voices.js", "wake.js", "wheel.js",
  "vendor/qrcode.js", "style.css", "favicon.svg", "fonts/baloo2.woff2", "fonts/titan-one.woff2", ...[0, 1, 2, 3, 4].map((c) => `img/geleco${c}.webp`), "img/abertura.webp",
  ...["diamantes", "disco", "gibi", "glitter", "grafite", "holo", "neon", "noite", "ouro", "respingos"].map((f) => `img/fundos/${f}.svg`)];
const PRE = "gelecos-", DONE = "copia-pronta", PATIENCE = 2000;
const asleep = new Set(); // páginas abertas a partir da cópia

addEventListener("install", () => skipWaiting());
addEventListener("activate", (e) => e.waitUntil(clients.claim()));

const copies = async () => (await caches.keys()).filter((n) => n.startsWith(PRE)).sort().reverse();
async function newest() {
  for (const name of await copies()) { const box = await caches.open(name); if (await box.match(DONE)) return box; }
  return null;
}
const kept = async (what) => (await newest())?.match(what, { ignoreSearch: true, ignoreVary: true });

async function page(e) {
  const old = await kept("./");
  if (!old) return fetch(e.request);
  // A hospedagem mostra uma página própria enquanto liga: só vale a resposta que é mesmo o jogo.
  const live = fetch(e.request).then(async (r) => (r.type === "opaqueredirect" ? r : r.ok && (await r.clone().text()).includes("boot.js") ? r : null)).catch(() => null);
  const res = await Promise.race([live, new Promise((ok) => setTimeout(ok, PATIENCE))]);
  if (res) return res;
  asleep.add(e.resultingClientId);
  return old;
}
async function file(e) {
  if (asleep.has(e.clientId)) { const old = await kept(e.request); if (old) return old; }
  try {
    const res = await fetch(e.request);
    const page = (res.headers.get("content-type") ?? "").includes("text/html"); // a hospedagem ligando, no lugar do arquivo
    if (res.ok && !page) return res;
    return (await kept(e.request)) ?? res;
  } catch (err) {
    const old = await kept(e.request);
    if (old) return old;
    throw err;
  }
}
addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/") || url.pathname === "/ws" || url.pathname.endsWith("/sw.js")) return;
  if (e.request.mode === "navigate" && !["/", "/index.html"].includes(url.pathname)) return; // a página de privacidade vem sempre do servidor
  e.respondWith(e.request.mode === "navigate" ? page(e) : file(e));
});

// O jogo avisa quando está tudo calmo: hora de renovar a cópia (o que não mudou nem é baixado de novo).
async function save(client) {
  const old = await newest(), name = PRE + Date.now(), box = await caches.open(name);
  try {
    let changed = false;
    await Promise.all(FILES.map(async (path) => {
      const res = await fetch(path, { cache: "no-cache" }), was = await old?.match(path, { ignoreVary: true });
      if (!res.ok || (path === "./" && !(await res.clone().text()).includes("boot.js"))) throw new Error(path);
      if (was && was.headers.get("etag") !== res.headers.get("etag")) changed = true;
      await box.put(path, res);
    }));
    await box.put(DONE, new Response("1"));
    for (const other of await copies()) if (other !== name) await caches.delete(other);
    if (changed && asleep.has(client?.id)) client.postMessage("versao-nova");
  } catch { await caches.delete(name); }
}
addEventListener("message", (e) => { if (e.data === "guardar") e.waitUntil(save(e.source)); });
