import { createServer } from "node:http";
import { WebSocketServer } from "ws";

export function createGameServer(rooms, fallback) {
  const server = createServer((req, res) => {
    if (req.url === "/api/saude") {
      res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
      return res.end('{"ok":true}');
    }
    if (req.url === "/api/salas") {
      res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
      return res.end(JSON.stringify(rooms.publicRooms()));
    }
    if (req.url === "/api/dados") { // médias de como se joga, sem nada pessoal
      res.writeHead(200, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
      return res.end(JSON.stringify(rooms.diary.summary(), null, 2));
    }
    if (fallback) return fallback(req, res);
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    res.end("Página não encontrada");
  });
  const wss = new WebSocketServer({ server, path: "/ws", maxPayload: 4096 });
  wss.on("connection", (ws) => rooms.connect(ws));
  return server;
}
