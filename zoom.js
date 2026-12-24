/* Serate Irpinia: la pagina non si ingrandisce (niente "pizzico" né doppio tocco),
   così il sito non si sposta e si continua a navigare.
   Si ingrandisce solo la locandina aperta a schermo intero (#zoom in home, #si-z nelle altre pagine):
   due dita per ingrandire, un dito per spostarla, doppio tocco per ingrandire/tornare com'era. */
(function () {
  var VIS = "#zoom,#si-z";
  var st = document.createElement("style");
  st.textContent = "html{touch-action:manipulation;-webkit-text-size-adjust:100%;text-size-adjust:100%}" +
    "#zoom,#si-z{overflow:hidden!important;touch-action:none;overscroll-behavior:none}" +
    "#zoom img,#si-z img{touch-action:none;transform-origin:0 0;will-change:transform;-webkit-user-select:none;user-select:none;-webkit-user-drag:none;-webkit-touch-callout:default}" +
    "#zoom .zx,#si-z .xb{z-index:5}";
  document.head.appendChild(st);

  var dentro = function (t) { return t && t.closest ? t.closest(VIS) : null; };
  var mappa = function (t) { return t && t.closest && t.closest(".leaflet-container"); };

  /* 1. blocca lo zoom della pagina */
  ["gesturestart", "gesturechange", "gestureend"].forEach(function (n) {
    document.addEventListener(n, function (e) { e.preventDefault(); }, { passive: false });
  });
  document.addEventListener("touchmove", function (e) {
    if (e.touches.length > 1 && !dentro(e.target) && !mappa(e.target)) e.preventDefault();
  }, { passive: false });
  document.addEventListener("wheel", function (e) { if (e.ctrlKey && !dentro(e.target) && !mappa(e.target)) e.preventDefault(); }, { passive: false });

  /* 2. zoom della sola locandina */
  var S = new WeakMap();
  var stato = function (box) {
    var img = box.querySelector("img"), s = S.get(box);
    if (!s || s.img !== img || s.src !== img.currentSrc) { s = { img: img, src: img.currentSrc, k: 1, x: 0, y: 0 }; S.set(box, s); disegna(box, s); }
    return s;
  };
  var limita = function (box, s) {
    var W = box.clientWidth, H = box.clientHeight;
    if (s.k <= 1.01) { s.k = 1; s.x = 0; s.y = 0; return; }
    s.x = Math.min(0, Math.max(W - W * s.k, s.x));
    s.y = Math.min(0, Math.max(H - H * s.k, s.y));
  };
  var disegna = function (box, s, anima) {
    s.img.style.transition = anima ? "transform .25s ease" : "none";
    s.img.style.transform = s.k === 1 ? "" : "translate(" + s.x + "px," + s.y + "px) scale(" + s.k + ")";
  };
  var punto = function (box, cx, cy) { var r = box.getBoundingClientRect(); return { x: cx - r.left, y: cy - r.top }; };
  var zoomA = function (box, s, nk, p) { // ingrandisce tenendo fermo il punto p
    nk = Math.max(1, Math.min(5, nk));
    s.x = p.x - (p.x - s.x) * (nk / s.k); s.y = p.y - (p.y - s.y) * (nk / s.k); s.k = nk;
    limita(box, s);
  };
  var reset = function (box) { var s = S.get(box); if (s) { s.k = 1; s.x = 0; s.y = 0; disegna(box, s); } };

  var G = null, tap = { t: 0, x: 0, y: 0 };
  document.addEventListener("touchstart", function (e) {
    var box = dentro(e.target); if (!box || (e.target.closest && e.target.closest("button"))) return;
    var s = stato(box), T = e.touches;
    if (T.length >= 2) {
      var a = punto(box, T[0].clientX, T[0].clientY), b = punto(box, T[1].clientX, T[1].clientY);
      G = { box: box, s: s, tipo: 2, d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, k0: s.k, m0: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, x0: s.x, y0: s.y };
    } else {
      G = { box: box, s: s, tipo: 1, p0: { x: T[0].clientX, y: T[0].clientY }, x0: s.x, y0: s.y, mosso: false };
    }
  }, { passive: true });
  document.addEventListener("touchmove", function (e) {
    if (!G || !dentro(e.target)) return;
    e.preventDefault();
    var box = G.box, s = G.s, T = e.touches;
    if (G.tipo === 2 && T.length >= 2) {
      var a = punto(box, T[0].clientX, T[0].clientY), b = punto(box, T[1].clientX, T[1].clientY);
      var nk = Math.max(1, Math.min(5, G.k0 * Math.hypot(a.x - b.x, a.y - b.y) / G.d0)), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      s.k = nk; s.x = m.x - (G.m0.x - G.x0) * (nk / G.k0); s.y = m.y - (G.m0.y - G.y0) * (nk / G.k0);
      limita(box, s); disegna(box, s);
    } else if (G.tipo === 1 && T.length === 1) {
      var dx = T[0].clientX - G.p0.x, dy = T[0].clientY - G.p0.y;
      if (Math.abs(dx) + Math.abs(dy) > 8) G.mosso = true;
      if (s.k > 1) { s.x = G.x0 + dx; s.y = G.y0 + dy; limita(box, s); disegna(box, s); }
    }
  }, { passive: false });
  document.addEventListener("touchend", function (e) {
    if (!G) return;
    var box = G.box, s = G.s, T = e.touches;
    if (T.length === 1) { G = { box: box, s: s, tipo: 1, p0: { x: T[0].clientX, y: T[0].clientY }, x0: s.x, y0: s.y, mosso: true }; return; }
    if (T.length === 0) {
      if (G.tipo === 1 && !G.mosso) { // doppio tocco: ingrandisce lì, oppure torna com'era
        var c = e.changedTouches[0], t = Date.now();
        if (t - tap.t < 320 && Math.abs(c.clientX - tap.x) < 30 && Math.abs(c.clientY - tap.y) < 30) {
          e.preventDefault();
          if (s.k > 1) { s.k = 1; s.x = 0; s.y = 0; } else zoomA(box, s, 2.5, punto(box, c.clientX, c.clientY));
          disegna(box, s, true); tap.t = 0;
        } else tap = { t: t, x: c.clientX, y: c.clientY };
      }
      G = null;
    }
  }, { passive: false });

  /* computer: rotellina o trackpad per ingrandire, trascina per spostare, doppio clic */
  document.addEventListener("wheel", function (e) {
    var box = dentro(e.target); if (!box) return;
    e.preventDefault();
    var s = stato(box); zoomA(box, s, s.k * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.002)), punto(box, e.clientX, e.clientY)); disegna(box, s);
  }, { passive: false });
  var M = null;
  document.addEventListener("mousedown", function (e) {
    var box = dentro(e.target); if (!box || e.button !== 0 || e.target.tagName !== "IMG") return;
    var s = stato(box); if (s.k <= 1) return;
    e.preventDefault(); M = { box: box, s: s, x: e.clientX, y: e.clientY, x0: s.x, y0: s.y };
  });
  document.addEventListener("mousemove", function (e) { if (!M) return; M.s.x = M.x0 + e.clientX - M.x; M.s.y = M.y0 + e.clientY - M.y; limita(M.box, M.s); disegna(M.box, M.s); });
  document.addEventListener("mouseup", function () { M = null; });
  document.addEventListener("dblclick", function (e) {
    var box = dentro(e.target); if (!box || e.target.tagName !== "IMG") return;
    var s = stato(box);
    if (s.k > 1) { s.k = 1; s.x = 0; s.y = 0; } else zoomA(box, s, 2.5, punto(box, e.clientX, e.clientY));
    disegna(box, s, true);
  });
  /* chiusa la locandina, la prossima si apre normale */
  document.addEventListener("close", function (e) { if (e.target.matches && e.target.matches(VIS)) reset(e.target); }, true);
  window.addEventListener("resize", function () { document.querySelectorAll(VIS).forEach(reset); });
})();

/* Gesto o tasto "indietro" con una finestra aperta (locandina, modulo, elenco dei paesi…): si chiude la finestra,
   senza uscire dalla pagina. Su Android lo fa già il browser. */
(function () {
  var P = window.HTMLDialogElement && HTMLDialogElement.prototype;
  if (!P || !P.showModal || !history.pushState || (window.CloseWatcher && /Android/i.test(navigator.userAgent))) return;
  var pila = [], mostra = P.showModal, salta = 0, voluta = "";
  var livello = function () { return (history.state && history.state.finestra) || 0; };
  if (livello()) try { history.replaceState(null, ""); } catch (e) {} // pagina ricaricata mentre una finestra era aperta
  P.showModal = function () {
    var d = this;
    mostra.call(d);
    if (pila.indexOf(d) > -1) return;
    pila.push(d);
    // tornando indietro la pagina sotto resta ferma dov'è (il browser non deve rimetterla lui a posto)
    try { if (!voluta) voluta = history.scrollRestoration || "auto"; history.scrollRestoration = "manual"; history.pushState({ finestra: pila.length }, ""); } catch (e) {}
    d.addEventListener("close", function () {
      var i = pila.indexOf(d);
      if (i < 0) return; // l'ha già chiusa il gesto "indietro"
      pila.splice(i, 1);
      if (livello() > pila.length) { salta++; history.back(); }
    }, { once: true });
  };
  window.addEventListener("popstate", function () {
    if (salta) salta--;
    else for (var n = livello(); pila.length > n;) { var d = pila.pop(); if (d.open) d.close(); }
    if (!pila.length && voluta) { try { history.scrollRestoration = voluta; } catch (e) {} voluta = ""; }
  });
})();
