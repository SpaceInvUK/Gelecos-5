import { createServer } from "node:http";
import { WebSocketServer } from "ws";
import { GameError } from "./game.mjs";
import { assetLinks } from "./moved.mjs";
import { tags } from "./rooms.mjs";

const json = (res, code, body) => res.writeHead(code, { "content-type": "application/json", "cache-control": "no-store" }).end(JSON.stringify(body));
/** Carteira e compras: { profile, pass, buy?, video? } */
async function shop(rooms, req, res) {
  try {
    let text = "";
    for await (const part of req) if ((text += part).length > 4096) return json(res, 413, { err: "server" });
    json(res, 200, await rooms.shop(JSON.parse(text)));
  } catch (err) {
    const known = err instanceof GameError;
    if (!known && !(err instanceof SyntaxError)) console.error("Falha na loja:", err);
    if (!res.headersSent) json(res, known ? 409 : 400, { err: known ? err.message : "server" });
  }
}

export function createGameServer(rooms, fallback) {
  const server = createServer((req, res) => {
    if (req.url === "/api/saude") {
      res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
      return res.end('{"ok":true}');
    }
    if (req.url.split("?")[0] === "/api/salas") { // ?b= apelidos que esta pessoa bloqueou
      res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
      return res.end(JSON.stringify(rooms.publicRooms(tags(new URLSearchParams(req.url.split("?")[1]).get("b")?.split(",")))));
    }
    if (req.url === "/.well-known/assetlinks.json") { // prova ao Android que o app e o site são da mesma pessoa
      res.writeHead(200, { "content-type": "application/json", "cache-control": "no-cache" });
      return res.end(JSON.stringify(assetLinks()));
    }
    if (req.url === "/api/dados") { // médias de como se joga, sem nada pessoal
      res.writeHead(200, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
      return res.end(JSON.stringify(rooms.diary.summary(), null, 2));
    }
    if (req.url === "/api/partidas.csv") { // uma linha por jogador, desde que o servidor acordou; o histórico fica no GitHub
      res.writeHead(200, { "content-type": "text/csv; charset=utf-8", "cache-control": "no-store" });
      return res.end(rooms.journal.text());
    }
    if (req.url === "/api/perfil" && req.method === "POST") return void shop(rooms, req, res);
    if (fallback) return fallback(req, res);
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    res.end("Página não encontrada");
  });
  const wss = new WebSocketServer({ server, path: "/ws", maxPayload: 4096 });
  wss.on("connection", (ws) => rooms.connect(ws));
  return server;
}
