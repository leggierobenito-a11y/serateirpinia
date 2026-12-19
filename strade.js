// Irpinia Live: tutte le webcam in diretta dell'Irpinia, viste a schermo intero dentro la pagina
{
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const ZONE = [
    ["tutte", "Tutte"],
    ["mb", "Montella e Bagnoli"],
    ["lt", "Laceno e Terminio"],
    ["pm", "Partenio e Montevergine"],
    ["av", "Avellino e dintorni"],
    ["au", "Ariano e Ufita"],
    ["ai", "Alta Irpinia"],
    ["a16", "Autostrada A16"],
  ];
  // [tipo, id o percorso, titolo, paese, zona]  tipo: s = SkylineWebcams, w = Windy, c = Campanialive
  const C = [
    ["s", "1404|montella", "Piazza Bartoli", "Montella", "mb"],
    ["c", "montella/montella.jpg|montella", "Panorama", "Montella", "mb"],
    ["s", "3833|bagnoli-irpino", "Piazza Leonardo di Capua", "Bagnoli Irpino", "mb"],
    ["s", "3837|bagnoli-irpino-centro-storico", "Centro storico", "Bagnoli Irpino", "mb"],
    ["s", "3838|bagnoli-irpino-panorama", "Panorama dal Castello", "Bagnoli Irpino", "mb"],
    ["c", "bagnoliirpino/bagnoliirpino.jpg|bagnoliirpino", "Paese", "Bagnoli Irpino", "mb"],
    ["w", "1651044265", "Vista sul Laceno", "Bagnoli Irpino", "mb"],
    ["s", "4005|lago-laceno", "Lago Laceno", "Laceno", "lt"],
    ["s", "3843|altopiano-del-laceno", "Altopiano del Laceno", "Laceno", "lt"],
    ["s", "4008|raiamagra", "Monte Raiamagra", "Laceno", "lt"],
    ["c", "laceno/lagodellaceno.jpg|lagodellaceno", "Lago del Laceno, 1050 m", "Laceno", "lt"],
    ["c", "laceno/lacenoraiamagra.jpg|laceno", "Monte Raiamagra, 1100 m", "Laceno", "lt"],
    ["c", "laceno/Pianorodellaceno.jpg|pianorodellaceno", "Pianoro del Laceno", "Laceno", "lt"],
    ["c", "laceno/lacenolandia.jpg|lacenolandia", "Pianoro", "Laceno", "lt"],
    ["c", "laceno/lacenoaltopiano.jpg|lacenoaltopiano", "Piano del Laceno, 1070 m", "Laceno", "lt"],
    ["c", "terminio/terminio.jpg|avellinoterminio", "Monte Terminio, 1806 m", "Terminio", "lt"],
    ["c", "terminioverteglia/terminioverteglia.jpg|terminioverteglia", "Piano di Verteglia, 1200 m", "Terminio", "lt"],
    ["w", "1550494390", "Vista sul Monte Terminio", "Mercogliano", "lt"],
    ["c", "montevergine/montevergine.jpg|montevergine", "Santuario", "Montevergine", "pm"],
    ["c", "montevergine/monteverginepiazzale.jpg|montevergine2", "Piazzale", "Montevergine", "pm"],
    ["c", "montevergine/monteverginedeck.jpg|montevergine3", "Belvedere", "Montevergine", "pm"],
    ["c", "mercogliano/trocchio/cimatrocchio.jpg|monteverginecimatrocchio", "Cima Trocchio", "Montevergine", "pm"],
    ["c", "montevergine/campomaggiore.jpg|campomaggiore", "Campo Maggiore", "Partenio", "pm"],
    ["c", "montevergine/campomaggiore_est.jpg|campomaggioreest", "Campo Maggiore est", "Partenio", "pm"],
    ["c", "montetavola/tavolasantuario.jpg|santuariomontetavola", "Santuario di Monte Tavola, 1500 m", "Partenio", "pm"],
    ["c", "montetavola/monteparteniobosco.jpg|montetavolabosco", "Faggeta, 1500 m", "Partenio", "pm"],
    ["c", "montetavola/monteparteniopostazione.jpg|montetavolahd", "Faggeta (postazione)", "Partenio", "pm"],
    ["c", "montetavola/montevallatrone.jpg|tavolavallatrone", "Monte Vallatrone, 1524 m", "Partenio", "pm"],
    ["c", "montetavola/montetavolanivometro.jpg|montetavolanivometro", "Neve a Monte Tavola", "Partenio", "pm"],
    ["c", "montetavola/monteparteniopanoramica.jpg|monteparteniopanoramica", "Panorama", "Partenio", "pm"],
    ["c", "cervinara/cervinara.jpg|cervinara", "Parco del Partenio", "Cervinara", "pm"],
    ["c", "summonte/summonte.jpg|summonte", "Paese", "Summonte", "pm"],
    ["c", "ospedaletto/ospedaletto.jpg|ospedaletto", "Paese", "Ospedaletto d’Alpinolo", "pm"],
    ["c", "ospedaletto/ospedaletto2.jpg|ospedaletto2", "Panorama", "Ospedaletto d’Alpinolo", "pm"],
    ["c", "capriglia/caprigliapartenio.jpg|capriglia", "Vista sul Partenio", "Capriglia Irpina", "pm"],
    ["w", "1793912127", "Vista su Montevergine", "Monteforte Irpino", "pm"],
    ["w", "1550492988", "Monte Partenio", "Avellino", "pm"],
    ["c", "avellino/avellinocentronw.jpg|avellinocentronordovest", "Centro città", "Avellino", "av"],
    ["c", "monteforte/avellino-panorama.jpg|avellinopanorama", "Panorama dal Monte Esca", "Avellino", "av"],
    ["c", "mercogliano/paese/mercogliano.jpg|mercoglianocentroantico", "Centro antico", "Mercogliano", "av"],
    ["c", "mercogliano/panorama/mercoglianopanorama.jpg|mercoglianopanorama", "Panorama", "Mercogliano", "av"],
    ["c", "monteforte/monteforteirpino.jpg|monteforteirpino", "Paese", "Monteforte Irpino", "av"],
    ["c", "monteforte/pizzoneovest.jpg|montepizzone", "Monte Pizzone", "Monteforte Irpino", "av"],
    ["c", "forino/forino.jpg|forino", "Paese, 440 m", "Forino", "av"],
    ["s", "6107|atripalda", "Fiume Sabato", "Atripalda", "av"],
    ["c", "atripalda/atripalda.jpg|atripalda", "Paese", "Atripalda", "av"],
    ["w", "1287334600", "Atripalda Live", "Atripalda", "av"],
    ["c", "candida/candida.jpg|candida", "Monte Tuoro", "Candida", "av"],
    ["c", "paternopoli/paternopoli.jpg|paternopoli", "Paese", "Paternopoli", "av"],
    ["c", "mirabellaeclano/mirabellaeclano.jpg|mirabellaeclano", "Paese", "Mirabella Eclano", "au"],
    ["c", "arianoirpino/arianoirpino.jpg|arianoirpino", "Panorama", "Ariano Irpino", "au"],
    ["c", "arianoirpino/cardito/arianoirpinocardito.jpg|Arianoirpinocardito", "Cardito", "Ariano Irpino", "au"],
    ["w", "1378470737", "Centro", "Ariano Irpino", "au"],
    ["w", "1734978270", "Paese", "Savignano Irpino", "au"],
    ["w", "1757581971", "Vista nord-est", "Savignano Irpino", "au"],
    ["c", "montaguto/montaguto.jpg|montaguto", "Paese", "Montaguto", "au"],
    ["c", "montaguto/montaguto2.jpg|montaguto2", "Panorama", "Montaguto", "au"],
    ["c", "calitri/calitri.jpg|calitri", "Paese", "Calitri", "ai"],
    ["w", "1392979462", "Panorama", "Calitri", "ai"],
    ["w", "1668204306", "Manocalzati, km 50,9 verso Napoli", "A16", "a16"],
    ["w", "1793909951", "Avellino Pianodardine, km 48,1 verso Bari", "A16", "a16"],
    ["w", "1668209930", "Avellino Ponticelli, km 42,5 verso Napoli", "A16", "a16"],
    ["w", "1669980146", "Vallata Calaggio, km 106,5 verso Napoli", "A16", "a16"],
    ["w", "1668165477", "Lacedonia, km 111 verso Bari", "A16", "a16"],
  ];
  const t = () => Math.floor(Date.now() / 30e3);
  const src = (c, big) => {
    const [id] = c[1].split("|");
    if (c[0] === "s") return `https://embed.skylinewebcams.com/img/${id}.jpg?t=${t()}`;
    if (c[0] === "w") return `https://imgproxy.windy.com/_/${big ? "full" : "normal"}/plain/current/${id}/original.jpg?t=${t()}`;
    return `https://www.campanialive.it/webcam/${id}?t=${t()}`;
  };
  const riserva = (c) => (c[0] === "s" ? `https://cdn.skylinewebcams.com/social${c[1].split("|")[0]}.jpg` : "");
  const pagina = (c) => {
    const [id, x] = c[1].split("|");
    if (c[0] === "s") return `https://www.skylinewebcams.com/it/webcam/italia/campania/avellino/${x}.html`;
    if (c[0] === "w") return `https://www.windy.com/webcams/${id}`;
    return `https://www.campanialive.it/webcam.asp?localita=${x}`;
  };
  const fonte = { s: "SkylineWebcams", w: "Windy", c: "Campanialive" };
  let zona = "tutte", lista = C, cur = -1;

  $("zn").innerHTML = ZONE.map(([k, n]) => {
    const q = k === "tutte" ? C.length : C.filter((c) => c[4] === k).length;
    return `<button type="button" data-z="${k}" aria-pressed="${k === zona}">${esc(n)} <small>${q}</small></button>`;
  }).join("");
  const err = (im, c) => { const r = riserva(c); if (r && im.src !== r) im.src = r; else im.closest(".im").classList.add("ko"); };
  function disegna() {
    lista = zona === "tutte" ? C : C.filter((c) => c[4] === zona);
    $("cm").innerHTML = lista.map((c, i) => `<button type="button" class="cam" data-i="${i}"><div class="im"><img loading="lazy" alt="Webcam ${esc(c[3])}: ${esc(c[2])}" src="${src(c)}"><span class="live">LIVE</span><span class="ko">Immagine non disponibile ora</span></div><div class="tx"><b>${esc(c[3])}</b><small>${esc(c[2])}</small></div></button>`).join("");
    $("cm").querySelectorAll("img").forEach((im, i) => { im.onerror = () => err(im, lista[i]); });
    document.querySelectorAll("#zn button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.z === zona));
  }
  $("zn").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; zona = b.dataset.z; disegna(); });
  $("cm").addEventListener("click", (e) => { const b = e.target.closest(".cam"); if (b) apri(+b.dataset.i); });

  // visore a schermo intero
  const V = $("vw"), VI = $("vwi");
  const video = (c) => (c[0] === "s" ? pagina(c) : c[0] === "w" ? `https://webcams.windy.com/webcams/public/embed/player/${c[1]}/day` : "");
  function ferma() { const f = $("vwf"); f.removeAttribute("src"); f.hidden = true; VI.hidden = false; V.classList.remove("vid"); }
  function mostra() {
    const c = lista[cur];
    ferma();
    V.classList.remove("ko");
    $("vwv").hidden = !video(c);
    $("vwv").textContent = c[0] === "w" ? "▶ Video di oggi" : "▶ Video in diretta";
    VI.onerror = () => { const r = riserva(c); if (r && VI.src !== r) VI.src = r; else V.classList.add("ko"); };
    VI.src = src(c, true);
    VI.alt = `Webcam ${c[3]}: ${c[2]}`;
    $("vwt").textContent = c[3];
    $("vws").textContent = `${c[2]} · ${cur + 1} di ${lista.length}`;
    $("vwo").href = pagina(c);
    $("vwo").textContent = `Apri su ${fonte[c[0]]}`;
  }
  function apri(i) {
    cur = i; mostra();
    V.hidden = false; document.body.style.overflow = "hidden";
    if (!history.state || !history.state.cam) history.pushState({ cam: 1 }, "");
  }
  function chiudi(daStoria) {
    if (V.hidden) return;
    V.hidden = true; document.body.style.overflow = ""; VI.removeAttribute("src"); ferma();
    if (!daStoria && history.state && history.state.cam) history.back();
  }
  const vai = (d) => { cur = (cur + d + lista.length) % lista.length; mostra(); };
  $("vwx").onclick = () => chiudi();
  $("vwv").onclick = () => {
    const f = $("vwf");
    if (!f.hidden) { ferma(); return; }
    f.src = video(lista[cur]); f.hidden = false; VI.hidden = true; V.classList.add("vid"); V.classList.remove("ko");
    $("vwv").textContent = "🖼 Torna alla foto";
  };
  $("vwp").onclick = () => vai(-1);
  $("vwn").onclick = () => vai(1);
  V.addEventListener("click", (e) => { if (e.target === V) chiudi(); });
  window.addEventListener("popstate", () => chiudi(true));
  document.addEventListener("keydown", (e) => {
    if (V.hidden) return;
    if (e.key === "Escape") chiudi(); else if (e.key === "ArrowLeft") vai(-1); else if (e.key === "ArrowRight") vai(1);
  });
  let x0 = null;
  V.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  V.addEventListener("touchend", (e) => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 50) vai(dx < 0 ? 1 : -1);
  });

  disegna();
  // aggiorna le immagini ogni 30 secondi (solo se la pagina è visibile)
  setInterval(() => {
    if (document.hidden) return;
    if (!V.hidden) { if (!V.classList.contains("vid")) VI.src = src(lista[cur], true); return; }
    $("cm").querySelectorAll("img").forEach((im, i) => { if (!im.closest(".ko")) im.src = src(lista[i]); });
  }, 30e3);
}
