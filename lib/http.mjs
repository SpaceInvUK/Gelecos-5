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
    if (fallback) return fallback(req, res);
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    res.end("Página não encontrada");
  });
  const wss = new WebSocketServer({
    server, path: "/ws", maxPayload: 4096,
    // Cada jogada muda pouca coisa: comprimir com memória da mensagem anterior corta quase todo o tráfego.
    perMessageDeflate: { threshold: 256, serverMaxWindowBits: 13, clientNoContextTakeover: true, zlibDeflateOptions: { level: 4, memLevel: 6 } },
  });
  wss.on("connection", (ws) => rooms.connect(ws));
  return server;
}
