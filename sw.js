/* Service worker KosaKata — opsional, untuk mode offline.
   Letakkan file ini di folder yang SAMA dengan index.html saat di-hosting (HTTPS). */
const CACHE = 'kosakata-v3';
const CORE = ['./', './index.html'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('kosakata-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const simpan = (key, res) => { const copy = res.clone(); caches.open(CACHE).then(c => c.put(key, copy)); return res; };

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  // Sinkron lewat GitHub harus selalu data terbaru: jangan pernah lewat cache
  const url = new URL(req.url);
  if (url.origin !== self.location.origin && !/^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) return;

  // Halaman: selalu tanyakan versi terbaru ke server, fallback ke cache saat offline
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' })
        .then(res => res.ok ? simpan('./index.html', res) : res)
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // Lembar ikon 3D: cukup diunduh sekali (nama file memakai nomor versi ?v=)
  if (url.pathname.includes('/ikon/')) {
    e.respondWith(caches.match(req).then(cached => cached || fetch(req).then(res => res.ok ? simpan(req, res) : res)));
    return;
  }

  // Aset lain (font, dll): cache dulu, lalu perbarui di belakang layar
  e.respondWith(
    caches.match(req).then(cached => {
      const net = fetch(req)
        .then(res => res && (res.ok || res.type === 'opaque') ? simpan(req, res) : res)
        .catch(() => cached);
      return cached || net;
    })
  );
});
