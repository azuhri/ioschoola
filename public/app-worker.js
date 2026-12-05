// Only the public application shell is available offline. Live APIs always use the network.
// Nama cache dipertahankan untuk pemasangan lama pada origin yang sama.
const shellCache = 'ruang-tumbuh-shell-v1';
const shellPath = new URL('/', self.location.origin).href;
async function remember(response) {
  if (response?.ok && response.headers.get('X-Io-Schoola-Shell') === '1') {
    const cache = await caches.open(shellCache);
    await cache.put(shellPath, response);
  }
}
self.addEventListener('install', (event) => {
  event.waitUntil(
    fetch(shellPath, { credentials: 'omit' })
      .then(remember)
      .catch(() => {})
      .then(() => self.skipWaiting()),
  );
});
self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (
    event.request.mode !== 'navigate' ||
    url.origin !== self.location.origin ||
    !['/', '/index.html', '/mobile', '/mobile/'].includes(url.pathname)
  )
    return;
  const live = fetch(event.request);
  event.waitUntil(
    live.then((response) => remember(response.clone())).catch(() => {}),
  );
  event.respondWith(
    live.catch(async () => {
      const saved = await (await caches.open(shellCache)).match(shellPath);
      if (saved) return saved;
      return new Response(
        'Sambungkan internet, lalu buka kembali io.schoola.',
        {
          status: 503,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        },
      );
    }),
  );
});
