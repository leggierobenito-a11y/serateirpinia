// Genera le pagine di contenuto del sito a partire dall'elenco EVENTI di index.html:
//   /eventi/<im>      una pagina per ogni evento in corso o futuro
//   /eventi/          l'elenco completo
//   /paesi/<paese>    gli eventi di ogni paese, /paesi/ l'elenco dei paesi
//   /categorie/<cat>  gli eventi di ogni categoria
// e riscrive sitemap.xml. Viene chiamato da aggiorna-agenda.js (non serve lanciarlo a mano).
const fs = require("fs"), path = require("path");
// a parità di giorno: prima DJ set, serate e sagre, poi concerti, poi il resto
const PRI = {"DJ set":0,"Serate e feste":0,"Sagre":0,"Concerti":1};
const root = path.join(__dirname, ".."), SITO = "https://serateirpinia.it";

const a_ = z => (/^[AaÀà]/.test(z) ? "ad " : "a ") + z;
const esc = s => String(s).replace(/[&<>"]/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]));
// descrizione in paragrafi: ogni riga un paragrafo, le righe che iniziano con • diventano un elenco
const testo = x => {
  const L = String(x || "").split(/\n+/).map(s => s.trim()).filter(Boolean);
  let h = "", ul = [];
  const fl = () => { if (ul.length) { h += '<ul class="pt">' + ul.map(t => "<li>" + esc(t) + "</li>").join("") + "</ul>"; ul = []; } };
  for (const l of L) { if (/^[•·▪-]\s+/.test(l)) ul.push(l.replace(/^[•·▪-]\s+/, "")); else { fl(); h += "<p>" + esc(l) + "</p>"; } }
  fl(); return h;
};
const slug = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’']/g, "-").toLowerCase()
  .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const CAT = {
  "Sagre": "Le sagre dell’Irpinia sono il modo migliore per conoscere la cucina di ogni paese: piatti della tradizione, vino del territorio, musica e stand in piazza, quasi sempre organizzati dalle Pro Loco e dalle associazioni locali.",
  "Natale e mercatini": "Mercatini, villaggi di Babbo Natale, presepi viventi e luminarie: il periodo delle feste in Irpinia è pieno di appuntamenti nei centri storici, spesso a ingresso libero e adatti alle famiglie.",
  "Tradizioni e cultura": "Riti del fuoco, carnevali storici, feste patronali, presepi e rievocazioni: gli appuntamenti che tengono vive le tradizioni dei paesi irpini, insieme a mostre, teatro e incontri culturali.",
  "Serate e feste": "Feste in cantina, serate a tema, cene spettacolo e tombolate: gli appuntamenti per passare una serata in compagnia nei locali e nelle piazze della provincia di Avellino.",
  "Concerti": "Concerti dal vivo in Irpinia: band, cantautori, musica popolare e tributi, nei locali, nei teatri e nelle piazze della provincia.",
  "DJ set": "DJ set e serate nei club e nei locali dell’Irpinia: house, techno, reggaeton, commerciale e musica anni ’90, con le line-up di ogni serata."
};

module.exports = function genera({ EVENTI, AR, oggiS, quando, prezzo }) {
  const iso = s => { const [y, m, d] = s.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)); };
  const MM = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
  const anno = oggiS.slice(0, 4), oggi = iso(oggiS), oggiTxt = oggi.getUTCDate() + " " + MM[oggi.getUTCMonth()] + " " + oggi.getUTCFullYear();
  const fine = e => e.e || e.s;
  const L = EVENTI.map((e, i) => [e, i]).filter(([e]) => iso(fine(e)) >= oggi)
    .sort((x, y) => iso(x[0].s) - iso(y[0].s) || ((PRI[x[0].c] ?? 2) - (PRI[y[0].c] ?? 2)) || x[1] - y[1]).map(([e]) => e);
  const urlE = e => "/eventi/" + e.im, urlP = z => "/paesi/" + slug(z), urlC = c => "/categorie/" + slug(c);
  const corto = (s, n) => s.length <= n ? s : s.slice(0, s.lastIndexOf(" ", n - 1)) + "…";
  const norm = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const conPaese = e => norm(e.n).includes(norm(e.z)) ? e.n : e.n + " " + a_(e.z);
  // orario d'inizio per Google: prima ora scritta negli orari ("ore 21:00", "dalle 20.30", "ore 21")
  const ora = e => {
    if (e.e && e.e !== e.s) return "";                       // più giorni: a Google basta la data
    const h = String(e.h || ""), re = /\b([01]?\d|2[0-3])[:.]([0-5]\d)\b|\bore\s+([01]?\d|2[0-3])\b(?![:.]\d)/gi;
    for (let m; (m = re.exec(h));) {
      if (/entro\s*(l['’]\s*)?$/i.test(h.slice(Math.max(0, m.index - 10), m.index))) continue; // "entro l'1:00" non è l'inizio
      const hh = +(m[1] ?? m[3]);
      return hh < 6 ? "" : String(hh).padStart(2, "0") + ":" + (m[2] ?? "00"); // dopo mezzanotte il giorno è ambiguo
    }
    return "";
  };
  const fuso = d => { const t = new Date(d + "T12:00:00Z").toLocaleString("en-US", { timeZone: "Europe/Rome", timeZoneName: "shortOffset" }); const m = t.match(/GMT([+-]\d+)/); return (m && +m[1] < 0 ? "-" : "+") + String(Math.abs(m ? +m[1] : 1)).padStart(2, "0") + ":00"; };
  const inizio = e => { const o = ora(e); return o ? e.s + "T" + o + ":00" + fuso(e.s) : e.s; };

  // svuota le cartelle generate, così gli eventi passati spariscono
  for (const d of ["eventi", "paesi", "categorie"]) {
    fs.rmSync(path.join(root, d), { recursive: true, force: true });
    fs.mkdirSync(path.join(root, d));
  }
  const scrivi = (url, html) => {
    const f = path.join(root, url.endsWith("/") ? url + "index.html" : url + ".html");
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, html);
  };

  const card = e => '<a class="ev" data-im="' + e.im + '" href="' + urlE(e) + '"><img src="/locandine/min/' + e.im + '.webp" alt="" loading="lazy" decoding="async" onerror="this.onerror=null;this.src=\'/locandine/' + e.im + '.webp\'" style="aspect-ratio:' + (AR[e.im] || .75) + '">' +
    '<span><b>' + esc(e.n) + '</b><small>' + esc(quando(e)) + "</small><small>" + esc(e.z) + " · " + esc(e.c) + "</small></span></a>";
  const lista = es => '<div class="evs">' + es.map(card).join("") + "</div>";

  const paesi = [...new Set(L.map(e => e.z))].sort((a, b) => a.localeCompare(b, "it"));
  const cats = Object.keys(CAT).filter(c => L.some(e => e.c === c));
  const nav = '<nav class="nv" aria-label="Sezioni"><a href="/stasera">Stasera</a><a href="/weekend">Weekend</a><a href="/eventi/">Tutti gli eventi</a><a href="/paesi/">Paesi</a><a href="/mappa">Mappa</a>' +
    cats.map(c => '<a href="' + urlC(c) + '">' + esc(c) + "</a>").join("") + "</nav>";

  const urls = [["/", "daily"], ["/stasera", "daily"], ["/weekend", "daily"], ["/eventi/", "daily"], ["/paesi/", "daily"], ["/mappa", "daily"]];
    for (const s of ["chi-siamo", "come-pubblicare", "pubblicizza", "contatti", "privacy"]) urls.push(["/" + s, "monthly"]);

  /* ---------- pagine dei singoli eventi ---------- */
  for (const e of L) {
    const stessoPaese = L.filter(x => x !== e && x.z === e.z).slice(0, 6);
    const stessaCat = L.filter(x => x !== e && x.c === e.c && x.z !== e.z).slice(0, 6);
    const pr = prezzo(e);
    const righe = [["Quando", quando(e)], ["Orari", e.h], ["Dove", e.l + (e.l === e.z ? "" : ", " + e.z) + " (AV)"], ["Categoria", e.c], ["Ingresso", pr]]
      .filter(r => r[1]).map(([k, v]) => "<dt>" + k + "</dt><dd>" + esc(v) + (k === "Dove" ? '<i class="mt" data-mz="' + esc(e.z) + '"></i>' : "") + "</dd>").join("");
    const ld = {
      "@context": "https://schema.org", "@type": "Event", name: e.n, startDate: inizio(e), endDate: fine(e),
      eventStatus: "https://schema.org/EventScheduled", eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
      location: { "@type": "Place", name: e.l, address: { "@type": "PostalAddress", addressLocality: e.z, addressRegion: "AV", addressCountry: "IT" } },
      image: [SITO + "/locandine/" + e.im + ".webp"], description: e.x, url: SITO + urlE(e)
    };
    if (e.p >= 0 && e.p !== undefined) ld.offers = { "@type": "Offer", price: String(e.p), priceCurrency: "EUR", url: SITO + urlE(e) };
    const descr = corto(quando(e) + ", " + e.z + ". " + e.x, 158);
    const corpo =
      '<p class="crumb"><a href="/">Serate Irpinia</a> › <a href="' + urlP(e.z) + '">Eventi ' + esc(a_(e.z)) + "</a></p>" +
      "<h1>" + esc(e.n) + "</h1>" +
      '<p class="sub">' + esc(quando(e)) + " · " + esc(e.z) + "</p>" +
      '<div class="ev1"><img class="loc" data-im="' + e.im + '" src="/locandine/' + e.im + '.webp" alt="Locandina di ' + esc(e.n) + '" style="aspect-ratio:' + (AR[e.im] || .75) + '">' +
      '<div><dl class="info">' + righe + "</dl>" +
      "<h2>Di cosa si tratta</h2>" + testo(e.x) +
      '<p class="nota">Informazioni prese dalla locandina ufficiale dell’evento. Orari, prezzi e programma possono cambiare: prima di partire conferma sempre con chi organizza.</p>' +
      '<p><a class="btn" href="https://www.google.com/maps/dir/?api=1&amp;destination=' + encodeURIComponent(e.z + ", AV, Italia") + '" target="_blank" rel="noopener">📍 Portami a ' + esc(e.z) + '</a></p>' +
      '<p><a class="btn alt" href="' + urlP(e.z) + '">Tutti gli eventi ' + esc(a_(e.z)) + '</a> <a class="btn alt" href="' + urlC(e.c) + '">' + esc(e.c) + " in Irpinia</a></p></div></div>" +
      (stessoPaese.length ? "<h2>Altri eventi " + esc(a_(e.z)) + "</h2>" + lista(stessoPaese) : "") +
      (stessaCat.length ? "<h2>Altri eventi: " + esc(e.c.toLowerCase()) + "</h2>" + lista(stessaCat) : "");
    const stat = '<script>(function(){var q=[["' + e.im + '","pg"]];function s(){if(q.length){navigator.sendBeacon&&navigator.sendBeacon("/api/stat",JSON.stringify(q.splice(0)));}}' +
      'document.addEventListener("click",function(v){var a=v.target.closest("a");if(a&&a.href.indexOf("google.com/maps")>-1)q.push(["' + e.im + '","nav"]);});' +
      'addEventListener("visibilitychange",function(){if(document.visibilityState==="hidden")s();});addEventListener("pagehide",s);})();</script>';
    scrivi(urlE(e), pagina({ titolo: conPaese(e) + " – " + quando(e.r && e.r.length > 2 ? Object.assign({}, e, { r: undefined }) : e) + " | Serate Irpinia", descr, url: urlE(e), corpo: corpo + stat, ld, img: "/locandine/" + e.im + ".webp", nav }));
    urls.push([urlE(e), "weekly"]);
  }

  /* ---------- elenco di tutti gli eventi ---------- */
  scrivi("/eventi/", pagina({
    titolo: "Eventi in Irpinia " + anno + ": calendario di sagre, concerti e feste | Serate Irpinia",
    descr: "Il calendario di tutti gli eventi in Irpinia e in provincia di Avellino: sagre, concerti, DJ set, feste, mercatini di Natale e tradizioni.",
    url: "/eventi/", nav,
    corpo: "<h1>Eventi in Irpinia e ad Avellino: il calendario completo</h1>" +
      "<p class=\"lead\">Il calendario completo dei prossimi appuntamenti in provincia di Avellino, in ordine di data: " + L.length +
      " eventi tra sagre, concerti, DJ set, feste e tradizioni in " + paesi.length + " paesi. Aggiornato al " + oggiTxt +
      ". Apri un evento per vedere la locandina, gli orari, il luogo e la descrizione completa.</p>" + lista(L)
  }));

  /* ---------- paesi ---------- */
  for (const z of paesi) {
    const es = L.filter(e => e.z === z);
    const cz = [...new Set(es.map(e => e.c.toLowerCase()))];
    const altri = paesi.filter(p => p !== z);
    scrivi(urlP(z), pagina({
      titolo: "Eventi " + a_(z) + " oggi e nei prossimi giorni | Serate Irpinia",
      descr: corto("Cosa fare " + a_(z) + " (AV): " + es.map(e => e.n).join(", ") + ". Date, orari, luoghi e locandine.", 158),
      url: urlP(z), nav,
      corpo: '<p class="crumb"><a href="/">Serate Irpinia</a> › <a href="/paesi/">Paesi</a></p>' +
        "<h1>Eventi " + esc(a_(z)) + ": cosa fare oggi e nei prossimi giorni</h1>" +
        '<p class="lead">' + (es.length === 1 ? "C’è un evento in programma" : "Ci sono " + es.length + " eventi in programma") + " " + esc(a_(z)) +
        ", in provincia di Avellino (" + cz.join(", ") + "). Qui trovi le date, gli orari, il luogo esatto e la locandina originale di ogni appuntamento. Elenco aggiornato al " + oggiTxt + ".</p>" +
        lista(es) +
        "<h2>Eventi negli altri paesi dell’Irpinia</h2><p class=\"tags\">" + altri.map(p => '<a href="' + urlP(p) + '">' + esc(p) + "</a>").join("") + "</p>"
    }));
    urls.push([urlP(z), "daily"]);
  }
  scrivi("/paesi/", pagina({
    titolo: "Eventi per paese in Irpinia | Serate Irpinia",
    descr: "Scegli un paese della provincia di Avellino e scopri sagre, concerti, feste e serate in programma.",
    url: "/paesi/", nav,
    corpo: "<h1>Eventi per paese</h1><p class=\"lead\">Scegli un paese dell’Irpinia per vedere tutti gli eventi in programma lì. Sono elencati solo i paesi che hanno almeno un evento nei prossimi giorni o settimane.</p>" +
      '<ul class="pz">' + paesi.map(z => { const n = L.filter(e => e.z === z).length; return '<li><a href="' + urlP(z) + '">' + esc(z) + "</a> <span>" + n + (n === 1 ? " evento" : " eventi") + "</span></li>"; }).join("") + "</ul>"
  }));

  /* ---------- categorie ---------- */
  for (const c of cats) {
    const es = L.filter(e => e.c === c);
    scrivi(urlC(c), pagina({
      titolo: (c === "Serate e feste" ? "Feste e serate" : c) + " in Irpinia " + anno + ": date e programma | Serate Irpinia",
      descr: corto(CAT[c], 158),
      url: urlC(c), nav,
      corpo: '<p class="crumb"><a href="/">Serate Irpinia</a> › <a href="/eventi/">Eventi</a></p>' +
        "<h1>" + esc(c === "Serate e feste" ? "Feste e serate" : c) + " in Irpinia e ad Avellino</h1><p class=\"lead\">" + esc(CAT[c]) + " Al momento ne abbiamo in calendario " + es.length + ", aggiornati al " + oggiTxt + ".</p>" + lista(es)
    }));
    urls.push([urlC(c), "daily"]);
  }

  /* ---------- pagine fisse ---------- */
  const IG = '<a href="https://instagram.com/serateirpinia" target="_blank" rel="noopener">@serateirpinia</a>';
  const DM = '<a href="https://ig.me/m/serateirpinia" target="_blank" rel="noopener">un messaggio su Instagram</a>';
  scrivi("/chi-siamo", pagina({
    titolo: "Chi siamo | Serate Irpinia", url: "/chi-siamo", nav,
    descr: "Serate Irpinia raccoglie in un solo posto le locandine di sagre, concerti, DJ set, feste e tradizioni in provincia di Avellino.",
    corpo: "<h1>Chi siamo</h1>" +
      "<p class=\"lead\">Serate Irpinia è la guida agli eventi della provincia di Avellino: ogni giorno raccogliamo le locandine di sagre, concerti, DJ set, feste, mercatini e appuntamenti della tradizione, e le mettiamo in un solo posto.</p>" +
      "<h2>Perché esiste</h2><p>In Irpinia succedono tantissime cose, ma le informazioni sono sparse tra decine di pagine Instagram, gruppi WhatsApp, volantini nei bar e post dei Comuni. Chi vuole uscire una sera finisce spesso per non sapere cosa c’è, o per scoprirlo il giorno dopo. Serate Irpinia nasce per risolvere questo: apri il sito e vedi subito cosa fare stasera, nel weekend o nelle prossime settimane, paese per paese.</p>" +
      "<h2>Cosa trovi sul sito</h2><p>Ogni evento ha la sua pagina con la locandina originale, la data, gli orari quando sono indicati, il paese e il luogo, il prezzo se è noto e una descrizione scritta da noi a partire dalle informazioni ufficiali. Puoi sfogliare gli eventi <a href=\"/eventi/\">in ordine di data</a>, <a href=\"/paesi/\">per paese</a> o per categoria: " +
      cats.map(c => '<a href="' + urlC(c) + '">' + esc(c.toLowerCase()) + "</a>").join(", ") + ". Gli eventi passati vengono tolti, così trovi solo quello che deve ancora succedere.</p>" +
      "<h2>Quali zone copriamo</h2><p>Tutta la provincia di Avellino: Avellino e l’hinterland, la Valle del Sabato e la Valle dell’Irno, il Serinese, il Partenio e il Baianese, la Valle dell’Ufita e la Baronia, l’Alta Irpinia, la zona del Taurasi e del Fiano. Pubblichiamo eventi di paesi grandi e piccoli, dalle feste di piazza ai club.</p>" +
      "<h2>Da dove arrivano le informazioni</h2><p>Le locandine ci arrivano direttamente da organizzatori, locali, Pro Loco, associazioni e Comuni, oppure le raccogliamo dai loro canali ufficiali. Controlliamo date e luoghi prima di pubblicare, ma orari, prezzi e programmi possono cambiare all’ultimo momento: prima di partire conferma sempre con chi organizza.</p>" +
      "<h2>Seguici</h2><p>Su Instagram, " + IG + ", pubblichiamo ogni giorno le storie con gli eventi della serata. Per segnalazioni, correzioni o collaborazioni trovi tutto nella pagina <a href=\"/contatti\">Contatti</a>.</p>"
  }));
  scrivi("/come-pubblicare", pagina({
    titolo: "Come pubblicare un evento in Irpinia | Serate Irpinia", url: "/come-pubblicare", nav,
    descr: "Organizzi una sagra, un concerto o una serata in provincia di Avellino? Pubblica gratis la tua locandina su Serate Irpinia.",
    corpo: "<h1>Come pubblicare un evento</h1>" +
      "<p class=\"lead\">Organizzi una sagra, un concerto, una serata in un locale o una festa di paese in provincia di Avellino? Puoi pubblicare la tua locandina su Serate Irpinia gratuitamente.</p>" +
      "<h2>1. Compila il modulo</h2><p>Vai sulla <a href=\"/#pubblica\">pagina principale</a> e premi <b>Pubblica un evento</b>. Inserisci il nome dell’evento, il primo e l’ultimo giorno, gli orari, il paese, il luogo, la categoria, il prezzo (o spunta “ingresso gratuito”) e una breve descrizione del programma.</p>" +
      "<h2>2. Carica la locandina</h2><p>Carica l’immagine della locandina, anche una foto fatta col telefono o lo screenshot del post Instagram. Il sito la ridimensiona da solo. Le locandine verticali, come quelle dei post e delle storie, sono perfette.</p>" +
      "<h2>3. Lascia un contatto</h2><p>Indica il tuo profilo Instagram o un numero di telefono. Non viene pubblicato: ci serve solo se dobbiamo chiederti un chiarimento.</p>" +
      "<h2>4. Controlliamo e pubblichiamo</h2><p>Ogni proposta viene letta da una persona prima di andare online, di solito entro un giorno. Controlliamo che date e luogo siano chiari e scriviamo una descrizione. L’evento resta sul sito fino all’ultimo giorno, poi viene tolto in automatico.</p>" +
      "<h2>Cosa pubblichiamo</h2><p>Eventi aperti al pubblico in provincia di Avellino: sagre, feste patronali, concerti, DJ set, serate nei locali, mercatini, spettacoli, presepi viventi, carnevali e manifestazioni culturali. Non pubblichiamo eventi privati, raccolte di dati personali o contenuti che non riguardano l’Irpinia.</p>" +
      "<h2>Vuoi più visibilità?</h2><p>Se vuoi la locandina fissata in prima posizione nella vetrina del sito, o nelle storie Instagram di Serate Irpinia, mandaci " + DM + ".</p>" +
      '<p><a class="btn" href="/#pubblica">Pubblica il tuo evento</a></p>'
  }));
  scrivi("/pubblicizza", pagina({
    titolo: "Pubblicizza il tuo evento in Irpinia | Serate Irpinia", url: "/pubblicizza", nav,
    descr: "Locandina fissata in prima posizione sul sito e storie Instagram di Serate Irpinia: fai conoscere il tuo evento in tutta la provincia di Avellino.",
    corpo: "<h1>Pubblicizza il tuo evento</h1>" +
      "<p class=\"lead\">Pubblicare un evento su Serate Irpinia è gratis. Se vuoi che lo vedano più persone, puoi metterlo in evidenza sul sito e nelle storie Instagram di " + IG + ", dove ogni giorno migliaia di persone cercano cosa fare in provincia di Avellino.</p>" +
      '<div class="num"><div><b>8.250</b><span>follower su Instagram</span></div><div><b>40.000</b><span>visualizzazioni al mese su Instagram</span></div><div><b>' + L.length + '</b><span>eventi in calendario adesso</span></div></div>' +
      "<h2>Cosa possiamo fare per te</h2>" +
      '<div class="pk"><div><h3>📌 Locandina fissata</h3><p>La tua locandina in prima posizione nella vetrina, la prima cosa che si vede appena si apre il sito, e in cima alla lista fino al giorno dell’evento. Compare anche per prima nelle pagine <a href="/stasera">Stasera</a> e <a href="/weekend">Weekend</a>.</p></div>' +
      '<div><h3>📱 Storie Instagram</h3><p>La tua locandina nelle storie di @serateirpinia, con il link per arrivare all’evento. Possiamo farla uscire nei giorni prima e il giorno stesso.</p></div>' +
      '<div><h3>🚀 Tutto insieme</h3><p>Locandina fissata sul sito più storie Instagram: il modo più forte per riempire una serata, una sagra o un concerto.</p></div></div>' +
      "<h2>I numeri della tua locandina</h2><p>Per ogni locandina contiamo quante persone l’hanno aperta, quante hanno chiesto le indicazioni per arrivare, quante l’hanno condivisa o salvata nel calendario. Dopo l’evento ti mandiamo il resoconto, così vedi cosa hai ottenuto.</p>" +
      "<h2>Prezzi</h2><p>Dipendono dai giorni e da cosa scegli: scrivici con la data e il tipo di evento e ti facciamo una proposta. Per locali e organizzatori che pubblicano spesso facciamo pacchetti mensili.</p>" +
      '<p><a class="btn" href="https://ig.me/m/serateirpinia" target="_blank" rel="noopener">Scrivici su Instagram</a> <a class="btn alt" href="mailto:serateirpinia@gmail.com">serateirpinia@gmail.com</a></p>'
  }));
  scrivi("/mappa", pagina({
    titolo: "Mappa degli eventi in Irpinia e provincia di Avellino | Serate Irpinia", url: "/mappa", nav,
    descr: "Tutti gli eventi della provincia di Avellino su una mappa: scopri sagre, concerti, serate e mercatini vicino a te.",
    testa: '<link rel="stylesheet" href="/vendor/leaflet/leaflet.css"><script defer src="/vendor/leaflet/leaflet.js"></script><script defer src="/mappa.js?v=7"></script>',
    corpo: "<h1>Mappa degli eventi</h1>" +
      '<p class="lead">Tutti gli eventi in Irpinia sulla mappa, paese per paese. Tocca un cerchio per vedere cosa c’è e farti portare lì. Più è grande il cerchio, più eventi ci sono.</p>' +
      '<div class="mf" role="group" aria-label="Quando"><button type="button" class="on" data-q="tutti">Tutti</button><button type="button" data-q="oggi">Stasera</button><button type="button" data-q="weekend">Weekend</button><button type="button" id="vicino">📍 Vicino a me</button></div>' +
      '<div id="mappa" aria-label="Mappa degli eventi"></div><p class="nota" id="mnota"></p>' +
      "<h2>Eventi per paese</h2><p class=\"tags\">" + paesi.map(z => '<a href="' + urlP(z) + '">' + esc(z) + "</a>").join("") + "</p>"
  }));
  scrivi("/contatti", pagina({
    titolo: "Contatti | Serate Irpinia", url: "/contatti", nav,
    descr: "Come contattare Serate Irpinia: segnalazioni di eventi, correzioni, collaborazioni con locali e organizzatori.",
    corpo: "<h1>Contatti</h1>" +
      "<p class=\"lead\">Il modo più veloce per raggiungerci è Instagram: rispondiamo ai messaggi diretti di " + IG + ". Puoi anche scriverci per email a <a href=\"mailto:serateirpinia@gmail.com\">serateirpinia@gmail.com</a>.</p>" +
      "<h2>Vuoi segnalare un evento</h2><p>Usa il modulo <a href=\"/#pubblica\">Pubblica un evento</a> sul sito, oppure mandaci la locandina con " + DM + ". Trovi tutti i passaggi nella pagina <a href=\"/come-pubblicare\">Come pubblicare un evento</a>.</p>" +
      "<h2>Hai trovato un errore</h2><p>Una data sbagliata, un orario cambiato, un evento annullato? Scrivici su Instagram indicando il nome dell’evento e cosa va corretto: aggiorniamo la pagina il prima possibile.</p>" +
      "<h2>Hai un locale o organizzi eventi</h2><p>Per fissare la tua locandina in prima posizione sul sito o farla uscire nelle storie Instagram, mandaci " + DM + " e ti diamo tutte le informazioni.</p>" +
      "<h2>Privacy</h2><p>Per qualsiasi richiesta sui dati personali leggi l’<a href=\"/privacy\">informativa privacy e cookie</a>.</p>" +
      '<p><a class="btn" href="https://ig.me/m/serateirpinia" target="_blank" rel="noopener">Scrivici su Instagram</a> <a class="btn alt" href="mailto:serateirpinia@gmail.com">serateirpinia@gmail.com</a></p>'
  }));

  fs.writeFileSync(path.join(root, "sitemap.xml"), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.map(([u, f]) => "  <url><loc>" + SITO + u + "</loc>" + (f === "monthly" ? "" : "<lastmod>" + oggiS + "</lastmod>") + "<changefreq>" + f + "</changefreq></url>").join("\n") + "\n</urlset>\n");
  return { eventi: L.length, paesi: paesi.length, categorie: cats.length };
};

/* ---------- modello comune delle pagine (usato anche per le pagine fisse) ---------- */
function pagina({ titolo, descr, url, corpo, ld, img, nav, testa }) {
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
<meta property="og:image" content="${SITO + (img || "/og.jpg")}">
<link rel="icon" href="/icon-192.png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
${ld ? '<script type="application/ld+json">' + JSON.stringify(ld).replace(/</g, "\\u003c") + "</script>\n" : ""}<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-8376123176336019" crossorigin="anonymous"></script>
<link rel="stylesheet" href="/pagine.css?v=8">
${testa || ""}<script defer src="/zoom.js?v=1"></script>
</head>
<body>
<header class="top"><div class="wrap"><a class="logo" href="/"><img src="/icon-192.png" alt="" width="36" height="36"><span>Serate Irpinia</span></a><a class="btn sm" href="/#pubblica" data-pubblica>Pubblica</a></div></header>
<main class="wrap">
${corpo}
</main>
<footer class="wrap">
${nav || ""}
<nav class="nv" aria-label="Informazioni"><a href="/chi-siamo">Chi siamo</a><a href="/come-pubblicare">Come pubblicare un evento</a><a href="/pubblicizza">Pubblicizza il tuo evento</a><a href="/contatti">Contatti</a><a href="/privacy">Privacy e cookie</a></nav>
<p>© Serate Irpinia · Tutti gli eventi, le sagre, i concerti e le serate in provincia di Avellino. Orari e prezzi possono cambiare: conferma sempre con l’organizzatore. Le locandine appartengono ai rispettivi organizzatori e autori: per farne togliere una scrivi a <a href="mailto:serateirpinia@gmail.com">serateirpinia@gmail.com</a>. Meteo: <a href="https://www.met.no/" target="_blank" rel="noopener">MET Norway</a>.</p>
</footer>
<script defer src="/scheda.js?v=11"></script>
<script defer src="/meteo.js?v=3"></script>
<script type='module' src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{"token": "8eddb8d7ff1e4193a5c62293e74c5583"}'></script>
<script src="/traccia.js?v=7" defer></script>
</body>
</html>
`;
}
module.exports.pagina = pagina;
