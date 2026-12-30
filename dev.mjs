// Site + jogo em um processo, com salas só na memória. Usado no desenvolvimento e no Render.
import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { brotliCompressSync } from "node:zlib";
import { createGameServer } from "./lib/http.mjs";
import { Rooms } from "./lib/rooms.mjs";
import { movedTo } from "./lib/moved.mjs";
import { memoryStore } from "./lib/stores.mjs";

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".webp": "image/webp", ".woff2": "font/woff2", ".png": "image/png", ".webmanifest": "application/manifest+json" };
const root = join(import.meta.dirname, "public");

const files = new Map();
async function load(file) {
  const { mtimeMs } = await stat(file), kept = files.get(file);
  if (kept?.mtimeMs === mtimeMs) return kept;
  const body = await readFile(file), tag = createHash("sha256").update(body).digest("hex").slice(0, 16);
  const page = { mtimeMs, body, tag, etag: `W/"${tag}"`, small: /\.(html|js|css|svg|webmanifest)$/.test(file) ? brotliCompressSync(body) : null };
  files.set(file, page);
  return page;
}

const server = createGameServer(new Rooms(memoryStore()), async (req, res) => {
  const home = extname(req.url.split("?")[0]) in { "": 1, ".html": 1 } && movedTo(req.url);
  if (home) return res.writeHead(302, { location: home, "cache-control": "no-store" }).end();
  const path = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname));
  try {
    const file = join(root, path === "/" ? "index.html" : path);
    const page = await load(file), small = page.small && /\bbr\b/.test(req.headers["accept-encoding"] ?? "");
    // Quem volta só baixa o que mudou.
    const head = { etag: page.etag, "cache-control": "no-cache", vary: "accept-encoding" };
    if (req.headers["if-none-match"]?.includes(page.tag)) return res.writeHead(304, head).end();
    res.writeHead(200, { ...head, "content-type": TYPES[extname(file)] ?? "application/octet-stream", ...(small && { "content-encoding": "br" }) });
    res.end(small ? page.small : page.body);
  } catch {
    res.writeHead(404).end("404");
  }
});
const port = Number(process.env.PORT) || 3000;
server.listen(port, () => console.log(`Gelecos em http://localhost:${port}`));
