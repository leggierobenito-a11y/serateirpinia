/* Mappa degli eventi: eventi del sito (eventi.json) + eventi approvati (/api/eventi), raggruppati per paese. */
(async function () {
  const mini = e => { const s = e.src; if (!s) return "/locandine/min/" + e.im + ".webp"; const m = s.match(/^\/locandine\/([a-z0-9]+)\.webp$/); if (m) return "/locandine/min/" + m[1] + ".webp"; return e.mini && s.startsWith("/api/locandina/") ? s + "?min=1" : s; };
  const esc = s => String(s ?? "").replace(/[&<>"]/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]));
  const get = async u => { try { const r = await fetch(u, { cache: "no-cache" }); return r.ok ? await r.json() : []; } catch (_) { return []; } };
  const [E1, E2, C, R] = await Promise.all([get("/eventi.json"), get("/api/eventi"), get("/comuni.json"), get("/api/ritocchi")]);
  const N = (R && R.nascosti) || [];
  const ritocca=(e,M)=>{const m=M&&M[e.im];if(!m)return e;const o=Object.assign({},e,{mod:1});if(m.s&&(m.s!==e.s||(m.e||null)!==(e.e||null)))delete o.r;for(const k in m)if(m[k]===null)delete o[k];else o[k]=m[k];return o;};
  const iso = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const oggi = new Date(Date.now() - 216e5); oggi.setHours(0, 0, 0, 0); // fino alle 6 restano le serate di ieri
  const per = e => e.r ? e.r.map(([a, b]) => [iso(a), iso(b)]) : [[iso(e.s), iso(e.e || e.s)]];
  const tocca = (e, a, b) => per(e).some(([x, y]) => x <= b && y >= a);
  const L = E1.concat(Array.isArray(E2) ? E2 : []).map(e => ritocca(e, R && R.modifiche)).filter(e => e && e.s && e.n && e.im && !N.includes(e.im) && iso(e.e || e.s) >= oggi);
  const dow = oggi.getDay(), piu = n => new Date(oggi.getTime() + n * 864e5);
  const W = [dow === 0 || dow === 6 ? oggi : piu(5 - dow), dow === 0 ? oggi : piu((7 - dow) % 7)];
  const GG = ["Dom", "Lun", "Mar", "Mer", "Gio", "Ven", "Sab"], MM = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];
  /* date corte come nel resto del sito: "Gio 24 dic", "23, 24 e 27 dic, dal 30 dic al 6 gen" (con giorni precisi, solo quelli da oggi in poi) */
  const NB = "\u00a0", gm = x => x.getDate() + NB + MM[x.getMonth()], voc = x => [1, 8, 11].includes(x.getDate()), GIO = 864e5;
  const tratto = (x, y) => +x === +y ? gm(x) : (voc(x) ? "dall’" : "dal ") + (x.getMonth() === y.getMonth() ? x.getDate() : gm(x)) + (voc(y) ? " all’" : " al ") + gm(y);
  const quando = e => {
    let P = per(e); const F = P.filter(p => p[1] >= oggi); if (e.r && F.length) P = F.map(p => [p[0] < oggi ? oggi : p[0], p[1]]);
    const dur = p => Math.round((p[1] - p[0]) / GIO), G = [];
    if (P.length === 1 && dur(P[0]) !== 1) return dur(P[0]) ? tratto(P[0][0], P[0][1]).replace(/^d/, "D") : GG[P[0][0].getDay()] + " " + gm(P[0][0]);
    for (const p of P) {
      if (dur(p) > 1) { G.push({ t: tratto(p[0], p[1]) }); continue; }
      for (let k = 0; k <= dur(p); k++) { const x = new Date(p[0].getFullYear(), p[0].getMonth(), p[0].getDate() + k), u = G[G.length - 1]; if (u && u.m === MM[x.getMonth()]) u.d.push(x.getDate()); else G.push({ m: MM[x.getMonth()], d: [x.getDate()] }); }
    }
    return G.map(g => g.t || (g.d.length > 1 ? g.d.slice(0, -1).join(", ") + " e " + g.d[g.d.length - 1] : g.d[0]) + NB + g.m).join(", ").replace(/^d/, "D");
  };
  /* nella scheda del paese: prima quelli più vicini nel tempo, e nello stesso giorno le serate prima delle rassegne lunghe */
  const prima = e => Math.min(...per(e).filter(p => p[1] >= oggi).map(p => Math.max(+p[0], +oggi))), lunga = e => e.e && e.e !== e.s ? 1 : 0;
  const ordina = es => es.sort((x, y) => (y.top ? 1 : 0) - (x.top ? 1 : 0) || prima(x) - prima(y) || lunga(x) - lunga(y));
  const map = window.L.map("mappa", { scrollWheelZoom: false, zoomSnap: .25 }).setView([40.95, 15.05], 9);
  let daTocco = false; // avvicinamento dovuto al tocco su un cerchio (il tocco si registra già da solo)
  // spostare o ingrandire la mappa conta come azione (una sola per gesto)
  map.on("dragend", () => { if (window.siLog) siLog("mappa", "mappa spostata", ""); });
  let mapPronta = false; setTimeout(() => { mapPronta = true; }, 2500);
  map.on("zoomend", e => { if (daTocco) { daTocco = false; return; } if (mapPronta && window.siLog && e && e.target) siLog("mappa", "zoom della mappa", "livello " + Math.round(e.target.getZoom())); });
  window.L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map);
  const strato = window.L.layerGroup().addTo(map);
  /* elenco lungo: scorre dentro il riquadro, alto quanto la mappa permette, senza trascinare la mappa */
  const alt = () => document.getElementById("mappa").style.setProperty("--lh", Math.max(150, map.getSize().y - 190) + "px");
  alt(); map.on("resize", alt);
  map.on("popupopen", ev => {
    const el = ev.popup.getElement(), l = el && el.querySelector(".lst");
    if (!l) return;
    window.L.DomEvent.disableScrollPropagation(el);
    l.scrollTop = 0;
  });
  /* un cerchio per paese; i paesi troppo vicini per distinguerli diventano un cerchio solo con il totale, che si apre avvicinandosi */
  let GR = [];
  const raggio = (n, piu_) => piu_ ? 32 + Math.min(n, 40) * .35 : 24 + Math.min(n, 8) * 2;
  const popup = (z, es) => { const n = es.length;
      return '<div class="pp"><b>' + esc(z) + " · " + n + (n === 1 ? " evento" : " eventi") + "</b><div class=\"lst\">" +
        es.map(e => '<a class="e" href="/?e=' + encodeURIComponent(e.im) + '"><img src="' + esc(mini(e)) + '" alt="" loading="lazy" decoding="async" onerror="this.onerror=null;this.src=\'' + esc(e.src || "/locandine/" + e.im + ".webp") + '\'"><span>' + esc(e.n) + "<small>" + esc(quando(e)) + "</small></span></a>").join("") + "</div>" +
        '<a class="go" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(z + ", AV, Italia") + '">Portami a ' + esc(z) + "</a></div>";
  };
  function gruppi() {
    const zm = map.getZoom(), G = GR.map(x => ({ p: map.project(C[x.z], zm), v: [x], n: x.es.length })).sort((x, y) => y.n - x.n);
    if (zm < 13) for (let k = 0; k < G.length; k++) for (let h = k + 1; h < G.length; h++) {
      if (G[k].p.distanceTo(G[h].p) > (raggio(G[k].n, G[k].v.length > 1) + raggio(G[h].n, G[h].v.length > 1)) / 2 + 3) continue;
      G[k].v.push(...G[h].v); G[k].n += G[h].n; G.splice(h, 1); h = k; // il cerchio è cresciuto: si ricontrollano i vicini
    }
    return G;
  }
  function pallini() {
    strato.clearLayers();
    for (const g of gruppi()) {
      const z = g.v[0].z, piu_ = g.v.length > 1, r = Math.round(raggio(g.n, piu_));
      const R = Math.max(44, r); // area da toccare di almeno 44 px, anche se il pallino è più piccolo
      const ic = window.L.divIcon({ className: "", html: '<div class="nbw" style="width:' + R + "px;height:" + R + 'px"><div class="nb' + (piu_ ? " gr" : "") + '" style="width:' + r + "px;height:" + r + 'px">' + g.n + "</div></div>", iconSize: [R, R], iconAnchor: [R / 2, R / 2] });
      const mk = window.L.marker(C[z], { icon: ic, title: piu_ ? z + (g.v.length === 2 ? " e un altro paese" : " e altri " + (g.v.length - 1) + " paesi") : z, zIndexOffset: g.n * 10 }).addTo(strato);
      if (!piu_) mk.bindPopup(popup(z, g.v[0].es), { maxWidth: 280, autoPanPaddingTopLeft: [10, 10], autoPanPaddingBottomRight: [10, 10] });
      else mk.on("click", () => {
        const b = window.L.latLngBounds(g.v.map(x => C[x.z])), zm = Math.min(13, Math.max(map.getZoom() + 1, map.getBoundsZoom(b, false, [50, 50])));
        daTocco = true; map.setView(b.getCenter(), zm);
      });
    }
  }
  const aperto = () => !!document.querySelector("#mappa .leaflet-popup");
  map.on("zoomend", () => { if (!aperto()) pallini(); });
  map.on("popupclose", () => setTimeout(() => { if (!aperto()) pallini(); }, 260));
  function disegna(q) {
    map.closePopup();
    const sel = L.filter(e => q === "oggi" ? tocca(e, oggi, oggi) : q === "weekend" ? tocca(e, W[0], W[1]) : true);
    const PZ = {};
    sel.forEach(e => { if (C[e.z]) (PZ[e.z] ||= []).push(e); });
    GR = Object.entries(PZ).map(([z, es]) => ({ z, es: ordina(es) }));
    const pt = GR.map(x => C[x.z]);
    document.getElementById("mnota").textContent = sel.length ? sel.length + (sel.length === 1 ? " evento" : " eventi") + " in " + pt.length + (pt.length === 1 ? " paese" : " paesi") + "." : "Nessun evento per questo periodo.";
    if (pt.length > 1) map.fitBounds(pt, { padding: map.getSize().x < 520 ? [20, 20] : [30, 30], maxZoom: 11 }); else if (pt.length) map.setView(pt[0], 11);
    pallini();
  }
  /* elenco dei paesi sotto la mappa: tutti quelli che hanno almeno un evento, anche approvato dal pannello */
  const PT = document.getElementById("mpaesi"), slug = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’']/g, "-").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (PT && L.length) PT.innerHTML = [...new Set(L.map(e => e.z))].sort((x, y) => x.localeCompare(y, "it")).map(z => '<a href="/paesi/' + slug(z) + '">' + esc(z) + "</a>").join("");
  document.querySelectorAll(".mf [data-q]").forEach(b => b.onclick = () => {
    document.querySelectorAll(".mf [data-q]").forEach(x => x.classList.toggle("on", x === b)); disegna(b.dataset.q);
  });
  /* posizione: la chiede appena si apre la mappa (il telefono mostra la richiesta di autorizzazione) */
  let qui = null;
  const posizione = manuale => {
    if (!navigator.geolocation) { if (manuale) alert("Il tuo browser non permette di trovare la posizione."); return; }
    navigator.geolocation.getCurrentPosition(p => {
      const c = [p.coords.latitude, p.coords.longitude];
      if (qui) qui.setLatLng(c); else qui = window.L.circleMarker(c, { radius: 8, color: "#fff", fillColor: "#3b82f6", fillOpacity: 1, weight: 3 }).addTo(map).bindTooltip("Sei qui");
      map.setView(c, 10);
    }, err => { if (manuale) alert(err && err.code === 1 ? "Non hai dato il permesso per la posizione. Puoi attivarlo dalle impostazioni del browser." : "Non riesco a trovare la tua posizione."); }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 });
  };
  document.getElementById("vicino").onclick = () => posizione(true);
  /* schermo intero: pulsante in alto a destra sulla mappa */
  const box = document.getElementById("mappa");
  const FS = window.L.Control.extend({ options: { position: "topright" }, onAdd() {
    const b = window.L.DomUtil.create("button", "mfsb");
    b.type = "button"; b.title = "Mappa a schermo intero"; b.setAttribute("aria-label", "Mappa a schermo intero");
    b.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
    window.L.DomEvent.disableClickPropagation(b);
    b.onclick = () => grande(!box.classList.contains("mfs"));
    this.b = b; return b; } });
  const ctl = new FS(); ctl.addTo(map);
  const vero = () => document.fullscreenElement || document.webkitFullscreenElement;
  function grande(on) {
    /* a schermo intero la mappa va direttamente nella pagina, sopra a tutto (niente intestazione sopra) */
    if (on && !grande.posto) { grande.posto = document.createComment("mappa"); box.before(grande.posto); document.body.appendChild(box); }
    else if (!on && grande.posto) { grande.posto.replaceWith(box); grande.posto = null; }
    box.classList.toggle("mfs", on); document.documentElement.classList.toggle("mfs-on", on);
    ctl.b.innerHTML = ctl.b.innerHTML.replace(/<path d="[^"]*"/, '<path d="' + (on ? "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" : "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5") + '"');
    ctl.b.title = on ? "Esci dallo schermo intero" : "Mappa a schermo intero";
    try {
      if (on && !vero() && (box.requestFullscreen || box.webkitRequestFullscreen) && !/iPhone|iPod/.test(navigator.userAgent)) Promise.resolve((box.requestFullscreen || box.webkitRequestFullscreen).call(box)).catch(() => {});
      if (!on && vero()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    } catch (_) {}
    setTimeout(() => { map.invalidateSize(); alt(); }, 80);
  }
  const fuori = () => { if (!vero() && box.classList.contains("mfs") && grande.reale) grande(false); grande.reale = !!vero(); };
  document.addEventListener("fullscreenchange", fuori); document.addEventListener("webkitfullscreenchange", fuori);
  document.addEventListener("keydown", e => { if (e.key === "Escape" && box.classList.contains("mfs") && !document.querySelector("dialog[open]")) grande(false); });
  disegna("tutti");
  posizione(false);
})();
