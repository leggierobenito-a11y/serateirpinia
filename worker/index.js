import { bannerApi } from "./banner.js";
// Worker del sito: serve i file statici e gestisce le proposte di eventi.
// Collegamenti (wrangler.jsonc): ASSETS = i file del sito, SERATE = namespace KV delle proposte.
// Segreto da impostare su Cloudflare: ADMIN_PASSWORD (per /admin.html).
import { onRequestPost as proposte } from "./proposte.js";
import { onRequestGet as eventi } from "./eventi.js";
import { onRequestGet as locandina } from "./locandina.js";
import { onRequest as admin, ritocchi, ritocchiSito } from "./admin.js";
import { onRequest as home } from "./home.js";
import { onRequest as dinamiche, paginaPaese, indicePaesi, paginaCategoria, indiceEventi, paginaEvento, sitemap, nonTrovata, pubblicizza } from "./dinamiche.js";
import { onRequestPost as stat } from "./stat.js";
import { registra, diretta, totali } from "./diario.js";
import { meteoApi } from "./meteo.js";
import { statoIG, raccogliIG } from "./instagram.js";
import { pushApi, automatiche, avvisaRicerca } from "./notifiche.js";
export { Diario } from "./diario.js";

const nonPermesso = () => new Response("Metodo non permesso", { status: 405 });

export default {
  async fetch(request, env, ectx) {
    const url = new URL(request.url), p = url.pathname, m = request.method;
    const ctx = { request, env };
    if (p === "/api/proposte") return m === "POST" ? proposte({ ...ctx, ectx }) : nonPermesso();
    if (p === "/api/ig/stato") return m === "GET" ? statoIG(env, url.searchParams.has("ora")) : nonPermesso();
    if (p === "/api/meteo") return m === "GET" ? meteoApi(request, env, ectx) : nonPermesso();
    if (p === "/api/eventi") return m === "GET" ? eventi(ctx) : nonPermesso();
    if (p.startsWith("/api/locandina/")) return m === "GET" ? locandina({ ...ctx, params: { id: p.slice(15) } }) : nonPermesso();
    if (p === "/api/admin") return admin(ctx);
    if (p === "/api/ritocchi") return m === "GET" ? new Response(JSON.stringify(env.SERATE ? await ritocchiSito(env) : {}), { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=60" } }) : nonPermesso();
    if (p === "/api/diretta") return diretta(request, env);
    if (p === "/api/totali") return m === "GET" ? totali(env, request, ectx) : nonPermesso();
    if (p === "/api/log") return m === "POST" ? registra(request, env) : nonPermesso();
    if (p === "/api/banner" || p.startsWith("/api/banner/img/")) return bannerApi(request, env, p);
    if (p.startsWith("/api/push/") || p === "/api/admin/push") return pushApi(request, env, p);
    // link da condividere per scaricare l'app: apre la home con le istruzioni per installarla
    if (p === "/app" || p === "/app/" || p === "/scarica") return Response.redirect(url.origin + "/?installa=1", 302);
    if (p === "/api/stat") return m === "POST" ? stat(ctx) : nonPermesso();
    if (/^\/(capodanno|tombolate)\/?$/.test(p)) return Response.redirect(new URL("/?c=" + p.replace(/\//g, ""), request.url).toString(), 302);
    if (p === "/stasera" || p === "/weekend" || p === "/stasera/" || p === "/weekend/") return m === "GET" || m === "HEAD" ? dinamiche(ctx) : nonPermesso();
    if (p.startsWith("/api/") || p.startsWith("/dati/")) return new Response("Non trovato", { status: 404 });
    // pagine per Google costruite al momento: tutti i 118 paesi, le categorie, il calendario, gli eventi del pannello
    if (m === "GET" || m === "HEAD") {
      const vecchio = p.match(/^\/(paesi|categorie)\/([a-z0-9-]+)(?:\.html|\/)$/);
      if (vecchio) return Response.redirect(url.origin + "/" + vecchio[1] + "/" + vecchio[2], 301);
      if (p === "/sitemap.xml") return sitemap(ctx);
      if (p === "/paesi" || p === "/paesi/" || p === "/paesi/index.html") return p === "/paesi/" ? indicePaesi(ctx) : Response.redirect(url.origin + "/paesi/", 301);
      if (p === "/eventi" || p === "/eventi/" || p === "/eventi/index.html") return p === "/eventi/" ? indiceEventi(ctx) : Response.redirect(url.origin + "/eventi/", 301);
      let mm = p.match(/^\/paesi\/([a-z0-9-]+)$/);
      if (mm) return (await paginaPaese(ctx, mm[1])) || nonTrovata(ctx);
      mm = p.match(/^\/categorie\/([a-z0-9-]+)$/);
      if (mm) return (await paginaCategoria(ctx, mm[1])) || nonTrovata(ctx);
      if (p === "/categorie" || p === "/categorie/") return Response.redirect(url.origin + "/eventi/", 302);
      if (p === "/pubblicizza") return pubblicizza(ctx);
    }
    const r = await home({ ...ctx, next: () => env.ASSETS.fetch(request) });
    // evento senza pagina fissa: approvato dal pannello (pagina fatta al momento) o passato (rimanda al suo paese)
    const me = r.status === 404 && (m === "GET" || m === "HEAD") && p.match(/^\/eventi\/([a-z0-9]+)(?:\.html)?\/?$/i);
    if (me) return (await paginaEvento(ctx, me[1])) || nonTrovata(ctx);
    return r.status === 404 && (m === "GET" || m === "HEAD") ? nonTrovata(ctx) : r;
  },
  // ogni ora: notifiche automatiche (programma del weekend il venerdì)
  async scheduled(ev, env, ctx) {
    ctx.waitUntil(automatiche(env).catch(e => console.log("notifiche automatiche", e && e.message)));
    ctx.waitUntil(avvisaRicerca(env).catch(e => console.log("avviso ricerca", e && e.message)));
    ctx.waitUntil(raccogliIG(env).catch(e => console.log("instagram", e && e.message)));
  },
};
