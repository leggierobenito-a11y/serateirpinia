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

// Notifiche push: il server manda {id, t: titolo, b: testo, u: link, i: immagine}
self.addEventListener("push", e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { t: "Serate Irpinia", b: e.data ? e.data.text() : "" }; }
  const segna = tipo => self.registration.pushManager.getSubscription().then(s => fetch("/api/push/evento", { method: "POST", body: JSON.stringify({ n: d.id, tipo, ep: s ? s.endpoint : "" }) })).catch(() => {});
  e.waitUntil(Promise.all([
    self.registration.showNotification(d.t || "Serate Irpinia", {
      body: d.b || "", icon: "/icon-192.png", badge: "/badge-96.png", image: d.i || undefined,
      data: { u: d.u || "/", id: d.id }, tag: d.id ? "si-" + d.id : undefined, lang: "it",
    }),
    d.id ? segna("vista") : null,
  ]));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const D = e.notification.data || {}, u = new URL(D.u || "/", self.location.origin).href;
  // su iPhone l'app va aperta SUBITO (se si aspetta, iOS apre Safari): prima si apre, poi si conta l'apertura
  const apri = (async () => {
    const L = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const c = L.find(x => x.url.startsWith(self.location.origin) && !/^\/admin/.test(new URL(x.url).pathname)); // mai sulla finestra del pannello
    if (c) { try { await c.focus(); } catch (x) {} c.postMessage({ tipo: "vai", u }); return; }
    await self.clients.openWindow(u);
  })();
  const conta = D.id ? self.registration.pushManager.getSubscription().then(s => fetch("/api/push/evento", { method: "POST", body: JSON.stringify({ n: D.id, tipo: "aperta", ep: s ? s.endpoint : "" }) })).catch(() => {}) : null;
  e.waitUntil(Promise.all([apri, conta]));
});
// se il telefono rinnova l'iscrizione, la si aggiorna sul server
self.addEventListener("pushsubscriptionchange", e => {
  e.waitUntil((async () => {
    try {
      const k = (await (await fetch("/api/push/chiave")).json()).k;
      const raw = atob(k.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((k.length + 3) % 4)), key = new Uint8Array([...raw].map(c => c.charCodeAt(0)));
      const s = await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
      await fetch("/api/push/iscrivi", { method: "POST", body: JSON.stringify({ sub: s.toJSON(), app: 1 }) });
    } catch (x) {}
  })());
});
