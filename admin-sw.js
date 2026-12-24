// Service worker del solo pannello (/admin): riceve gli avvisi per chi gestisce il sito, per esempio un evento da approvare.
// È separato da sw.js, che riceve le notifiche del pubblico: così un avviso del pannello apre sempre il pannello
// e una notifica per tutti apre sempre il sito. Non tiene niente in memoria: il pannello arriva sempre fresco dalla rete.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));

// il server manda {t: titolo, b: testo, u: pagina del pannello, g: etichetta (la stessa non compare due volte), n: quanti eventi aspettano}
self.addEventListener("push", e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) {}
  e.waitUntil(Promise.all([
    self.registration.showNotification(d.t || "Pannello Serate Irpinia", { body: d.b || "", icon: "/icon-192.png", badge: "/badge-96.png", tag: d.g || undefined, renotify: !!d.g, data: { u: d.u }, lang: "it" }),
    d.n != null && navigator.setAppBadge ? navigator.setAppBadge(d.n).catch(() => {}) : null, // numero sull'icona del pannello
  ]));
});

self.addEventListener("notificationclick", e => {
  e.notification.close();
  const D = e.notification.data || {}, u = new URL(/^\/admin(\?|$)/.test(D.u || "") ? D.u : "/admin", self.location.origin);
  // se il pannello è già aperto lo porta davanti e gli dice dove andare, altrimenti lo apre già sulla proposta
  e.waitUntil((async () => {
    const L = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const c = L.find(x => /^\/admin(\.html)?$/.test(new URL(x.url).pathname));
    if (c) { try { await c.focus(); } catch (x) {} c.postMessage({ tipo: "vai", u: u.pathname + u.search }); return; }
    await self.clients.openWindow(u.href);
  })());
});
