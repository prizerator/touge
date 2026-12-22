// Локальный запуск: раздаёт игру и держит комнаты для домашней сети без интернета (логика — public/js/room.js).
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws'; import { makeHub } from './public/js/room.js';
const ROOT = path.dirname(fileURLToPath(import.meta.url)), PORT = +(process.env.PORT || 8700);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain', '.m4a': 'audio/mp4', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.json': 'application/json' };
const PUB = path.join(ROOT, 'public');
const server = http.createServer((q, r) => {
  let u; try { u = decodeURIComponent(q.url.split('?')[0]); } catch { r.writeHead(400).end(); return; }
  if (u === '/') u = '/index.html';
  const base = PUB, f = path.join(base, u);
  if (!f.startsWith(base + path.sep)) { r.writeHead(403).end(); return; }
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404).end('404'); return; } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' }).end(b); });
});
const wss = new WebSocketServer({ server, maxPayload: 8192 }), hub = makeHub();
wss.on('connection', (ws) => {
  ws.alive = true; ws.on('pong', () => { ws.alive = true; }); ws.on('error', () => {});
  const c = hub.connect((s) => ws.readyState === 1 && ws.send(s)); ws.on('message', (raw) => c.recv(String(raw))); ws.on('close', c.close);
});
setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 20000);
server.listen(PORT, () => { console.log(`Игра: http://localhost:${PORT}`); for (const l of Object.values(os.networkInterfaces()).flat()) if (l.family === 'IPv4' && !l.internal) console.log(`Для друзей в той же сети: http://${l.address}:${PORT}`); });
