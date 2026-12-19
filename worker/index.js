import { bannerApi } from "./banner.js";
// Worker del sito: serve i file statici e gestisce le proposte di eventi.
// Collegamenti (wrangler.jsonc): ASSETS = i file del sito, SERATE = namespace KV delle proposte.
// Segreto da impostare su Cloudflare: ADMIN_PASSWORD (per /admin.html).
import { onRequestPost as proposte } from "./proposte.js";
import { onRequestGet as eventi } from "./eventi.js";
import { onRequestGet as locandina } from "./locandina.js";
import { onRequest as admin, ritocchi } from "./admin.js";
import { onRequest as home } from "./home.js";
import { onRequest as dinamiche } from "./dinamiche.js";
import { onRequestPost as stat } from "./stat.js";
import { registra, diretta } from "./diario.js";
import { pushApi, automatiche } from "./notifiche.js";
export { Diario } from "./diario.js";

const nonPermesso = () => new Response("Metodo non permesso", { status: 405 });

export default {
  async fetch(request, env) {
    const url = new URL(request.url), p = url.pathname, m = request.method;
    const ctx = { request, env };
    if (p === "/api/proposte") return m === "POST" ? proposte(ctx) : nonPermesso();
    if (p === "/api/eventi") return m === "GET" ? eventi(ctx) : nonPermesso();
    if (p.startsWith("/api/locandina/")) return m === "GET" ? locandina({ ...ctx, params: { id: p.slice(15) } }) : nonPermesso();
    if (p === "/api/admin") return admin(ctx);
    if (p === "/api/ritocchi") return m === "GET" ? new Response(JSON.stringify(env.SERATE ? await ritocchi(env) : {}), { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=60" } }) : nonPermesso();
    if (p === "/api/diretta") return diretta(request, env);
    if (p === "/api/log") {
      // la pagina privata delle webcam non deve mai finire nelle statistiche del pannello
      let da = ""; try { da = new URL(request.headers.get("referer") || "").pathname; } catch (e) {}
      if (/^\/strade/.test(da)) return new Response(null, { status: 204 });
      return m === "POST" ? registra(request, env) : nonPermesso();
    }
    if (p === "/api/banner" || p.startsWith("/api/banner/img/")) return bannerApi(request, env, p);
    if (p.startsWith("/api/push/") || p === "/api/admin/push") return pushApi(request, env, p);
    // link da condividere per scaricare l'app: apre la home con le istruzioni per installarla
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
    if (p === "/stasera" || p === "/weekend" || p === "/stasera/" || p === "/weekend/") return m === "GET" || m === "HEAD" ? dinamiche(ctx) : nonPermesso();
    if (p.startsWith("/api/") || p.startsWith("/dati/")) return new Response("Non trovato", { status: 404 });
    const r = await home({ ...ctx, next: () => env.ASSETS.fetch(request) });
    // paese senza pagina fissa (es. solo eventi approvati dal pannello): pagina fatta al momento
    if (r.status === 404 && /^\/paesi\/[a-z0-9-]+$/.test(p) && (m === "GET" || m === "HEAD")) return dinamiche(ctx);
    return r;
  },
  // ogni ora: notifiche automatiche (programma del weekend il venerdì)
  async scheduled(ev, env, ctx) { ctx.waitUntil(automatiche(env).catch(e => console.log("notifiche automatiche", e && e.message))); },
};
