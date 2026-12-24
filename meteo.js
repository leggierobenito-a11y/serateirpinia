// Gradi e tempo di adesso accanto al paese (dati MET Norway, aggiornati ogni 30 minuti dal nostro server).
// Basta mettere <i class="mt" data-mz="NomePaese"></i> nella pagina: questo file lo riempie da solo.
(function () {
  var M = null, fermo = false;
  var st = document.createElement("style");
  st.textContent = ".mt{font-style:normal;white-space:nowrap}.mt:not(:empty)::before{content:' · '}"
    + ".mtv:not(:empty)::before{content:''}.mtv:not(:empty){margin-left:.45em}.mt svg{width:1.05em;height:1.05em;vertical-align:-.16em;margin-right:.18em;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}";
  document.head.appendChild(st);
  // icone disegnate a tratto, dello stesso colore del testo (per la vetrina)
  var NUV = '<path d="M7 18h10a4 4 0 0 0 .4-8A5.5 5.5 0 0 0 7 9.5 4.3 4.3 0 0 0 7 18z"/>';
  var NUVA = '<path d="M7 15h10a4 4 0 0 0 .4-8A5.5 5.5 0 0 0 7 6.5 4.3 4.3 0 0 0 7 15z"/>';
  var ICO = {
    "☀️": '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
    "🌙": '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    "🌤️": '<path d="M8 3.5v1.5M3.5 8H5M4.8 4.8l1 1M11.2 4.8l-1 1"/><path d="M5.6 10.6A3 3 0 1 1 10.8 7"/><path d="M9 20h8.5a3.5 3.5 0 0 0 .3-7 4.8 4.8 0 0 0-9.1 1.3A2.9 2.9 0 0 0 9 20z"/>',
    "⛅": '<path d="M8 3.5v1.5M3.5 8H5M4.8 4.8l1 1M11.2 4.8l-1 1"/><path d="M5.6 10.6A3 3 0 1 1 10.8 7"/><path d="M9 20h8.5a3.5 3.5 0 0 0 .3-7 4.8 4.8 0 0 0-9.1 1.3A2.9 2.9 0 0 0 9 20z"/>',
    "☁️": NUV,
    "🌧️": NUVA + '<path d="M8 18l-1 3M12 18l-1 3M16 18l-1 3"/>',
    "⛈️": NUVA + '<path d="M12.5 16l-2 3.2h3l-2 3.3"/>',
    "🌨️": NUVA + '<path d="M8 18l-.8 2.5M16 18l-.8 2.5"/><circle cx="12" cy="19.5" r=".6"/>',
    "❄️": '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5 12 6.5l2.5-2M9.5 19.5 12 17.5l2.5 2"/>',
    "🌫️": '<path d="M4 9h16M6 13h12M4 17h16"/>'
  };
  function html(z) {
    var v = M && M[z]; if (!v) return "";
    var i = ICO[v[1]];
    return (i ? '<svg viewBox="0 0 24 24" aria-hidden="true">' + i + "</svg>" : "") + v[0] + "°";
  }
  function riempi() {
    fermo = false;
    var L = document.querySelectorAll("[data-mz]");
    for (var i = 0; i < L.length; i++) {
      var z = L[i].getAttribute("data-mz");
      var h = html(z);
      if (L[i].getAttribute("data-v") !== h) { L[i].setAttribute("data-v", h); L[i].innerHTML = h; L[i].title = h ? "Meteo adesso a " + z : ""; }
    }
  }
  function carica() {
    fetch("/api/meteo").then(function (r) { return r.json(); }).then(function (d) { M = d.m || {}; riempi(); dispatchEvent(new Event("si-meteo")); }).catch(function () {});
  }
  carica();
  setInterval(function () { if (!document.hidden) carica(); }, 10 * 60e3);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) carica(); });
  // si aggiorna solo quando compare davvero un nuovo paese (non a ogni piccolo cambiamento della pagina)
  function serve(L) {
    for (var i = 0; i < L.length; i++) for (var k = 0, N = L[i].addedNodes; k < N.length; k++)
      if (N[k].nodeType === 1 && (N[k].hasAttribute("data-mz") || N[k].querySelector("[data-mz]"))) return true;
    return false;
  }
  new MutationObserver(function (L) { if (M && !fermo && serve(L)) { fermo = true; requestAnimationFrame(riempi); } })
    .observe(document.documentElement, { childList: true, subtree: true });
})();
