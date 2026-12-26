/* Appka v telefóne funguje aj bez internetu: súbory z pamäte, dáta najprv zo siete a pri výpadku posledné uložené. */
const V = 'mt-fc855444e2', F = ['./', 'index.html', 'app.css', 'app.js', 'calc.js', 'charts.js', 'cloud.js', 'icon.png', 'manrope-latin-wght-normal.woff2', 'manrope-latin-ext-wght-normal.woff2', 'caveat-latin-wght-normal.woff2', 'caveat-latin-ext-wght-normal.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(F)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== V && n !== 'mt-data').map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (/\.bin$/.test(u.pathname)) { e.respondWith((async () => { const c = await caches.open('mt-data'); try { const r = await Promise.race([fetch(e.request), new Promise((_, x) => setTimeout(x, 6000))]); if (r.ok) { await c.put(u.pathname, r.clone()); return r; } throw 0; } catch { return await c.match(u.pathname) || Response.error(); } })()); return; }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
});
