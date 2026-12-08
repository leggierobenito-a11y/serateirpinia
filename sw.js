// Service worker: rende il sito installabile come app e tiene in memoria le immagini (locandine, logo, icone),
// così le visite successive si aprono subito. Le pagine e gli eventi invece arrivano sempre freschi dalla rete.
const CACHE = "img-v1";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin) return;
  if (!/^\/(locandine\/|vendor\/|logo\.webp|icon-|apple-touch)/.test(u.pathname)) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), vecchia = await c.match(r);
    const nuova = fetch(r).then(x => { if (x.ok) c.put(r, x.clone()).then(async () => { const k = await c.keys(); for (const v of k.slice(0, Math.max(0, k.length - 150))) await c.delete(v); }); return x; }).catch(() => vecchia);
    if (vecchia) { e.waitUntil(nuova); return vecchia; }
    return nuova;
  })());
});
