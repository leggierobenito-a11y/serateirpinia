import { leggiApprovati } from "./approvati.js";
import { ritocchiSito as ritocchi } from "./admin.js";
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
const link = e => e.src ? "/?e=" + encodeURIComponent(e.im) : "/eventi/" + e.im;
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
  if (quale.startsWith("/paesi/")) {
    // pagina di un paese che non ha la sua pagina fissa (es. solo eventi approvati dal pannello)
    const sl = quale.slice(7), mie = L.filter(e => slug(e.z) === sl && iso(e.e || e.s) >= oggi);
    const nome = mie[0] ? mie[0].z : sl.split("-").map(w => /^(di|del|della|sul|le|la|dei)$/.test(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
    const t = "Eventi a " + nome + " (AV) | Serate Irpinia";
    const intro2 = mie.length ? "I prossimi " + (mie.length === 1 ? "evento" : mie.length + " eventi") + " a " + nome + ": tocca per vedere locandina, orari e luogo." : "Per ora non ci sono eventi in programma a " + nome + ". Qui sotto i prossimi appuntamenti in Irpinia.";
    const lst = mie.length ? mie : L.filter(e => iso(e.e || e.s) >= oggi).slice(0, 12);
    const corpo2 = '<p class="crumb"><a href="/">Serate Irpinia</a> › <a href="/paesi/">Paesi</a></p><h1>Eventi a ' + esc(nome) + '</h1><p class="lead">' + esc(intro2) + '</p><div class="evs">' + lst.map(card).join("") +
      '</div><p><a class="btn" href="/">Tutte le locandine</a> <a class="btn alt" href="/stasera">Stasera</a> <a class="btn alt" href="/mappa">Mappa degli eventi</a></p>';
    return new Response(pagina({ titolo: t, descr: "Eventi, serate e sagre a " + nome + " in provincia di Avellino.", url: quale, corpo: corpo2, img: lst[0] ? img(lst[0]) : "" }),
      { status: mie.length ? 200 : 404, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300" } });
  }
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
  const html = pagina({ titolo, descr, url: quale, corpo, img: lista[0] ? img(lista[0]) : "" });
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300" } });
}

function pagina({ titolo, descr, url, corpo, img }) {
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
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-8376123176336019" crossorigin="anonymous"></script>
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
<script type='module' src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{"token": "8eddb8d7ff1e4193a5c62293e74c5583"}'></script>
<script src="/traccia.js?v=7" defer></script>
</body>
</html>
`;
}
