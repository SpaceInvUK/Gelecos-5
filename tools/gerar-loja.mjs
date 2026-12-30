// Desenvolvimento: refaz os ícones do site e do app Android e as imagens fixas da loja (loja/). Precisa do Playwright.
// O geleco sai do mesmo motor 3D do jogo, em tamanho grande.
import { createRequire } from "node:module";
import { mkdir, readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join } from "node:path";
const { chromium } = createRequire(process.env.PLAYWRIGHT_DIR ?? import.meta.url)("playwright");
const root = join(import.meta.dirname, ".."), res = join(root, "android/app/src/main/res");
const TYPES = { ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".webp": "image/webp", ".woff2": "font/woff2" };
const PAGE = `<!DOCTYPE html><meta charset="utf-8"><link rel="stylesheet" href="/style.css"><style>body{min-height:0;margin:0;background:none!important}body::before{display:none!important}#art{position:relative;overflow:hidden}#art svg{overflow:visible}*{animation:none!important}</style><div id="art"></div>
<script type="module">
import { createStage } from "/gel3d.js"; import { jelly } from "/jelly.js";
const cv = document.createElement("canvas"); cv.style.cssText = "width:600px;height:684px;position:fixed;left:-2000px"; document.body.append(cv);
const s = createStage(cv, { keep: true, solo: true, face: false }); s.resize(); const pics = [];
for (let c = 0; c < 5; c++) { s.clear(); s.draw({ c, x: 0, y: 0, w: 600 }); pics.push(cv.toDataURL("image/png")); }
const one = (c, mood, w, css = "") => '<div style="position:absolute;width:' + w + 'px;' + css + '">' + jelly(c, 0, { mood, label: "" }).replace(/img\\/geleco\\d\\.webp/, pics[c]) + "</div>";
const SKY = "linear-gradient(168deg,#2fc3f5,#6f7dfb 55%,#b565f3 85%,#f67fc4)";
window.draw = async (kind, size) => {
  const art = document.querySelector("#art");
  if (kind === "destaque") {
    art.style.cssText = "width:1024px;height:500px;background:" + SKY;
    art.innerHTML = '<div style="position:absolute;left:0;right:0;top:24px;display:flex;justify-content:center;font-size:138px"><h1 class="brand" style="margin:0;font-size:165px"><span><b>G</b><b>E</b><b>L</b><b>E</b><b>C</b><b class="o"></b><b>S</b></span></h1></div>'
      + [[0, "feliz", 172, 60, 34], [2, "curioso", 184, 238, 14], [1, "feliz", 214, 405, -4], [4, "normal", 184, 602, 14], [3, "sapeca", 172, 792, 34]].map(([c, m, w, x, y]) => one(c, m, w, "left:" + x + "px;bottom:" + -y + "px")).join("");
  } else {
    // "frente" segue a área segura dos ícones do Android; os outros são quadrados cheios.
    const w = size * { frente: 0.52, mono: 0.52, cheio: 0.68, recorte: 0.56 }[kind];
    art.style.cssText = "width:" + size + "px;height:" + size + "px;background:" + (kind === "frente" || kind === "mono" ? "none" : SKY) + (kind === "mono" ? ";filter:grayscale(1) contrast(9) invert(1)" : "");
    art.innerHTML = one(1, "feliz", w, "left:" + (size - w) / 2 + "px;top:" + (size - w * 1.14) / 2 + "px");
  }
  await document.fonts.ready; await Promise.all([...document.querySelectorAll("image")].map((i) => i.decode?.().catch(() => {})));
  await new Promise((ok) => setTimeout(ok, 250));
};
window.ready = true;
</script>`;
const server = createServer(async (req, out) => {
  if (req.url === "/") return out.setHeader("content-type", "text/html"), out.end(PAGE);
  try { const body = await readFile(join(root, "public", req.url)); out.setHeader("content-type", TYPES[extname(req.url)] ?? ""); out.end(body); } catch { out.writeHead(404).end(); }
}).listen(0);
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] }), page = await browser.newPage({ viewport: { width: 1100, height: 1100 } });
page.on("pageerror", (e) => console.log(e.message));
await page.goto(`http://localhost:${server.address().port}/`);
await page.waitForFunction(() => window.ready);
await mkdir(join(root, "loja"), { recursive: true });
for (const [kind, size, path] of [
  ["cheio", 512, "loja/icone-512.png"], ["destaque", 0, "loja/destaque-1024x500.png"],
  ["cheio", 192, "public/img/icone-192.png"], ["cheio", 512, "public/img/icone-512.png"], ["recorte", 512, "public/img/icone-recorte.png"],
  ["frente", 432, join(res, "drawable-nodpi/icone_frente.png")], ["cheio", 192, join(res, "mipmap-xxxhdpi/icone.png")],
]) {
  await page.evaluate(([k, s]) => window.draw(k, s), [kind, size]);
  await page.locator("#art").screenshot({ path: path.startsWith("/") ? path : join(root, path), omitBackground: true });
}
await browser.close(); server.close();
