import { leggiApprovati } from "./approvati.js";
import { ritocchiSito as ritocchi } from "./admin.js";
// Quando qualcuno apre la home, aggiunge gli eventi approvati da /admin.html:
// - nel "Calendario eventi in Irpinia" (testo letto anche da Google), in ordine di data;
// - nella pagina, così il sito li mostra subito senza un'altra richiesta.
const GG = ["domenica", "lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato"];
const MM = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
const esc = s => String(s).replace(/[&<>"]/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]));
const iso = s => { const [y, m, d] = s.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)); };
const g = (d, y) => GG[d.getUTCDay()] + " " + d.getUTCDate() + " " + MM[d.getUTCMonth()] + (y ? " " + d.getUTCFullYear() : "");
const cap = s => s[0].toUpperCase() + s.slice(1);

function articolo(e, anno) {
  const s = iso(e.s), f = iso(e.e || e.s), y = f.getUTCFullYear() !== anno;
  const quando = e.e && e.e !== e.s ? "Da " + g(s) + " a " + g(f, y) : cap(g(s, y));
  const prezzo = e.p > 0 ? "Prezzo: " + e.p + " €." + (e.pt ? " " + e.pt : "") : e.p === 0 ? (e.pt || "Ingresso gratuito") : (e.pt || "");
  const extra = [e.h, prezzo].filter(Boolean).join(" · ");
  return '<article class="ag"><h3>' + esc(e.n) + '</h3><p class="agm"><time datetime="' + esc(e.s) + '">' + esc(quando) + "</time> · " +
    esc(e.z) + (e.l && e.l !== e.z ? ", " + esc(e.l) : "") + " · " + esc(e.c) + "</p>" + (extra ? '<p class="agm">' + esc(extra) + "</p>" : "") +
    (e.x ? "<p>" + esc(e.x).replace(/\s*\n+\s*/g, "<br>") + "</p>" : "") + "</article>";
}

// Pagine dei paesi, delle categorie, del calendario e dei singoli eventi (file scritti dal sito):
// gli eventi nascosti o tolti dal pannello spariscono subito, senza aspettare che le pagine vengano riscritte.
async function senzaNascosti(request, res, env) {
  if (res.status !== 200 || !(res.headers.get("content-type") || "").includes("text/html")) return res;
  let R; try { R = await ritocchi(env); } catch { return res; }
  if (!R.nascosti.length) return res;
  const N = new Set(R.nascosti), url = new URL(request.url);
  const m = url.pathname.match(/^\/eventi\/([\w-]+?)(?:\.html)?\/?$/);
  if (m && N.has(m[1])) return Response.redirect(url.origin + "/", 302);
  const h = new Headers(res.headers);
  h.delete("content-length"); h.delete("etag"); h.set("cache-control", "no-cache");
  return new HTMLRewriter()
    .on("a.ev[data-im]", { element(el) { if (N.has(el.getAttribute("data-im"))) el.remove(); } })
    .transform(new Response(res.body, { status: res.status, headers: h }));
}

export async function onRequest({ request, next, env }) {
  const res = await next();
  const url = new URL(request.url);
  if (request.method !== "GET" || !env.SERATE) return res;
  if (/^\/(paesi|categorie|eventi)\//.test(url.pathname)) return senzaNascosti(request, res, env);
  if (!(url.pathname === "/" || url.pathname === "/index.html")) return res;
  if (!(res.headers.get("content-type") || "").includes("text/html") || res.status !== 200) return res;
  // letture insieme, non una dopo l'altra: la pagina parte prima
  let L, R, html;
  try { [L, R, html] = await Promise.all([leggiApprovati(env, request.url), ritocchi(env), res.clone().text()]); } catch { return res; }
  const oggi = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" }).format(new Date(Date.now() - 6 * 36e5)); // fino alle 6 restano le serate di ieri
  L = L.filter(e => e && e.s && e.n && (e.e || e.s) >= oggi && !R.nascosti.includes(e.im));

  const dati = "<script>window.EVENTI_APPROVATI=" + JSON.stringify(L).replace(/</g, "\\u003c") + ";window.SI_RIT=" + JSON.stringify(R).replace(/</g, "\\u003c") + ";</script>";
  html = html.replace("<!-- EVENTI_APPROVATI -->", dati);
  if (L.length || R.nascosti.length) {
    const m = html.match(/(<!-- AGENDA:INIZIO[^\n]*\n<p class="lead">[^\n]*\n)([\s\S]*?)(\n<!-- AGENDA:FINE -->)/);
    if (m) {
      const anno = iso(oggi).getUTCFullYear();
      const righe = m[2].split(/(?<=<\/article>)\s*/).map(r => r.trim()).filter(Boolean)
        .filter(r => !R.nascosti.includes((r.match(/href="\/eventi\/([\w-]+)"/) || [])[1]))
        .map(r => [(r.match(/datetime="([^"]+)"/) || [])[1] || "", r]);
      L.forEach(e => righe.push([e.s, articolo(e, anno)]));
      righe.sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
      html = html.replace(m[0], m[1] + righe.map(r => r[1]).join("\n") + m[3])
        .replace(/(<summary[^>]*>Mostra tutti gli eventi )\((\d+)\)/, (_, a, n) => a + "(" + righe.length + ")");
    }
  }
  // link condiviso (?e=nome): l'anteprima su WhatsApp/Instagram mostra la locandina e il nome dell'evento
  const id = url.searchParams.get("e");
  if (id && /^[\w-]{1,80}$/.test(id)) {
    let nome = "", img = "";
    const k = L.find(e => e.im === id);
    if (k) { nome = k.n; img = k.src || ""; }
    else {
      const m = html.match(new RegExp('\\n\\{[^\\n]*?n:"([^"]*)"[^\\n]*?im:"' + id + '"'));
      if (m) { nome = m[1]; img = "/locandine/" + id + ".webp"; }
    }
    if (nome) {
      const abs = img ? new URL(img, url.origin).href : "";
      const t = esc(nome + " · Serate Irpinia");
      html = html.replace(/<meta property="og:title" content="[^"]*">/, '<meta property="og:title" content="' + t + '">')
        .replace(/<meta property="og:url" content="[^"]*">/, '<meta property="og:url" content="' + esc(url.origin + "/?e=" + id) + '">');
      if (abs) html = html.replace(/<meta property="og:image" content="[^"]*">/, '<meta property="og:image" content="' + esc(abs) + '">')
        .replace(/<meta property="og:image:(width|height)" content="[^"]*">\n?/g, "")
        .replace(/<meta name="twitter:image" content="[^"]*">/, '<meta name="twitter:image" content="' + esc(abs) + '">');
    }
  }
  const h = new Headers(res.headers);
  h.delete("content-length"); h.delete("etag");
  h.set("cache-control", "no-cache");
  return new Response(html, { status: res.status, headers: h });
}
