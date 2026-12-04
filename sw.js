// Service worker minimo: rende il sito installabile come app. Non salva copie delle pagine,
// così chi apre l'app vede sempre gli eventi aggiornati.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});
