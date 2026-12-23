// Service Worker: App-Dateien offline verfügbar machen.
// Schriften & Icons kommen sofort aus dem Cache; App-Dateien erst vom Netz (Updates sofort), nach 1,8 s oder offline aus dem Cache.
const CACHE = 'podboard-v36';
const DATEIEN = ['./', 'index.html', 'app.js', 'style.css', 'manifest.json', 'icon-192.png', 'icon-512.png', 'schrift/SpaceGrotesk.ttf', 'schrift/SpaceMono-Regular.ttf', 'schrift/SpaceMono-Bold.ttf', 'schrift/ArchivoBlack-Regular.ttf'];
const STATISCH = /\.(?:ttf|png)$/i;

self.addEventListener('install', e => {
  // reload: frisch vom Server holen, nicht eine ältere Kopie aus dem Browser-Speicher.
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(DATEIEN.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
// Alte Fassungen löschen, sonst liefert der Offline-Betrieb womöglich eine veraltete App.
// Nur eigene (podboard-…): die Pokémon-Sammlung auf derselben Adresse hat ihre Caches im selben Speicher.
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('podboard-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())
));

self.addEventListener('fetch', e => {
  // Nur eigene Dateien; Anfragen an Google laufen normal.
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const ausCache = () => caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true }));
  // Schriften und Icons ändern sich nicht: sofort aus dem Cache liefern.
  if (STATISCH.test(url.pathname)) {
    e.respondWith(ausCache().then(r => r || fetch(e.request).then(res => {
      if (res.ok) { const kopie = res.clone(); caches.open(CACHE).then(c => c.put(e.request, kopie)); }
      return res;
    })));
    return;
  }
  // no-cache: beim Server nachfragen statt bis zu 10 Min. alte Browser-Kopie zu nehmen, damit Updates sofort ankommen.
  const netz = fetch(e.request.url, { cache: 'no-cache' }).then(r => {
    if (r.ok) { const kopie = r.clone(); caches.open(CACHE).then(c => c.put(e.request, kopie)); }
    return r;
  });
  const zuLangsam = new Promise(ok => setTimeout(ok, 1800)).then(ausCache);
  e.respondWith(Promise.race([netz, zuLangsam]).then(r => r || netz).catch(() => ausCache()));
});
