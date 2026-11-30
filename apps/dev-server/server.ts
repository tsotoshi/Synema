/**
 * Synema Phase 1B dev server: bundles the test pages and relays messages between devices in a room.
 *   node apps/dev-server/server.ts [--port 5173]
 * iPhone needs HTTPS for the microphone:  cloudflared tunnel --url http://localhost:5173
 * No audio passes through this server: only fingerprints (hashes + times), clock pings and status text.
 */
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { join, extname } from 'node:path';
import { build } from 'esbuild';
import { WebSocketServer, type WebSocket } from 'ws';

const ROOT = new URL('../..', import.meta.url).pathname;
const port = Number(process.argv[process.argv.indexOf('--port') + 1]) || 5173;
const DIST = join(ROOT, 'apps/dev-server/dist');

await build({
  entryPoints: { listener: join(ROOT, 'apps/listener/main.ts'), player: join(ROOT, 'apps/player/main.ts'), 'capture-worklet': join(ROOT, 'packages/web/src/capture-worklet.ts') },
  outdir: DIST, bundle: true, format: 'esm', target: ['safari15', 'chrome110'], sourcemap: true, logLevel: 'warning',
});

const routes: Record<string, string> = {
  '/': 'apps/dev-server/index.html', '/listener': 'apps/listener/index.html', '/player': 'apps/player/index.html', '/shared.css': 'apps/shared.css',
};
const types: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.map': 'application/json', '.mp4': 'video/mp4', '.webm': 'video/webm' };
const now = () => (performance.timeOrigin + performance.now()) / 1000;

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://x');
  let file = routes[url.pathname];
  if (!file && url.pathname.startsWith('/dist/')) file = join('apps/dev-server/dist', url.pathname.slice(6).replace(/\.\./g, ''));
  if (!file && url.pathname.startsWith('/media/') && process.env.SYNEMA_MEDIA) file = join(process.env.SYNEMA_MEDIA, url.pathname.slice(7).replace(/\.\./g, ''));
  if (!file) { res.writeHead(404).end('not found'); return; }
  try {
    const path = file.startsWith('/') ? file : join(ROOT, file);
    const range = req.headers.range?.match(/bytes=(\d*)-(\d*)/);
    if (range && url.pathname.startsWith('/media/')) { // byte ranges so the test player can seek
      const size = (await stat(path)).size;
      const start = range[1] ? Number(range[1]) : 0, end = range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
      res.writeHead(206, { 'content-type': types[extname(path)] ?? 'application/octet-stream', 'content-range': `bytes ${start}-${end}/${size}`, 'accept-ranges': 'bytes', 'content-length': end - start + 1 });
      createReadStream(path, { start, end }).pipe(res);
      return;
    }
    const body = await readFile(path);
    res.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(body);
  } catch { res.writeHead(404).end('not found'); }
});

const rooms = new Map<string, Set<WebSocket>>();
const wss = new WebSocketServer({ server, path: '/ws' });
wss.on('connection', (ws) => {
  let room: string | null = null;
  ws.on('message', (data) => {
    const text = data.toString();
    let msg: any;
    try { msg = JSON.parse(text); } catch { return; }
    if (msg.type === 'ping') { ws.send(JSON.stringify({ type: 'pong', t0: msg.t0, ts: now() })); return; }
    if (msg.type === 'join') {
      room = String(msg.room).slice(0, 64);
      if (!rooms.has(room)) rooms.set(room, new Set());
      rooms.get(room)!.add(ws);
      console.log(`[relay] ${msg.role} joined room "${room}" (${rooms.get(room)!.size} connected)`);
      return;
    }
    if (!room) return;
    for (const peer of rooms.get(room) ?? []) if (peer !== ws && peer.readyState === 1) peer.send(text);
  });
  ws.on('close', () => { if (room) rooms.get(room)?.delete(ws); });
});

server.listen(port, () => {
  console.log(`Synema dev server on http://localhost:${port}`);
  console.log(`  MacBook player:  http://localhost:${port}/player?room=test`);
  console.log(`  iPhone listener: run "cloudflared tunnel --url http://localhost:${port}" and open <tunnel-url>/listener?room=test`);
});
