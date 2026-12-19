// Gradi e tempo di adesso accanto al paese (dati MET Norway, aggiornati ogni 30 minuti dal nostro server).
// Basta mettere <i class="mt" data-mz="NomePaese"></i> nella pagina: questo file lo riempie da solo.
(function () {
  var M = null, fermo = false;
  var st = document.createElement("style");
  st.textContent = ".mt{font-style:normal;white-space:nowrap}.mt:not(:empty)::before{content:' · '}";
  document.head.appendChild(st);
  function txt(z) { var v = M && M[z]; return v ? (v[1] ? v[1] + " " : "") + v[0] + "°" : ""; }
  function riempi() {
    fermo = false;
    var L = document.querySelectorAll("[data-mz]");
    for (var i = 0; i < L.length; i++) {
      var t = txt(L[i].getAttribute("data-mz"));
      if (L[i].textContent !== t) { L[i].textContent = t; L[i].title = t ? "Meteo adesso a " + L[i].getAttribute("data-mz") : ""; }
    }
  }
  function carica() {
    fetch("/api/meteo").then(function (r) { return r.json(); }).then(function (d) { M = d.m || {}; riempi(); }).catch(function () {});
  }
  carica();
  setInterval(function () { if (!document.hidden) carica(); }, 10 * 60e3);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) carica(); });
  new MutationObserver(function () { if (M && !fermo) { fermo = true; requestAnimationFrame(riempi); } })
    .observe(document.documentElement, { childList: true, subtree: true });
})();
