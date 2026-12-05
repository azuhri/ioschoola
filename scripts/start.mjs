import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { localRoomAPI } from './local-api.mjs';

const port = Number(process.env.PORT ?? 5173);
const host = process.env.HOST || '127.0.0.1';
const site = await readFile(new URL('../demo/io.schoola.html', import.meta.url)).catch(() => {
  console.error('Build belum tersedia. Jalankan npm ci dan npm run build.');
  process.exit(1);
});
const files = new Map();
for (const [name, mime] of [
  ['app-icon-192.png', 'image/png'],
  ['app-icon-512.png', 'image/png'],
  ['mobile.webmanifest', 'application/manifest+json'],
  ['app-worker.js', 'application/javascript; charset=utf-8'],
]) {
  const bytes = await readFile(new URL('../public/' + name, import.meta.url));
  files.set('/' + name, { mime, bytes });
}
const routes = new Set(['/', '/index.html', '/mobile', '/mobile/']);
const api = localRoomAPI();
const server = createServer((request, response) => {
  void api.handle(request, response, () => {
    const path = request.url.split('?')[0];
    const shell = routes.has(path);
    const asset = files.get(path);
    if (!shell && !asset) {
      response.writeHead(404);
      response.end('Halaman tidak ditemukan.');
      return;
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, { Allow: 'GET, HEAD' });
      response.end();
      return;
    }
    response.writeHead(200, {
      'Content-Type': shell ? 'text/html; charset=utf-8' : asset.mime,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      ...(shell ? { 'X-Io-Schoola-Shell': '1', 'X-Ruang-Tumbuh-Shell': '1' } : {}),
    });
    response.end(request.method === 'HEAD' ? undefined : shell ? site : asset.bytes);
  });
});
server.on('close', api.close);
server.on('error', (error) => {
  console.error(error.code === 'EADDRINUSE'
    ? 'Port ' + port + ' sedang digunakan. Atur PORT atau tutup server yang sedang berjalan.'
    : error.message);
  process.exitCode = 1;
});
server.listen(port, host, () => {
  console.log('io.schoola berjalan di http://' + host + ':' + server.address().port);
});
