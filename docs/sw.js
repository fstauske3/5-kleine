// Erst Netz, dann Zwischenspeicher: online immer aktuell, offline mit dem zuletzt geladenen Stand.
// Bei jeder Änderung an der App die Nummer erhöhen, dann laden sich offene Apps neu.
const SPEICHER = "5-kleine-v33";
self.addEventListener("install", e => {
  e.waitUntil(caches.open(SPEICHER).then(c => c.addAll(["./", "style.css", "mathe.js", "figur.js", "ton.js", "loesung.js", "app.js", "icon.svg", "schrift/patrick-hand.woff2"].map(u => new Request(u, { cache: "reload" })))));
  self.skipWaiting();
});
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith("5-kleine-") && n !== SPEICHER).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  // no-cache: beim Server nachfragen, ob es etwas Neues gibt, statt bis zu 10 Minuten die alte Datei zu nehmen
  e.respondWith(fetch(e.request, { cache: "no-cache" }).then(r => {
    if (r.ok) { const k = r.clone(); e.waitUntil(caches.open(SPEICHER).then(c => c.put(e.request, k))); }
    return r;
  }).catch(async () => (await caches.match(e.request)) || Response.error()));
});
