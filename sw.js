// Offline support. Network first so updates show up on the next open; the cache is the fallback.
// A request that hangs (no answer, no error) falls back to the cached copy after NET_WAIT ms,
// so a stalled network can't leave the app on a blank page (seen 26 Nov 2026).
const CACHE = 'cloud-mining-1.12.2';
const NET_WAIT = 4000;
const ASSETS = ['./', 'index.html', 'app.css', 'app.js', 'vendor/chart.umd.min.js', 'vendor/fonts/inter-var.woff2', 'vendor/fonts/jetbrains-mono-var.woff2', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // price APIs go straight to the network
  const net = fetch(e.request, { cache: 'no-cache' }).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return res;
  });
  const cached = () => caches.match(e.request, { ignoreSearch: true });
  e.respondWith(new Promise(resolve => {
    let done = false;
    const finish = r => { if (!done && r) { done = true; resolve(r); } };
    // Slow network: use the cached copy if there is one, otherwise keep waiting for the network.
    const timer = setTimeout(() => cached().then(finish), NET_WAIT);
    net.then(r => { clearTimeout(timer); finish(r); })
      .catch(() => { clearTimeout(timer); cached().then(r => finish(r || Response.error())); });
  }));
});
