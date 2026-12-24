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
import { pushApi, automatiche } from "./notifiche.js";
export { Diario } from "./diario.js";

const nonPermesso = () => new Response("Metodo non permesso", { status: 405 });

export default {
  async fetch(request, env, ectx) {
    const url = new URL(request.url), p = url.pathname, m = request.method;
    const ctx = { request, env };
    if (p === "/api/proposte") return m === "POST" ? proposte(ctx) : nonPermesso();
    if (p === "/api/ig/stato") return m === "GET" ? statoIG(env, url.searchParams.has("ora")) : nonPermesso();
    if (p === "/api/meteo") return m === "GET" ? meteoApi(request, env, ectx) : nonPermesso();
    if (p === "/api/eventi") return m === "GET" ? eventi(ctx) : nonPermesso();
    if (p.startsWith("/api/locandina/")) return m === "GET" ? locandina({ ...ctx, params: { id: p.slice(15) } }) : nonPermesso();
    if (p === "/api/admin") return admin(ctx);
    if (p === "/api/ritocchi") return m === "GET" ? new Response(JSON.stringify(env.SERATE ? await ritocchiSito(env) : {}), { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=60" } }) : nonPermesso();
    if (p === "/api/diretta") return diretta(request, env);
    if (p === "/api/totali") return m === "GET" ? totali(env, request, ectx) : nonPermesso();
    if (p === "/api/log") {
      // la pagina privata delle webcam non deve mai finire nelle statistiche del pannello
      let da = ""; try { da = new URL(request.headers.get("referer") || "").pathname; } catch (e) {}
      if (/^\/strade/.test(da)) return new Response(null, { status: 204 });
      return m === "POST" ? registra(request, env) : nonPermesso();
    }
    if (p === "/api/banner" || p.startsWith("/api/banner/img/")) return bannerApi(request, env, p);
    if (p.startsWith("/api/push/") || p === "/api/admin/push") return pushApi(request, env, p);
    // link da condividere per scaricare l'app: apre la home con le istruzioni per installarla
    // webcam: le immagini passano dal nostro server (alcuni siti bloccano le foto mostrate su altre pagine)
    if (p === "/strade/img") {
      const t = url.searchParams.get("s") || "", id = url.searchParams.get("id") || "";
      let fonti = [];
      if (t === "s" && /^\d{1,6}$/.test(id)) fonti = [`https://embed.skylinewebcams.com/img/${id}.jpg`];
      else if (t === "w" && /^\d{6,12}$/.test(id)) fonti = [`https://imgproxy.windy.com/_/${url.searchParams.get("big") ? "full" : "normal"}/plain/current/${id}/original.jpg`];
      else if (t === "c" && /^[A-Za-z0-9_\/-]{3,80}\.jpg$/.test(id) && !id.includes("..")) fonti = [`https://www.campanialive.it/webcam/${id}`];
      for (const f of fonti) {
        try {
          const r = await fetch(f, { headers: { "user-agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1", accept: "image/*" }, cf: { cacheTtl: 20 } });
          const ct = r.headers.get("content-type") || "";
          if (r.ok && ct.startsWith("image/")) return new Response(r.body, { headers: { "content-type": ct, "cache-control": "private, max-age=20", "x-robots-tag": "noindex" } });
        } catch (e) {}
      }
      return new Response("Immagine non disponibile", { status: 502, headers: { "cache-control": "no-store" } });
    }
    // webcam: pagina privata, chiede la password dell'admin
    if (p === "/strade" || p === "/strade/" || p === "/strade.html" || p === "/strade.js") {
      const h = request.headers.get("authorization") || "";
      let pw = "";
      try { if (h.startsWith("Basic ")) pw = atob(h.slice(6)).split(":").slice(1).join(":"); } catch (e) {}
      const giusta = env.ADMIN_PASSWORD || "";
      let ok = giusta.length > 0 && pw.length === giusta.length;
      if (ok) { let d = 0; for (let i = 0; i < pw.length; i++) d |= pw.charCodeAt(i) ^ giusta.charCodeAt(i); ok = d === 0; }
      if (!ok) return new Response("Pagina privata: serve la password.", { status: 401, headers: { "www-authenticate": 'Basic realm="Webcam Serate Irpinia", charset="UTF-8"', "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" } });
      const r = await env.ASSETS.fetch(new Request(new URL(p === "/strade.js" ? "/strade.js" : "/strade", url.origin), request));
      const out = new Response(r.body, r);
      out.headers.set("cache-control", "private, no-store");
      out.headers.set("x-robots-tag", "noindex, nofollow");
      return out;
    }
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
    ctx.waitUntil(raccogliIG(env).catch(e => console.log("instagram", e && e.message)));
  },
};
