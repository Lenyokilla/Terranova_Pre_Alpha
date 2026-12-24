/* TERRA Service Worker — network-first mit Zeitlimit; alle Spieldateien werden vorab gecacht (Offline-Spiel) */
const CACHE = 'terra-runtime';
const CORE = ['./','./index.html','./styles.css','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png','./icons/apple-touch-icon.png','./src/config.js','./src/regions.js','./src/world.js','./src/gfx.js','./src/buildings.js','./src/models.js','./src/arch.js','./src/gardens.js','./src/render.js','./src/layers.js','./src/weather.js','./src/atmos.js','./src/shadows.js','./src/wildlife.js','./src/audio.js','./src/music.js','./src/sim.js','./src/military.js','./src/stats.js','./src/goals.js','./src/gods.js','./src/trade.js','./src/raids.js','./src/scenarios.js','./src/advisor.js','./src/saves.js','./src/aqueduct.js','./src/system.js','./src/input.js','./src/ui.js','./src/place.js','./src/menu.js','./src/main.js','./music/tag1-1.mp3','./music/tag2-1.mp3','./music/nacht-1.mp3','./music/fest-1.mp3','./music/ueberfall-1.mp3','./fonts/cinzel-700.woff2','./fonts/alegreya-sans-500.woff2','./fonts/alegreya-sans-700.woff2','./fonts/alegreya-sans-800.woff2'];
self.addEventListener('install', (e) => { self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(CORE.map(async u => (/\.mp3$/.test(u) && await c.match(u)) || fetch(u, { cache: 'reload' }).then(r => r.ok && c.put(u, r)).catch(() => {}))))); });
self.addEventListener('activate', (e) => { e.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
  await self.clients.claim();
})()); });
const timeout = (ms) => new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms));
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (new URL(req.url).origin !== location.origin) return;      // Schriften etc. normal laden
  if (/\.mp3$/.test(new URL(req.url).pathname)) {                // Musik: groß und unveränderlich -> zuerst Cache
    e.respondWith((async () => { const c = await caches.open(CACHE), hit = await c.match(req.url); if (hit) return hit;
      const r = await fetch(req); if (r.status === 200) c.put(req.url, r.clone()).catch(() => {}); return r; })());
    return;
  }
  e.respondWith((async () => {
    try {
      const fresh = await Promise.race([fetch(req, { cache: 'reload' }), timeout(3500)]);   // schlechtes Netz: nach 3,5 s auf Cache
      if (fresh && fresh.ok) { const cache = await caches.open(CACHE); cache.put(req, fresh.clone()).catch(() => {}); }
      return fresh;
    } catch (err) {
      const cached = await caches.match(req, { ignoreSearch: true });
      if (cached) return cached;
      if (req.mode === 'navigate') { const idx = await caches.match('./index.html'); if (idx) return idx; }
      throw err;
    }
  })());
});
