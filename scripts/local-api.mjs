import { randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { Readable } from 'node:stream';
import { openLocalDB } from '../server/local-db.mjs';
import { handleRoom } from '../server/room.mjs';

export function localRoomAPI() {
  mkdirSync('.local', { recursive: true });
  const db = openLocalDB('.local/kelas.sqlite');
  const environment = { ...process.env };
  if (!environment.OWNER_KEY && !environment.STUDIO_OWNER_KEY) {
    environment.OWNER_KEY = randomBytes(24).toString('base64url');
    console.log('Kunci owner untuk sesi lokal ini: ' + environment.OWNER_KEY);
  }
  return {
    close: () => db.close(),
    async handle(req, res, next) {
      if (!req.url?.startsWith('/api/')) return next();
      try {
        const headers = new Headers();
        for (const [name, value] of Object.entries(req.headers)) {
          if (
            value !== undefined &&
            !name.toLowerCase().startsWith('oai-authenticated-')
          )
            headers.set(name, Array.isArray(value) ? value.join(', ') : value);
        }
        const request = new Request(new URL(req.url, 'http://localhost'), {
          method: req.method,
          headers,
          ...(req.method === 'GET' || req.method === 'HEAD'
            ? {}
            : { body: Readable.toWeb(req), duplex: 'half' }),
        });
        const response = await handleRoom(request, db, environment);
        res.writeHead(response.status, Object.fromEntries(response.headers));
        res.end(Buffer.from(await response.arrayBuffer()));
      } catch {
        if (!res.headersSent)
          res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            error: 'Layanan kelas lokal tidak dapat dijangkau.',
          }),
        );
      }
    },
  };
}

export function classroomPlugin() {
  function attach(server) {
    const api = localRoomAPI();
    server.middlewares.use((req, res, next) => {
      void api.handle(req, res, next);
    });
    server.httpServer?.once('close', api.close);
  }
  return {
    name: 'local-shared-classroom',
    configureServer: attach,
    configurePreviewServer: attach,
  };
}
