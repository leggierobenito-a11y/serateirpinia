// Parti comuni delle pagine interne (paesi, categorie, calendario, stasera, weekend, evento, pagine fisse).
// Le usano sia strumenti/pagine.js (pagine scritte ogni notte) sia worker/dinamiche.js (pagine costruite al momento):
// così hanno sempre lo stesso aspetto della home e le stesse date corte.
const SITO = "https://serateirpinia.it";
const GIORNO = 864e5;
const GS = ["dom", "lun", "mar", "mer", "gio", "ven", "sab"];
const MS = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];
const esc = s => String(s ?? "").replace(/[&<>"]/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]));
const ms = s => { const [y, m, d] = s.split("-").map(Number); return Date.UTC(y, m - 1, d); };
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

/* ---------- date corte, uguali a quelle della home: "Gio 24 dic", "23 e 24 dic, dal 26 dic al 3 gen" ---------- */
const gg = t => new Date(t).getUTCDate(), mm = t => MS[new Date(t).getUTCMonth()];
const NB = "\u00a0"; // spazio che non va a capo: "24 dic" resta sulla stessa riga
const breve = t => gg(t) + NB + mm(t);
const vocale = t => [1, 8, 11].includes(gg(t));
const tratto = (a, b) => a === b ? breve(a) : (vocale(a) ? "dall’" : "dal ") + (mm(a) === mm(b) ? gg(a) : breve(a)) + (vocale(b) ? " all’" : " al ") + breve(b);
const periodi = e => (e.r || [[e.s, e.e || e.s]]).map(r => [ms(r[0]), ms(r[1])]);
// oggi: mezzanotte (UTC) del giorno in corso; con giorni precisi mostra solo quelli da oggi in poi
function corta(e, oggi) {
  let R = periodi(e);
  const F = R.filter(r => r[1] >= oggi);
  if (e.r && F.length) R = F.map(r => [Math.max(r[0], oggi), r[1]]);
  if (R.length === 1 && Math.round((R[0][1] - R[0][0]) / GIORNO) !== 1)
    return cap(R[0][0] === R[0][1] ? GS[new Date(R[0][0]).getUTCDay()] + " " + breve(R[0][0]) : tratto(R[0][0], R[0][1]));
  const T = [];
  for (const [a, b] of R) {
    if (Math.round((b - a) / GIORNO) <= 1) for (let x = a; x <= b; x += GIORNO) T.push({ m: mm(x), g: gg(x) });
    else T.push({ t: tratto(a, b) });
  }
  const G = [];
  for (const k of T) { const u = G[G.length - 1]; if (k.m && u && u.m === k.m) u.d.push(k.g); else G.push(k.m ? { m: k.m, d: [k.g] } : k); }
  return cap(G.map(k => k.d ? (k.d.length > 1 ? k.d.slice(0, -1).join(", ") + " e " + k.d[k.d.length - 1] : k.d[0]) + NB + k.m : k.t).join(", "));
}
const oggiCe = (e, oggi) => periodi(e).some(([a, b]) => a <= oggi && b >= oggi);
// l'orario com'è scritto, se è breve; altrimenti (serate di un giorno) la prima ora che compare
function orario(e) {
  const h = String(e.h || "").replace(/\s+/g, " ").trim().replace(/^(?:start|inizio)\s+(?:alle|ore|h)\s+(?=(\d{1,2}))/i, (x, o) => [1, 8, 11].includes(+o) ? "dall’" : "dalle ");
  if (!h) return "";
  if (h.length <= 40 && (/\b\d{1,2}[:.]\d{2}\b/.test(h) || /\b(ore|alle|dalle)\s+\d/i.test(h))) return h.charAt(0).toLowerCase() + h.slice(1);
  if (e.r || (e.e && e.e !== e.s)) return "";
  const m = h.match(/\b([01]?\d|2[0-3])[:.]([0-5]\d)\b/);
  return m ? "ore " + m[1].padStart(2, "0") + ":" + m[2] : "";
}

/* ---------- scheda dell'elenco: locandina, etichette, titolo, giorni, paese con il meteo ----------
   o: { oggi, img, mini, ar, link, vivo } — vivo: pagina costruita al momento, quindi si può scrivere "domani" o "tra 3 giorni" */
function scheda(e, o) {
  const quando = [corta(e, o.oggi), orario(e)], n = Math.round((ms(e.s) - o.oggi) / GIORNO);
  if (o.vivo && n === 1) quando.push("domani"); else if (o.vivo && n > 1 && n <= 14) quando.push("tra" + NB + n + NB + "giorni");
  const tg = (e.top ? '<i class="tg y">In evidenza</i>' : "") + (o.vivo && oggiCe(e, o.oggi) ? '<i class="tg y">In corso</i>' : "") + '<i class="tg">' + esc(e.c) + "</i>";
  return '<a class="ev" data-im="' + esc(e.im) + '" href="' + esc(o.link) + '"><img src="' + esc(o.mini) + '" alt="" loading="lazy" decoding="async"' +
    (o.mini === o.img ? "" : ' onerror="this.onerror=null;this.src=\'' + esc(o.img) + '\'"') + ' style="aspect-ratio:' + (o.ar || .75) + '">' +
    '<span><i class="tgs">' + tg + "</i><b>" + esc(e.n) + '</b><small class="dt">' + esc(quando.filter(Boolean).join(" · ")) + '</small><small>' + esc(e.z) +
    '<i class="mt" data-mz="' + esc(e.z) + '"></i></small></span></a>';
}

/* ---------- modello di tutte le pagine interne ---------- */
const MENU = [["/stasera", "Stasera"], ["/weekend", "Weekend"], ["/eventi/", "Calendario"], ["/paesi/", "Paesi"], ["/mappa", "Mappa"]];
const INFO = [["/chi-siamo", "Chi siamo"], ["/come-pubblicare", "Come pubblicare un evento"], ["/pubblicizza", "Pubblicizza il tuo evento"], ["/contatti", "Contatti"], ["/privacy", "Privacy e cookie"]];
const voci = (L, url) => L.map(([u, t]) => '<a href="' + u + '"' + (u === url ? ' aria-current="page"' : "") + ">" + t + "</a>").join("");
// cat: [[indirizzo, nome], …] per il piè di pagina · senza: pagina da non mettere su Google (per esempio "non trovata") · annunci: false per non caricare la pubblicità
function pagina({ titolo, descr, url, corpo, img, ld, cat, testa, senza, annunci = !senza }) {
  const og = img ? (/^https?:/.test(img) ? img : SITO + img) : SITO + "/og.jpg";
  return `<!DOCTYPE html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<title>${esc(titolo)}</title>
<meta name="description" content="${esc(descr)}">
${senza ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${SITO + url}">`}
<meta name="theme-color" content="#0B0F17">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Serate Irpinia">
<meta property="og:locale" content="it_IT">
<meta property="og:title" content="${esc(titolo)}">
<meta property="og:description" content="${esc(descr)}">
<meta property="og:url" content="${SITO + url}">
<meta property="og:image" content="${esc(og)}">
<link rel="icon" href="/icon-192.png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preload" as="font" type="font/woff2" href="/vendor/font/barlow-condensed-800i.woff2" crossorigin>
<link rel="stylesheet" href="/pagine.css?v=9">
${ld ? '<script type="application/ld+json">' + JSON.stringify(ld).replace(/</g, "\\u003c") + "</script>\n" : ""}${annunci ? '<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-8376123176336019" crossorigin="anonymous"></script>\n' : ""}${testa || ""}<script defer src="/zoom.js?v=2"></script>
</head>
<body>
<header class="top"><div class="wrap"><a class="logo" href="/"><img src="/logo.webp" alt="" width="42" height="42"><span>Serate Irpinia</span></a><a class="btn sm" href="/#pubblica" data-pubblica>Pubblica</a></div></header>
<nav class="nt wrap" aria-label="Menu">${voci(MENU, url)}</nav>
<main class="wrap">
${corpo}
</main>
<footer class="wrap">
<nav class="nv" aria-label="Sezioni">${voci(MENU, url)}${voci(cat || [], url)}</nav>
<nav class="nv inf" aria-label="Informazioni">${voci(INFO, url)}</nav>
<p>© Serate Irpinia · Tutti gli eventi, le sagre, i concerti e le serate in provincia di Avellino. Orari e prezzi possono cambiare: conferma sempre con l’organizzatore. Le locandine appartengono ai rispettivi organizzatori e autori: per farne togliere una scrivi a <a href="mailto:serateirpinia@gmail.com">serateirpinia@gmail.com</a>. Meteo: <a href="https://www.met.no/" target="_blank" rel="noopener">MET Norway</a>.</p>
</footer>
<script defer src="/scheda.js?v=14"></script>
<script defer src="/meteo.js?v=4"></script>
<script type='module' src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{"token": "8eddb8d7ff1e4193a5c62293e74c5583"}'></script>
<script src="/traccia.js?v=8" defer></script>
</body>
</html>
`;
}

module.exports = { SITO, esc, ms, corta, orario, oggiCe, scheda, pagina };
