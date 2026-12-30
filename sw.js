// Hors connexion : l'application et les morceaux de carte déjà vus restent disponibles.
const V = 'v1', APPLI = 'cartephotos-appli-' + V, CARTE = 'cartephotos-plan-1';
const FICHIERS = ['./', 'style.css', 'manifest.webmanifest', 'lib/maplibre-gl.js', 'lib/maplibre-gl.css', 'lib/supercluster.min.js', 'lib/topojson-client.min.js', 'lib/exifr.js', 'js/appli.js', 'js/analyse.js', 'js/base.js', 'js/carte.js', 'js/etat.js', 'js/grille.js', 'js/lieux.js', 'js/meta.js', 'js/style-carte.js', 'js/travailleur.js', 'js/visionneuse.js', 'icones/icone-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(APPLI).then(c => c.addAll(FICHIERS)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => (k.startsWith('cartephotos-appli-') && k !== APPLI) || (k.startsWith('cartephotos-plan-') && k !== CARTE)).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET') return;
  if (u.origin === location.origin) { if (!u.href.startsWith(self.registration.scope)) return; // réseau d'abord, copie locale en secours
    e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(APPLI).then(x => x.put(e.request, c)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || Response.error()))); return; }
  if (/tiles\.openfreemap\.org$|tiles\.maps\.eox\.at$|data\.geopf\.fr$/.test(u.hostname)) e.respondWith(caches.open(CARTE).then(async c => {
    const r = await c.match(e.request); if (r) return r; const n = await fetch(e.request); if (n.ok && n.type !== 'opaque') { c.put(e.request, n.clone()); if (Math.random() < .01) c.keys().then(k => { if (k.length > 4000) k.slice(0, 1000).forEach(x => c.delete(x)); }); } return n;
  }));
});
