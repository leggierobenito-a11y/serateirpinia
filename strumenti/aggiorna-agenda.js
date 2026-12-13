// Rigenera il "Calendario eventi in Irpinia" in index.html a partire dall'elenco EVENTI,
// e aggiorna la data in sitemap.xml. Uso: node strumenti/aggiorna-agenda.js [AAAA-MM-GG]
const fs = require("fs"), path = require("path");
// a parità di giorno: prima DJ set, serate e sagre, poi concerti, poi il resto
const PRI = {"DJ set":0,"Serate e feste":0,"Sagre":0,"Concerti":1};
const root = path.join(__dirname, ".."), file = path.join(root, "index.html");
let html = fs.readFileSync(file, "utf8");
const a = html.indexOf("const EVENTI="), b = html.indexOf("\n];", a);
const oggiS = process.argv[2] || new Date().toISOString().slice(0, 10);
const iso = s => { const [y, m, d] = s.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)); };
const oggi = iso(oggiS), anno = oggi.getUTCFullYear();

// archivio degli eventi finiti (dati/archivio.json, non pubblico): serve ai report per gli organizzatori
function archivia(L) {
  const fa = path.join(root, "dati", "archivio.json");
  let A = []; try { A = JSON.parse(fs.readFileSync(fa, "utf8")); } catch {}
  const gia = new Set(A.map(e => e.im));
  for (const e of L) {
    if (gia.has(e.im)) continue;
    const o = { im: e.im, src: "/locandine/archivio/" + e.im + ".webp" };
    for (const k of ["n", "s", "e", "h", "l", "z", "c", "pt"]) if (e[k]) o[k] = e[k];
    if (e.x) o.x = String(e.x).slice(0, 300);
    A.push(o);
  }
  fs.mkdirSync(path.dirname(fa), { recursive: true });
  fs.writeFileSync(fa, JSON.stringify(A.slice(-800), null, 0).replace(/\},\{/g, "},\n{") + "\n");
}
// toglie da index.html gli eventi già finiti (riga dell'evento, rapporto in AR e file della locandina)
{
  const righe = html.slice(a, b).split("\n");
  const tolti = [], finiti = [];
  const tieni = righe.filter(r => {
    if (!r.startsWith("{")) return true;
    const ev = Function("return " + r.replace(/,\s*$/, ""))();
    if (iso(ev.e || ev.s) >= oggi) return true;
    tolti.push(ev.im); finiti.push(ev); return false;
  });
  if (tolti.length) {
    html = html.slice(0, a) + tieni.join("\n") + html.slice(b);
    for (const im of tolti) {
      html = html.replace(new RegExp('"' + im + '": [0-9.]+, ?'), "").replace(new RegExp(', "' + im + '": [0-9.]+'), "");
      // la miniatura resta in locandine/archivio/ per i report agli organizzatori
      const mi = path.join(root, "locandine", "min", im + ".webp"), ad = path.join(root, "locandine", "archivio");
      if (fs.existsSync(mi)) { fs.mkdirSync(ad, { recursive: true }); fs.renameSync(mi, path.join(ad, im + ".webp")); }
      const f = path.join(root, "locandine", im + ".webp");
      if (fs.existsSync(f)) fs.unlinkSync(f);
    }
    archivia(finiti);
    console.log("Tolti " + tolti.length + " eventi passati: " + tolti.join(", "));
  }
}
const a1 = html.indexOf("const EVENTI="), b1 = html.indexOf("\n];", a1);
const EVENTI = Function("return " + html.slice(a1 + 13, b1 + 3))();
const GG = ["domenica", "lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato"];
const MM = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
const esc = s => String(s).replace(/[&<>"]/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]));
const g = (d, y) => GG[d.getUTCDay()] + " " + d.getUTCDate() + " " + MM[d.getUTCMonth()] + (y ? " " + d.getUTCFullYear() : "");
const cap = s => s[0].toUpperCase() + s.slice(1);
const fine = e => e.e || e.s;
const quando = e => {
  if (e.r) {
    const gy = x => g(iso(x), iso(x).getUTCFullYear() !== anno); // l'anno solo se non è quello in corso
    return cap(e.r.map(([x, y]) => x === y ? gy(x) : "da " + gy(x) + " a " + gy(y)).join(", "));
  }
  const s = iso(e.s), f = iso(fine(e)), y = f.getUTCFullYear() !== anno;
  return e.e && e.e !== e.s ? "Da " + g(s) + " a " + g(f, y) : cap(g(s, y));
};
const prezzo = e => e.p > 0 ? "Prezzo: " + e.p + " €." + (e.pt ? " " + e.pt : "") : e.p === 0 ? (e.pt || "Ingresso gratuito") : (e.pt || "");
const L = EVENTI.map((e, i) => [e, i]).filter(([e]) => iso(fine(e)) >= oggi)
  .sort((x, y) => iso(x[0].s) - iso(y[0].s) || ((PRI[x[0].c] ?? 2) - (PRI[y[0].c] ?? 2)) || x[1] - y[1]).map(([e]) => e);
const art = e => {
  const extra = [e.h, prezzo(e)].filter(Boolean).join(" · ");
  return '<article class="ag"><h3><a href="/eventi/' + e.im + '">' + esc(e.n) + '</a></h3><p class="agm"><time datetime="' + e.s + '">' + esc(quando(e)) + "</time> · " +
    esc(e.z) + (e.l && e.l !== e.z ? ", " + esc(e.l) : "") + " · " + esc(e.c) + "</p>" + (extra ? '<p class="agm">' + esc(extra).replace(/\s*\n+\s*/g, " ") + "</p>" : "") +
    (e.x ? "<p>" + esc(e.x).replace(/\s*\n+\s*/g, "<br>") + "</p>" : "") + "</article>";
};
const d = iso(oggiS);
const blocco = "<!-- AGENDA:INIZIO (generata in automatico, non modificare a mano) -->\n" +
  '<p class="lead">Tutti i prossimi appuntamenti in Irpinia, in ordine di data. Elenco aggiornato al ' + d.getUTCDate() + " " + MM[d.getUTCMonth()] + " " + d.getUTCFullYear() + ".</p>\n" +
  L.map(art).join("\n") + "\n<!-- AGENDA:FINE -->";
html = html.replace(/<!-- AGENDA:INIZIO[\s\S]*?<!-- AGENDA:FINE -->/, blocco)
  .replace(/(<summary[^>]*>Mostra tutti gli eventi )\(\d+\)/, "$1(" + L.length + ")");
fs.writeFileSync(file, html);
// pagine di eventi, paesi e categorie + sitemap.xml
const a2 = html.indexOf("const AR={"), AR = Function("return " + html.slice(a2 + 9, html.indexOf("};", a2) + 1))();
const r = require("./pagine.js")({ EVENTI, AR, oggiS, quando, prezzo });
// eventi.json: gli eventi in corso e futuri, letti da mappa, storie e pagine "Stasera"/"Weekend"
fs.writeFileSync(path.join(root, "eventi.json"), JSON.stringify(L.map(e => Object.assign({}, e, { ar: AR[e.im] || 0.75 }))));
console.log("Pagine generate: " + r.eventi + " eventi, " + r.paesi + " paesi, " + r.categorie + " categorie");
console.log("Agenda aggiornata: " + L.length + " eventi");
