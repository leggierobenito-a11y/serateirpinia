import { leggiApprovati } from "./approvati.js";
import { ritocchiSito as ritocchi } from "./admin.js";
import CATT from "../strumenti/categorie.json";
import COMUNI from "../comuni.json";
// le serate del giorno prima restano visibili fino alle 6 del mattino (chi è fuori la notte le trova ancora)
const NOTTE = 6 * 36e5;
// /stasera e /weekend: pagine costruite al momento, così sono sempre aggiornate al giorno giusto (ora italiana).
// Usano eventi.json (gli eventi scritti nel sito) più gli eventi approvati da /admin.html.
const SITO = "https://serateirpinia.it";
const GG = ["domenica", "lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato"];
const MM = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
const CAT = ["Sagre", "Concerti", "DJ set", "Serate e feste", "Natale e mercatini", "Tradizioni e cultura"];
const esc = s => String(s ?? "").replace(/[&<>"]/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]));
const slug = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’']/g, "-").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const iso = s => { const [y, m, d] = s.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)); };
const fmt = d => d.toISOString().slice(0, 10);
const g = d => GG[d.getUTCDay()] + " " + d.getUTCDate() + " " + MM[d.getUTCMonth()];
const piu = (d, n) => new Date(d.getTime() + n * 864e5);
const periodi = e => e.r ? e.r.map(([a, b]) => [iso(a), iso(b)]) : [[iso(e.s), iso(e.e || e.s)]];
const tocca = (e, a, b) => periodi(e).some(([x, y]) => x <= b && y >= a);

async function tutti(request, env) {
  let L = [];
  try { L = await (await env.ASSETS.fetch(new URL("/eventi.json", request.url))).json(); } catch {}
  if (env.SERATE) try { L = L.concat(await leggiApprovati(env, request.url)); } catch {}
  const R = env.SERATE ? await ritocchi(env) : { fissati: {}, nascosti: [] };
  const oggi = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" }).format(new Date(Date.now() - NOTTE));
  const ritocca=(e,M)=>{const m=M&&M[e.im];if(!m)return e;const o=Object.assign({},e,{mod:1});if(m.s&&(m.s!==e.s||(m.e||null)!==(e.e||null)))delete o.r;for(const k in m)if(m[k]===null)delete o[k];else o[k]=m[k];return o;};
  return L.filter(e => e && e.s && e.n && e.im && !R.nascosti.includes(e.im)).map(e => ritocca(e, R.modifiche)).map(e => {
    const tf = R.fissati[e.im];
    if (tf) return tf >= oggi ? { ...e, top: 1 } : e;
    return e.top && e.tf && e.tf < oggi ? { ...e, top: 0 } : e;
  });
}

const img = e => e.src || "/locandine/" + e.im + ".webp";
const link = e => "/eventi/" + e.im; // anche gli eventi approvati dal pannello hanno la loro pagina (paginaEvento)
// con giorni precisi (e.r) elenca solo quelli da oggi in poi, non "da ... a ..."
const quando = e => {
  const oggi = iso(new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" }).format(new Date(Date.now() - NOTTE)));
  if (e.r) {
    const F = periodi(e).filter(([, y]) => y >= oggi), R = F.length ? F : periodi(e);
    const t = R.map(([x, y]) => (x < oggi ? oggi : x).getTime() === y.getTime() ? g(y) : "da " + g(x < oggi ? oggi : x) + " a " + g(y)).join(", ");
    return t[0].toUpperCase() + t.slice(1);
  }
  return e.e && e.e !== e.s ? "Da " + g(iso(e.s)) + " a " + g(iso(e.e)) : g(iso(e.s));
};
const mini = e => { const s = e.src; if (!s) return "/locandine/min/" + e.im + ".webp"; const m = s.match(/^\/locandine\/([a-z0-9]+)\.webp$/); if (m) return "/locandine/min/" + m[1] + ".webp"; return e.mini && s.startsWith("/api/locandina/") ? s + "?min=1" : s; };
const card = e => '<a class="ev" data-im="' + esc(e.im) + '" href="' + link(e) + '"><img src="' + esc(mini(e)) + '" alt="" loading="lazy" decoding="async"' + (mini(e) === img(e) ? "" : ' onerror="this.onerror=null;this.src=\'' + esc(img(e)) + '\'"') + ' style="aspect-ratio:' + (e.ar || .75) + '">' +
  "<span><b>" + esc(e.n) + "</b><small>" + esc(quando(e)) + (e.h ? " · " + esc(e.h.length > 60 ? e.h.slice(0, 58) + "…" : e.h) : "") + "</small><small>" + esc(e.z) + " · " + esc(e.c) + "</small></span></a>";

// eventi del prossimo weekend (per la notifica automatica del venerdì): {a, b, eventi} con le date in formato AAAA-MM-GG
export async function eventiWeekend(env) {
  const request = new Request(SITO + "/weekend");
  const oggi = iso(new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" }).format(new Date(Date.now() - NOTTE)));
  const PRI = {"DJ set":0,"Serate e feste":0,"Sagre":0,"Concerti":1}, pri = e => PRI[e.c] ?? 2;
  const dow = oggi.getUTCDay();
  let a = dow === 0 ? piu(oggi, -2) : dow === 6 ? piu(oggi, -1) : piu(oggi, 5 - dow); if (a < oggi) a = oggi;
  const b = dow === 0 ? oggi : piu(oggi, (7 - dow) % 7);
  const L = (await tutti(request, env)).filter(e => tocca(e, a, b)).sort((x, y) => (y.top ? 1 : 0) - (x.top ? 1 : 0) || pri(x) - pri(y) || (!!(x.e && x.e !== x.s) - !!(y.e && y.e !== y.s)) || (x.s < y.s ? -1 : x.s > y.s ? 1 : 0));
  return { a: fmt(a), b: fmt(b), eventi: L.map(e => ({ n: e.n, z: e.z, c: e.c, im: e.im, img: img(e), s: e.s, e: e.e || null })) };
}

export async function eventiOggi(env) {
  const request = new Request(SITO + "/stasera");
  const oggi = iso(new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" }).format(new Date(Date.now() - NOTTE)));
  const PRI = {"DJ set":0,"Serate e feste":0,"Sagre":0,"Concerti":1}, pri = e => PRI[e.c] ?? 2;
  const L = (await tutti(request, env)).filter(e => tocca(e, oggi, oggi)).sort((x, y) => (y.top ? 1 : 0) - (x.top ? 1 : 0) || pri(x) - pri(y) || (!!(x.e && x.e !== x.s) - !!(y.e && y.e !== y.s)));
  return { eventi: L.map(e => ({ n: e.n, z: e.z, c: e.c, im: e.im, img: img(e) })) };
}

export async function onRequest({ request, env }) {
  const url = new URL(request.url), quale = url.pathname.replace(/\/$/, "");
  const oggi = iso(new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" }).format(new Date(Date.now() - NOTTE)));
  const PRI = {"DJ set":0,"Serate e feste":0,"Sagre":0,"Concerti":1}, pri = e => PRI[e.c] ?? 2;
  // in ordine di data; a parità di giorno prima DJ set, serate e sagre, poi concerti, poi il resto
  const L = (await tutti(request, env)).sort((a, b) => (a.s < b.s ? -1 : a.s > b.s ? 1 : 0) || pri(a) - pri(b));
  let a, b, titolo, h1, intro, descr;
  if (quale === "/stasera") {
    a = b = oggi;
    titolo = "Stasera ad Avellino e in Irpinia: eventi di oggi | Serate Irpinia";
    h1 = "Cosa fare stasera ad Avellino e in Irpinia: gli eventi di oggi";
    descr = "Gli eventi di oggi, " + g(oggi) + ", ad Avellino e in provincia: serate, concerti, DJ set, sagre e mercatini.";
  } else {
    const dow = oggi.getUTCDay(); // 0 domenica … 6 sabato
    a = dow === 0 ? piu(oggi, -2) : dow === 6 ? piu(oggi, -1) : piu(oggi, 5 - dow);
    if (a < oggi) a = oggi;
    b = dow === 0 ? oggi : piu(oggi, (7 - dow) % 7);
    titolo = "Eventi nel weekend ad Avellino e in Irpinia | Serate Irpinia";
    h1 = "Eventi del weekend ad Avellino e in Irpinia";
    descr = "Gli eventi del weekend (" + g(a) + (fmt(a) === fmt(b) ? "" : " – " + g(b)) + ") ad Avellino e in provincia: serate, concerti, DJ set, sagre e mercatini.";
  }
  const es = L.filter(e => tocca(e, a, b));
  const top = es.filter(e => e.top), resto = es.filter(e => !e.top);
  const lista = top.concat(resto);
  const paesi = [...new Set(lista.map(e => e.z))];
  intro = lista.length
    ? (quale === "/stasera" ? "Oggi, " + g(oggi) + ", ci sono " : "Questo weekend, " + g(a) + (fmt(a) === fmt(b) ? "" : " – " + g(b)) + ", ci sono ") +
      lista.length + (lista.length === 1 ? " evento" : " eventi") + " in Irpinia, in " + paesi.length + (paesi.length === 1 ? " paese" : " paesi") + ": " +
      paesi.slice(0, 8).join(", ") + (paesi.length > 8 ? " e altri" : "") + ". Tocca un evento per vedere locandina, orari e luogo, e farti portare lì col navigatore."
    : "Per " + (quale === "/stasera" ? "stasera" : "questo weekend") + " non abbiamo ancora eventi in calendario. Qui sotto trovi i prossimi appuntamenti in Irpinia.";
  const prossimi = lista.length ? [] : L.filter(e => iso(e.e || e.s) >= oggi).slice(0, 12);
  const altro = quale === "/stasera" ? '<a class="btn alt" href="/weekend">Questo weekend</a>' : '<a class="btn alt" href="/stasera">Stasera</a>';
  const corpo = '<p class="crumb"><a href="/">Serate Irpinia</a></p><h1>' + h1 + '</h1><p class="lead">' + esc(intro) + "</p>" +
    '<div class="evs">' + (lista.length ? lista : prossimi).map(card).join("") + "</div>" +
    '<p><a class="btn" href="/">Tutte le locandine</a> ' + altro + ' <a class="btn alt" href="/mappa">Mappa degli eventi</a></p>' +
    "<h2>Eventi per paese</h2><p class=\"tags\">" + [...new Set(L.map(e => e.z))].sort((x, y) => x.localeCompare(y, "it")).map(z => '<a href="/paesi/' + slug(z) + '">' + esc(z) + "</a>").join("") + "</p>";
  const html = pagina({ titolo, descr, url: quale, corpo, img: lista[0] ? img(lista[0]) : "", ld: elenco(lista, h1) });
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300" } });
}

function pagina({ titolo, descr, url, corpo, img, ld }) {
  const og = img ? (img.startsWith("http") ? img : SITO + img) : SITO + "/og.jpg";
  const nav = '<nav class="nv" aria-label="Sezioni"><a href="/stasera">Stasera</a><a href="/weekend">Weekend</a><a href="/eventi/">Tutti gli eventi</a><a href="/paesi/">Paesi</a><a href="/mappa">Mappa</a>' +
    CAT.map(c => '<a href="/categorie/' + slug(c) + '">' + esc(c) + "</a>").join("") + "</nav>";
  return `<!DOCTYPE html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<title>${esc(titolo)}</title>
<meta name="description" content="${esc(descr)}">
<link rel="canonical" href="${SITO + url}">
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
${ld ? '<script type="application/ld+json">' + JSON.stringify(ld).replace(/</g, "\\u003c") + "</script>\n" : ""}<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-8376123176336019" crossorigin="anonymous"></script>
<link rel="stylesheet" href="/pagine.css?v=8">
<script defer src="/zoom.js?v=1"></script>
</head>
<body>
<header class="top"><div class="wrap"><a class="logo" href="/"><img src="/icon-192.png" alt="" width="36" height="36"><span>Serate Irpinia</span></a><a class="btn sm" href="/#pubblica" data-pubblica>Pubblica</a></div></header>
<main class="wrap">
${corpo}
</main>
<footer class="wrap">
${nav}
<nav class="nv" aria-label="Informazioni"><a href="/chi-siamo">Chi siamo</a><a href="/come-pubblicare">Come pubblicare un evento</a><a href="/pubblicizza">Pubblicizza il tuo evento</a><a href="/contatti">Contatti</a><a href="/privacy">Privacy e cookie</a></nav>
<p>© Serate Irpinia · Tutti gli eventi, le sagre, i concerti e le serate in provincia di Avellino. Orari e prezzi possono cambiare: conferma sempre con l’organizzatore. Le locandine appartengono ai rispettivi organizzatori e autori: per farne togliere una scrivi a <a href="mailto:serateirpinia@gmail.com">serateirpinia@gmail.com</a>.</p>
</footer>
<script defer src="/scheda.js?v=13"></script>
<script defer src="/meteo.js?v=3"></script>
<script type='module' src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{"token": "8eddb8d7ff1e4193a5c62293e74c5583"}'></script>
<script src="/traccia.js?v=7" defer></script>
</body>
</html>
`;
}

/* ---------- pagine SEO costruite al momento: paesi (tutti i 118 comuni), categorie, calendario, eventi del pannello ---------- */
const a_ = z => (/^[AaÀà]/.test(z) ? "ad " : "a ") + z;
const SLUGC = Object.fromEntries(Object.keys(COMUNI).map(z => [slug(z), z]));
const SLUGCAT = Object.fromEntries(Object.keys(CATT).map(c => [slug(c), c]));
const km = (p, q) => { const r = Math.PI / 180, a = Math.sin((q[0] - p[0]) * r / 2) ** 2 + Math.cos(p[0] * r) * Math.cos(q[0] * r) * Math.sin((q[1] - p[1]) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(a)); };
const oggiR = () => iso(new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" }).format(new Date(Date.now() - NOTTE)));
const giornoT = d => d.getUTCDate() + " " + MM[d.getUTCMonth()] + " " + d.getUTCFullYear();
const corto = (t, n) => t.length <= n ? t : t.slice(0, t.lastIndexOf(" ", n - 1)) + "…";
const PRIO = { "DJ set": 0, "Serate e feste": 0, "Sagre": 0, "Concerti": 1 };
// elenco per Google: gli eventi della pagina, ognuno col suo indirizzo
const elenco = (es, nome) => es.length ? { "@context": "https://schema.org", "@type": "ItemList", name: nome, numberOfItems: es.length,
  itemListElement: es.slice(0, 50).map((e, i) => ({ "@type": "ListItem", position: i + 1, url: SITO + link(e), name: e.n })) } : null;
const risposta = (html, status = 200, extra = {}) => new Response(html, { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300", ...extra } });
const testo = x => {
  const L = String(x || "").split(/\n+/).map(t => t.trim()).filter(Boolean);
  let h = "", ul = [];
  const fl = () => { if (ul.length) { h += '<ul class="pt">' + ul.map(t => "<li>" + esc(t) + "</li>").join("") + "</ul>"; ul = []; } };
  for (const l of L) { if (/^[•·▪-]\s+/.test(l)) ul.push(l.replace(/^[•·▪-]\s+/, "")); else { fl(); h += "<p>" + esc(l) + "</p>"; } }
  fl(); return h;
};
const lista = es => '<div class="evs">' + es.map(card).join("") + "</div>";
const tagPaesi = L => '<p class="tags">' + [...new Set(L.map(e => e.z))].sort((x, y) => x.localeCompare(y, "it")).map(z => '<a href="/paesi/' + slug(z) + '">' + esc(z) + "</a>").join("") + "</p>";

async function futuri(request, env) {
  const oggi = oggiR();
  return (await tutti(request, env)).filter(e => iso(e.e || e.s) >= oggi)
    .sort((a, b) => (a.s < b.s ? -1 : a.s > b.s ? 1 : 0) || (PRIO[a.c] ?? 2) - (PRIO[b.c] ?? 2));
}

export async function paginaPaese({ request, env }, sl) {
  const L = await futuri(request, env), oggi = oggiR();
  const mie = L.filter(e => slug(e.z) === sl);
  const nome = SLUGC[sl] || (mie[0] && mie[0].z);
  if (!nome) return null;
  const pos = COMUNI[nome];
  // eventi nei paesi vicini (entro 25 km), dal più vicino
  const vicini = pos ? L.filter(e => slug(e.z) !== sl && COMUNI[e.z]).map(e => [e, km(pos, COMUNI[e.z])])
    .filter(([, d]) => d <= 25).sort((x, y) => x[1] - y[1] || (x[0].s < y[0].s ? -1 : 1)) : [];
  const vic = vicini.slice(0, mie.length ? 8 : 12).map(([e]) => e);
  const dist = Object.fromEntries(vicini.map(([e, d]) => [e.z, Math.max(1, Math.round(d))]));
  const pv = [...new Set(vic.map(e => e.z))];
  const cz = [...new Set(mie.map(e => e.c.toLowerCase()))];
  const lead = mie.length
    ? (mie.length === 1 ? "C’è un evento in programma" : "Ci sono " + mie.length + " eventi in programma") + " " + a_(nome) + ", in provincia di Avellino (" + cz.join(", ") + "). Qui trovi date, orari, luogo e la locandina originale di ogni appuntamento. Elenco aggiornato al " + giornoT(oggi) + "."
    : "Al momento non abbiamo eventi in calendario " + a_(nome) + ". " + (pv.length ? "Ecco cosa c’è nei paesi vicini: " + pv.slice(0, 5).map(z => z + " (" + dist[z] + " km)").join(", ") + "." : "Qui sotto trovi i prossimi appuntamenti in Irpinia.") + " Elenco aggiornato al " + giornoT(oggi) + ".";
  const altri = vic.length ? vic : (mie.length ? [] : L.slice(0, 12));
  const corpo = '<p class="crumb"><a href="/">Serate Irpinia</a> › <a href="/paesi/">Paesi</a></p>' +
    "<h1>Eventi " + esc(a_(nome)) + (mie.length ? ": cosa fare oggi e nei prossimi giorni" : "") + '<i class="mt" data-mz="' + esc(nome) + '"></i></h1>' +
    '<p class="lead">' + esc(lead) + "</p>" + (mie.length ? lista(mie) : "") +
    (altri.length ? "<h2>" + (vic.length ? "Eventi nei paesi vicini " + esc(a_(nome)) : "I prossimi eventi in Irpinia") + "</h2>" + lista(altri) : "") +
    "<h2>Organizzi qualcosa " + esc(a_(nome)) + "?</h2><p>Sagre, feste, concerti, serate nei locali: pubblica gratis la locandina su Serate Irpinia, la guida agli eventi della provincia di Avellino. La controlliamo e la mettiamo online di solito entro un giorno.</p>" +
    '<p><a class="btn" href="/#pubblica" data-pubblica>Pubblica un evento</a> <a class="btn alt" href="/stasera">Stasera</a> <a class="btn alt" href="/mappa">Mappa degli eventi</a></p>' +
    "<h2>Eventi negli altri paesi dell’Irpinia</h2>" + tagPaesi(L.filter(e => slug(e.z) !== sl));
  const titolo = mie.length ? "Eventi " + a_(nome) + " oggi e nei prossimi giorni | Serate Irpinia" : "Eventi " + a_(nome) + " (AV) e nei paesi vicini | Serate Irpinia";
  const descr = corto(mie.length ? "Cosa fare " + a_(nome) + " (AV): " + mie.map(e => e.n).join(", ") + ". Date, orari, luoghi e locandine."
    : "Eventi " + a_(nome) + " (AV): sagre, feste, concerti e serate in programma" + (pv.length ? " e nei paesi vicini: " + pv.slice(0, 4).join(", ") : " in Irpinia") + ".", 158);
  return risposta(pagina({ titolo, descr, url: "/paesi/" + sl, corpo, img: (mie[0] || altri[0]) ? img(mie[0] || altri[0]) : "", ld: elenco(mie.length ? mie : altri, "Eventi " + a_(nome)) }));
}

export async function indicePaesi({ request, env }) {
  const L = await futuri(request, env), n = {};
  for (const e of L) n[e.z] = (n[e.z] || 0) + 1;
  const Z = Object.keys(COMUNI).sort((a, b) => a.localeCompare(b, "it"));
  const con = Z.filter(z => n[z]).length;
  const corpo = '<p class="crumb"><a href="/">Serate Irpinia</a></p><h1>Eventi per paese</h1><p class="lead">Tutti i 118 comuni della provincia di Avellino. Scegli un paese per vedere gli eventi in programma lì e nei paesi vicini: adesso ' + con + " paesi hanno almeno un evento in calendario.</p>" +
    '<ul class="pz">' + Z.map(z => '<li><a href="/paesi/' + slug(z) + '">' + esc(z) + "</a> <span>" + (n[z] ? n[z] + (n[z] === 1 ? " evento" : " eventi") : "") + "</span></li>").join("") + "</ul>";
  return risposta(pagina({ titolo: "Eventi per paese in Irpinia: i 118 comuni | Serate Irpinia", descr: "Scegli uno dei 118 comuni della provincia di Avellino e scopri sagre, concerti, feste e serate in programma lì e nei paesi vicini.", url: "/paesi/", corpo }));
}

export async function paginaCategoria({ request, env }, sl) {
  const c = SLUGCAT[sl]; if (!c) return null;
  const L = await futuri(request, env), es = L.filter(e => e.c === c), nome = c === "Serate e feste" ? "Feste e serate" : c;
  const anno = oggiR().getUTCFullYear();
  const pz = [...new Set(es.map(e => e.z))];
  const corpo = '<p class="crumb"><a href="/">Serate Irpinia</a> › <a href="/eventi/">Eventi</a></p>' +
    "<h1>" + esc(nome) + " in Irpinia e ad Avellino</h1><p class=\"lead\">" + esc(CATT[c]) + " " +
    (es.length ? "Al momento ne abbiamo in calendario " + es.length + ", in " + pz.length + (pz.length === 1 ? " paese" : " paesi") + ": " + pz.slice(0, 10).join(", ") + (pz.length > 10 ? " e altri" : "") + ". Aggiornati al " + giornoT(oggiR()) + "."
      : "In questo momento non ne abbiamo in calendario: qui sotto trovi gli altri eventi in programma.") + "</p>" +
    lista(es.length ? es : L.slice(0, 12)) +
    "<h2>Le altre categorie</h2><p class=\"tags\">" + Object.keys(CATT).filter(x => x !== c).map(x => '<a href="/categorie/' + slug(x) + '">' + esc(x) + "</a>").join("") + "</p>";
  return risposta(pagina({ titolo: nome + " in Irpinia " + anno + ": date e programma | Serate Irpinia", descr: corto(CATT[c], 158), url: "/categorie/" + sl, corpo, img: es[0] ? img(es[0]) : "", ld: elenco(es, nome + " in Irpinia") }));
}

export async function indiceEventi({ request, env }) {
  const L = await futuri(request, env), anno = oggiR().getUTCFullYear(), pz = new Set(L.map(e => e.z));
  const corpo = '<p class="crumb"><a href="/">Serate Irpinia</a></p><h1>Eventi in Irpinia e ad Avellino: il calendario completo</h1>' +
    '<p class="lead">Il calendario completo dei prossimi appuntamenti in provincia di Avellino, in ordine di data: ' + L.length + " eventi tra sagre, concerti, DJ set, feste e tradizioni in " + pz.size + " paesi. Aggiornato al " + giornoT(oggiR()) + ". Apri un evento per vedere la locandina, gli orari, il luogo e la descrizione completa.</p>" +
    lista(L) + "<h2>Eventi per paese</h2>" + tagPaesi(L);
  return risposta(pagina({ titolo: "Eventi in Irpinia " + anno + ": calendario di sagre, concerti e feste | Serate Irpinia", descr: "Il calendario di tutti gli eventi in Irpinia e in provincia di Avellino: sagre, concerti, DJ set, feste, mercatini di Natale e tradizioni.", url: "/eventi/", corpo, ld: elenco(L, "Eventi in Irpinia") }));
}

// orario d'inizio per Google: la prima ora scritta negli orari (dopo mezzanotte il giorno è ambiguo: solo la data)
const inizio = e => {
  if (e.e && e.e !== e.s) return e.s;
  const h = String(e.h || ""), m = h.match(/\b([01]?\d|2[0-3])[:.]([0-5]\d)\b|\b(?:ore|dalle)\s+([01]?\d|2[0-3])\b(?![:.]\d)/i);
  if (!m) return e.s;
  const hh = +(m[1] ?? m[3]); if (hh < 6) return e.s;
  const t = new Date(e.s + "T12:00:00Z").toLocaleString("en-US", { timeZone: "Europe/Rome", timeZoneName: "shortOffset" }), o = (t.match(/GMT\+(\d+)/) || [0, 1])[1];
  return e.s + "T" + String(hh).padStart(2, "0") + ":" + (m[2] ?? "00") + ":00+0" + o + ":00";
};

// pagina di un evento approvato dal pannello; un evento passato o tolto rimanda alla pagina del suo paese
export async function paginaEvento({ request, env }, im) {
  const T = await tutti(request, env), oggi = oggiR();
  let e = T.find(x => x.im === im || (x.id && x.id === im));
  if (e && e.im !== im) return Response.redirect(new URL("/eventi/" + e.im, request.url).toString(), 301);
  if (!e || iso(e.e || e.s) < oggi) {
    let z = e && e.z;
    let sz = z ? slug(z) : "";
    if (!sz) try { const A = await (await env.ASSETS.fetch(new Request(new URL("/dati/archivio.json", request.url)))).json(); const v = A.find(x => x.im === im); sz = v && v.z ? slug(v.z) : ""; } catch {}
    // eventi tolti prima che esistesse l'archivio: dati/vecchi.json (pagina -> paese), ricavato dalla storia del sito
    if (!sz) try { sz = (await (await env.ASSETS.fetch(new Request(new URL("/dati/vecchi.json", request.url)))).json())[im] || ""; } catch {}
    return sz ? Response.redirect(new URL("/paesi/" + sz, request.url).toString(), 301) : null;
  }
  const L = T.filter(x => iso(x.e || x.s) >= oggi && x !== e);
  const stessoPaese = L.filter(x => x.z === e.z).slice(0, 6), stessaCat = L.filter(x => x.c === e.c && x.z !== e.z).slice(0, 6);
  const pr = e.p > 0 ? "Prezzo: " + e.p + " €." + (e.pt ? " " + e.pt : "") : e.p === 0 ? (e.pt || "Ingresso gratuito") : (e.pt || "");
  const righe = [["Quando", quando(e)], ["Orari", e.h], ["Dove", (e.l || e.z) + (e.l && e.l !== e.z ? ", " + e.z : "") + " (AV)"], ["Categoria", e.c], ["Ingresso", pr]]
    .filter(r => r[1]).map(([k, v]) => "<dt>" + k + "</dt><dd>" + esc(v) + (k === "Dove" ? '<i class="mt" data-mz="' + esc(e.z) + '"></i>' : "") + "</dd>").join("");
  const nomeP = e.n.toLowerCase().includes(String(e.z).toLowerCase()) ? e.n : e.n + " " + a_(e.z);
  const breve0 = quando(e.r && e.r.length > 1 ? Object.assign({}, e, { r: undefined }) : e), breve = breve0[0].toUpperCase() + breve0.slice(1);
  const im1 = SITO + img(e);
  const ld = { "@context": "https://schema.org", "@type": "Event", name: e.n, startDate: inizio(e), endDate: e.e || e.s,
    eventStatus: "https://schema.org/EventScheduled", eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    location: { "@type": "Place", name: e.l || e.z, address: { "@type": "PostalAddress", addressLocality: e.z, addressRegion: "AV", addressCountry: "IT" } },
    image: [im1], description: e.x || e.n, url: SITO + link(e) };
  const corpo = '<p class="crumb"><a href="/">Serate Irpinia</a> › <a href="/paesi/' + slug(e.z) + '">Eventi ' + esc(a_(e.z)) + "</a></p>" +
    "<h1>" + esc(e.n) + "</h1>" + '<p class="sub">' + esc(quando(e).replace(/^./, c => c.toUpperCase())) + " · " + esc(e.z) + "</p>" +
    '<div class="ev1"><img class="loc" data-im="' + esc(e.im) + '" src="' + esc(img(e)) + '" alt="Locandina di ' + esc(e.n) + '" style="aspect-ratio:' + (e.ar || 0.75) + '">' +
    '<div><dl class="info">' + righe + "</dl><h2>Di cosa si tratta</h2>" + testo(e.x || "Tutti i dettagli sono sulla locandina.") +
    '<p class="nota">Informazioni prese dalla locandina ufficiale dell’evento. Orari, prezzi e programma possono cambiare: prima di partire conferma sempre con chi organizza.</p>' +
    '<p><a class="btn" href="https://www.google.com/maps/dir/?api=1&amp;destination=' + encodeURIComponent((e.l && e.l !== e.z ? e.l + ", " : "") + e.z + ", AV, Italia") + '" target="_blank" rel="noopener">📍 Portami a ' + esc(e.z) + "</a></p>" +
    '<p><a class="btn alt" href="/paesi/' + slug(e.z) + '">Tutti gli eventi ' + esc(a_(e.z)) + '</a> <a class="btn alt" href="/categorie/' + slug(e.c) + '">' + esc(e.c) + " in Irpinia</a></p></div></div>" +
    (stessoPaese.length ? "<h2>Altri eventi " + esc(a_(e.z)) + "</h2>" + lista(stessoPaese) : "") +
    (stessaCat.length ? "<h2>Altri eventi: " + esc(String(e.c).toLowerCase()) + "</h2>" + lista(stessaCat) : "");
  const j = JSON.stringify(e.im);
  const stat = '<script>(function(){var q=[[' + j + ',"pg"]];function s(){if(q.length){navigator.sendBeacon&&navigator.sendBeacon("/api/stat",JSON.stringify(q.splice(0)));}}' +
    'document.addEventListener("click",function(v){var a=v.target.closest("a");if(a&&a.href.indexOf("google.com/maps")>-1)q.push([' + j + ',"nav"]);});' +
    'addEventListener("visibilitychange",function(){if(document.visibilityState==="hidden")s();});addEventListener("pagehide",s);})();</script>';
  return risposta(pagina({ titolo: nomeP + " – " + breve + " | Serate Irpinia", descr: corto(breve + ", " + e.z + ". " + (e.x || e.n), 158), url: link(e), corpo: corpo + stat, img: img(e), ld }));
}

// la sitemap del sito più le pagine degli eventi approvati dal pannello
export async function sitemap({ request, env }) {
  const r = await env.ASSETS.fetch(new Request(new URL("/sitemap.xml", request.url)));
  let x = await r.text();
  try {
    const oggi = oggiR(), d = fmt(oggi);
    const visti = new Set();
    const extra = (await tutti(request, env)).filter(e => e.src && iso(e.e || e.s) >= oggi && !x.includes("<loc>" + SITO + link(e) + "</loc>") && !visti.has(e.im) && visti.add(e.im))
      .map(e => "  <url><loc>" + SITO + link(e) + "</loc><lastmod>" + d + "</lastmod><changefreq>weekly</changefreq></url>").join("\n");
    if (extra) x = x.replace("</urlset>", extra + "\n</urlset>");
  } catch {}
  return new Response(x, { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" } });
}
