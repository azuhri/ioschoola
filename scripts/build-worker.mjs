import { mkdir, readFile, rm, cp } from 'node:fs/promises';
import { build } from 'esbuild';
const html = await readFile('demo/io.schoola.html', 'utf8');
const appFiles = {};
for (const [name, type] of [
  ['mobile.webmanifest', 'application/manifest+json'],
  ['app-worker.js', 'application/javascript; charset=utf-8'],
  ['app-icon-192.png', 'image/png'],
  ['app-icon-512.png', 'image/png'],
]) {
  appFiles['/' + name] = {
    type,
    bytes: (await readFile('public/' + name)).toString('base64'),
  };
}
await rm('dist', { recursive: true, force: true });
await mkdir('dist/server', { recursive: true });
await build({
  stdin: {
    contents: `
      import {handleRoom} from './server/room.mjs';
      const page = ${JSON.stringify(html)};
      const files = ${JSON.stringify(appFiles)};
      export default {
        async fetch(request, env) {
          const path = new URL(request.url).pathname;
          if (path.startsWith('/api/')) return handleRoom(request, env.DB, env);
          const asset = Object.hasOwn(files, path) ? files[path] : null;
          if (!asset && !['/', '/index.html', '/mobile', '/mobile/'].includes(path)) return new Response('Tidak ditemukan', {status:404});
          if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null,{status:405,headers:{Allow:'GET, HEAD'}});
          if (asset) {
            const bytes = request.method === 'HEAD' ? null : Uint8Array.from(atob(asset.bytes), c => c.charCodeAt(0));
            return new Response(bytes, {headers:{'Content-Type':asset.type,'Cache-Control': 'no-cache','X-Content-Type-Options':'nosniff'}});
          }
          return new Response(request.method === 'HEAD' ? null : page, {headers:{'X-Io-Schoola-Shell':'1','X-Ruang-Tumbuh-Shell':'1','Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin'}});
        }
      };`,
    resolveDir: process.cwd(),
    loader: 'js',
  },
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: 'es2022',
  outfile: 'dist/server/index.js',
});
await cp('drizzle', 'dist/drizzle', { recursive: true });
