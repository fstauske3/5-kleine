// Erst Netz, dann Zwischenspeicher: online immer aktuell, offline mit dem zuletzt geladenen Stand.
const SPEICHER = "5-kleine-v5";
self.addEventListener("install", e => {
  e.waitUntil(caches.open(SPEICHER).then(c => c.addAll(["./", "style.css", "mathe.js", "figur.js", "app.js", "icon.svg", "schrift/patrick-hand.woff2"])));
  self.skipWaiting();
});
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith("5-kleine-") && n !== SPEICHER).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const k = r.clone(); e.waitUntil(caches.open(SPEICHER).then(c => c.put(e.request, k))); }
    return r;
  }).catch(async () => (await caches.match(e.request)) || Response.error()));
});
