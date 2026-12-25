// Erst Netz, dann Zwischenspeicher: online immer aktuell, offline mit dem zuletzt geladenen Stand.
// Bei jeder Änderung an der App die Nummer erhöhen, dann laden sich offene Apps neu.
const SPEICHER = "5-kleine-v42";
self.addEventListener("install", e => {
  e.waitUntil(caches.open(SPEICHER).then(c => c.addAll(["./", "style.css", "mathe.js", "figur.js", "ton.js", "loesung.js", "app.js", "aufgaben/index.json", "aufgaben/plan.json", "sockis/index.json", "icon.svg", "schrift/patrick-hand.woff2"].map(u => new Request(u, { cache: "reload" })))));
  self.skipWaiting();
});
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith("5-kleine-") && n !== SPEICHER).map(n => caches.delete(n)))).then(() => self.clients.claim())));
let lahm = 0; // bis wann das Netz als hängend gilt
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  // no-cache: beim Server nachfragen, ob es etwas Neues gibt, statt bis zu 10 Minuten die alte Datei zu nehmen
  const netz = fetch(e.request, { cache: "no-cache" }), alt = () => caches.match(e.request);
  let da = false;
  e.waitUntil(netz.then(r => {
    da = true; lahm = 0;
    if (r.ok) { const k = r.clone(); return caches.open(SPEICHER).then(c => c.put(e.request, k)); }
  }).catch(() => {}));
  // Hängt das Netz, nach 3 Sekunden die gespeicherte Datei nehmen, sonst bliebe die App weiß. Die nächsten Dateien warten dann kaum noch
  const spaet = new Promise(ok => setTimeout(ok, Date.now() < lahm ? 200 : 3000)).then(alt).then(r => { if (r && !da) lahm = Date.now() + 30000; return r || netz; });
  e.respondWith(Promise.race([netz, spaet]).catch(async () => (await alt()) || Response.error()));
});
