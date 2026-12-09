/* Mappa degli eventi: eventi del sito (eventi.json) + eventi approvati (/api/eventi), raggruppati per paese. */
(async function () {
  const esc = s => String(s ?? "").replace(/[&<>"]/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]));
  const get = async u => { try { const r = await fetch(u, { cache: "no-cache" }); return r.ok ? await r.json() : []; } catch (_) { return []; } };
  const [E1, E2, C, R] = await Promise.all([get("/eventi.json"), get("/api/eventi"), get("/comuni.json"), get("/api/ritocchi")]);
  const N = (R && R.nascosti) || [];
  const ritocca=(e,M)=>{const m=M&&M[e.im];if(!m)return e;const o=Object.assign({},e,{mod:1});if(m.s&&(m.s!==e.s||(m.e||null)!==(e.e||null)))delete o.r;for(const k in m)if(m[k]===null)delete o[k];else o[k]=m[k];return o;};
  const iso = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const oggi = new Date(); oggi.setHours(0, 0, 0, 0);
  const per = e => e.r ? e.r.map(([a, b]) => [iso(a), iso(b)]) : [[iso(e.s), iso(e.e || e.s)]];
  const tocca = (e, a, b) => per(e).some(([x, y]) => x <= b && y >= a);
  const L = E1.concat(Array.isArray(E2) ? E2 : []).map(e => ritocca(e, R && R.modifiche)).filter(e => e && e.s && e.n && e.im && !N.includes(e.im) && iso(e.e || e.s) >= oggi);
  const dow = oggi.getDay(), piu = n => new Date(oggi.getTime() + n * 864e5);
  const W = [dow === 0 || dow === 6 ? oggi : piu(5 - dow), dow === 0 ? oggi : piu((7 - dow) % 7)];
  const GG = ["dom", "lun", "mar", "mer", "gio", "ven", "sab"], MM = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];
  const d = x => GG[x.getDay()] + " " + x.getDate() + " " + MM[x.getMonth()];
  const quando = e => e.e && e.e !== e.s ? d(iso(e.s)) + " – " + d(iso(e.e)) : d(iso(e.s));
  const m = L_ => L_;
  const map = window.L.map("mappa", { scrollWheelZoom: false }).setView([40.95, 15.05], 9);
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
  function disegna(q) {
    strato.clearLayers();
    const sel = L.filter(e => q === "oggi" ? tocca(e, oggi, oggi) : q === "weekend" ? tocca(e, W[0], W[1]) : true);
    const per = {};
    sel.forEach(e => { if (C[e.z]) (per[e.z] ||= []).push(e); });
    const pt = [];
    Object.entries(per).forEach(([z, es]) => {
      const n = es.length, r = 22 + Math.min(n, 8) * 2;
      const ic = window.L.divIcon({ className: "", html: '<div class="nb" style="width:' + r + "px;height:" + r + 'px">' + n + "</div>", iconSize: [r, r], iconAnchor: [r / 2, r / 2] });
      const html = '<div class="pp"><b>' + esc(z) + " · " + n + (n === 1 ? " evento" : " eventi") + "</b><div class=\"lst\">" +
        es.map(e => '<a class="e" href="/?e=' + encodeURIComponent(e.im) + '"><img src="' + esc(e.src || "/locandine/min/" + e.im + ".webp") + '" alt=""><span>' + esc(e.n) + "<small>" + esc(quando(e)) + "</small></span></a>").join("") + "</div>" +
        '<a class="go" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(z + ", AV, Italia") + '">Portami a ' + esc(z) + "</a></div>";
      window.L.marker(C[z], { icon: ic, title: z }).bindPopup(html, { maxWidth: 280, autoPanPaddingTopLeft: [10, 10], autoPanPaddingBottomRight: [10, 10] }).addTo(strato);
      pt.push(C[z]);
    });
    document.getElementById("mnota").textContent = sel.length ? sel.length + (sel.length === 1 ? " evento" : " eventi") + " in " + pt.length + (pt.length === 1 ? " paese" : " paesi") + "." : "Nessun evento per questo periodo.";
    if (pt.length > 1) map.fitBounds(pt, { padding: [30, 30], maxZoom: 11 }); else if (pt.length) map.setView(pt[0], 11);
  }
  document.querySelectorAll(".mf [data-q]").forEach(b => b.onclick = () => {
    document.querySelectorAll(".mf [data-q]").forEach(x => x.classList.toggle("on", x === b)); disegna(b.dataset.q);
  });
  document.getElementById("vicino").onclick = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(p => {
      const c = [p.coords.latitude, p.coords.longitude];
      window.L.circleMarker(c, { radius: 8, color: "#fff", fillColor: "#3b82f6", fillOpacity: 1, weight: 3 }).addTo(map).bindTooltip("Sei qui");
      map.setView(c, 11);
    }, () => alert("Non riesco a trovare la tua posizione."), { enableHighAccuracy: false, timeout: 8000 });
  };
  disegna("tutti");
})();
