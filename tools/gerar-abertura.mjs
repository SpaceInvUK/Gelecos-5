// Gera public/img/abertura.webp: o geleco verde da tela de abertura, maior e com o broto inteiro. Uso: node tools/gerar-abertura.mjs (precisa do Playwright)
import { createRequire } from "node:module";
import { readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { join } from "node:path";
const { chromium } = createRequire(process.env.PLAYWRIGHT ?? "/opt/node22/lib/node_modules/")("playwright");
const root = join(import.meta.dirname, "..");
const server = createServer(async (req, out) => {
  if (req.url === "/") return out.setHeader("content-type", "text/html"), out.end("<!DOCTYPE html>");
  try { const body = await readFile(join(root, "public", req.url)); out.setHeader("content-type", "text/javascript"); out.end(body); } catch { out.writeHead(404).end(); }
}).listen(0);
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] }), page = await browser.newPage();
await page.goto(`http://localhost:${server.address().port}/`);
const data = await page.evaluate(async () => {
  const { createStage } = await import("/gel3d.js"), cv = document.createElement("canvas");
  cv.style.cssText = "position:fixed;left:0;top:0;width:900px;height:1152px"; document.body.append(cv); // 100 x 128, com 14 de folga em cima
  const s = createStage(cv, { keep: true, solo: true, face: false }); s.resize(); s.clear(); s.draw({ c: 0, x: 0, y: 126, w: 900 });
  const small = document.createElement("canvas"); small.width = 440; small.height = 563;
  const g = small.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(cv, 0, 0, 440, 563);
  return small.toDataURL("image/webp", 0.86).split(",")[1];
});
await writeFile(join(root, "public/img/abertura.webp"), Buffer.from(data, "base64"));
await browser.close(); server.close();
