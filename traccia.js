/* Serate Irpinia: diario anonimo delle azioni sul sito, mostrato in diretta nel pannello admin.
   Nessun dato personale: un codice a caso per il visitatore, la pagina e cosa viene premuto. */
(function () {
  // tocco su una notifica con il sito già aperto, su qualsiasi pagina: il service worker (sw.js) dice dove andare
  if ("serviceWorker" in navigator && !window.siVai && !/^\/admin/.test(location.pathname)) {
    window.siVai = 1;
    navigator.serviceWorker.addEventListener("message", function (m) { var d = m.data || {}; if (d.tipo === "vai" && typeof d.u === "string" && d.u.indexOf(location.origin + "/") === 0) location.assign(d.u); });
  }
  if (window.siLog || /^\/admin/.test(location.pathname) || navigator.webdriver && !/[?&]prova/.test(location.search)) return;
  var rnd = function () { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36); };
  var V, S, F;
  try { V = localStorage.getItem("si_v") || (localStorage.setItem("si_v", V = rnd()), V); } catch (e) { V = rnd(); }
  try { S = sessionStorage.getItem("si_s") || (sessionStorage.setItem("si_s", S = rnd()), S); } catch (e) { S = rnd(); }
  // da dove arriva la persona (una volta per visita)
  try {
    F = sessionStorage.getItem("si_f");
    if (F == null) {
      var r = document.referrer, q = location.search, h = "";
      try { h = r ? new URL(r).hostname : ""; } catch (e) {}
      F = /instagram/i.test(h + q) || /igsh/i.test(q) ? "Instagram" : /facebook|fb\.|fbclid/i.test(h + q) ? "Facebook" : /tiktok/i.test(h + q) ? "TikTok" :
        /google/i.test(h) ? "Google" : /bing|yahoo|duckduckgo|ecosia/i.test(h) ? "Altri motori" : /whatsapp|wa\.me/i.test(h + q) ? "WhatsApp" :
        /t\.co|twitter|x\.com/i.test(h) ? "X" : h && h.indexOf(location.hostname) < 0 ? h.replace(/^www\./, "") :
        (matchMedia("(display-mode: standalone)").matches || navigator.standalone) ? "App" : "Diretto";
      sessionStorage.setItem("si_f", F);
    }
  } catch (e) { F = ""; }
  // dettagli tecnici (niente dati personali): browser, sistema, schermo, lingua, numero della visita
  var ua = navigator.userAgent, I = {};
  try {
    I.b = /Instagram/.test(ua) ? "Instagram (app)" : /FBAN|FBAV|FB_IAB/.test(ua) ? "Facebook (app)" : /musical_ly|TikTok|BytedanceWebview/i.test(ua) ? "TikTok (app)" :
      /WhatsApp/i.test(ua) ? "WhatsApp" : /EdgiOS|Edg\//.test(ua) ? "Edge" : /SamsungBrowser/.test(ua) ? "Samsung Internet" : /OPR\/|OPiOS/.test(ua) ? "Opera" :
      /CriOS|Chrome\//.test(ua) ? "Chrome" : /FxiOS|Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Altro";
    var m = ua.match(/OS (\d+)[_.](\d+)/); if (/iPhone|iPad|iPod/.test(ua) && m) I.os = "iOS " + m[1] + "." + m[2];
    else if ((m = ua.match(/Android (\d+(\.\d+)?)/))) I.os = "Android " + m[1];
    else if (/Windows NT 10/.test(ua)) I.os = "Windows 10/11"; else if ((m = ua.match(/Mac OS X (\d+)[_.](\d+)/))) I.os = "macOS " + m[1] + "." + m[2];
    if ((m = ua.match(/Android [^;)]*; (?:[a-z]{2}-[a-z]{2}; )?([^;)]+?)(?: Build|\))/i))) I.mod = m[1].trim();
    if (matchMedia("(display-mode: standalone)").matches || navigator.standalone) I.app = 1;
    I.sc = screen.width + "×" + screen.height + (devicePixelRatio > 1 ? " @" + Math.round(devicePixelRatio * 10) / 10 + "x" : "");
    I.l = navigator.language || "";
    var cn = navigator.connection; if (cn && cn.effectiveType) I.con = cn.effectiveType + (cn.saveData ? " (risparmio dati)" : "");
    I.tema = matchMedia("(prefers-color-scheme: dark)").matches ? "scuro" : "chiaro";
    var nv = +(localStorage.getItem("si_n") || 0);
    if (!sessionStorage.getItem("si_nv")) { nv++; localStorage.setItem("si_n", nv); sessionStorage.setItem("si_nv", "1"); }
    I.n = nv; I.d0 = localStorage.getItem("si_d0") || (localStorage.setItem("si_d0", new Date().toISOString().slice(0, 10)), new Date().toISOString().slice(0, 10));
    try { I.r = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, "") : ""; } catch (e) {}
    var sp = new URLSearchParams(location.search); if (sp.get("utm_campaign") || sp.get("utm_source")) I.c = [sp.get("utm_source"), sp.get("utm_campaign")].filter(Boolean).join(" / ");
  } catch (e) {}
  var Q = [], pag = location.pathname + (location.search && !/fbclid|igsh/.test(location.search) ? location.search : "");
  var titolo = (document.querySelector("h1") || {}).textContent || document.title || pag;
  titolo = titolo.replace(/\s+/g, " ").trim().slice(0, 90);
  function invia() {
    if (!Q.length) return;
    var b = JSON.stringify({ v: V, s: S, f: F, i: I, a: Q.splice(0, 60) });
    try { if (navigator.sendBeacon && navigator.sendBeacon("/api/log", new Blob([b], { type: "text/plain" }))) return; } catch (e) {}
    try { fetch("/api/log", { method: "POST", body: b, keepalive: true }).catch(function () {}); } catch (e) {}
  }
  var da = function (d) { return (/^elenco/.test(d) ? "dall’" : /^(carosello|menu|fondo)/.test(d) ? "dal " : /^(mappa|scheda|sezione|finestra)/.test(d) ? "dalla " : "da ") + d; };
  var ultimoEsplicito = 0, CTX = { t: 0, dove: "" }, LOC = null;
  var tmr = 0;
  function log(tipo, cosa, dett, esplicito, im) {
    if (esplicito) {
      ultimoEsplicito = Date.now();
      if (tipo === "locandina") { dett = Date.now() - CTX.t < 1500 && CTX.dove ? da(CTX.dove) : /[?&]e=/.test(location.search) && !LOC ? "da un link condiviso" : (dett || ""); LOC = { n: cosa, t: Date.now() }; }
      else if (!dett && Date.now() - CTX.t < 1500 && CTX.dove) dett = CTX.dove;
    }
    Q.push({ t: Date.now(), tipo: tipo, cosa: String(cosa || "").slice(0, 120), pag: pag, dett: String(dett || "").slice(0, 160), im: im || undefined });
    // in diretta: si manda quasi subito (raggruppando i clic di uno stesso istante)
    clearTimeout(tmr); tmr = setTimeout(invia, Q.length > 30 ? 0 : 300);
  }
  window.siLog = function (tipo, cosa, dett, im) { log(tipo, cosa, dett, true, im); };
  // quanto tempo resta aperta una locandina (o un altro riquadro)
  document.addEventListener("close", function (e) {
    var d = e.target; if (!d || d.tagName !== "DIALOG") return;
    if (LOC && (d.id === "dlg" || /\bsi\b/.test(d.className))) { log("chiudi", LOC.n, "guardata per " + Math.max(1, Math.round((Date.now() - LOC.t) / 1000)) + " s"); LOC = null; }
    else if (d.id === "zoom") log("chiudi", "locandina a schermo intero", "");
  }, true);
  addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") { var sec = Math.round((Date.now() - T0) / 1000); log("esci", titolo, (sec >= 60 ? Math.floor(sec / 60) + " min " + (sec % 60) + " s" : sec + " s") + " sulla pagina"); invia(); } });
  addEventListener("pagehide", invia);
  var T0 = Date.now();
  var prima = true; try { prima = !sessionStorage.getItem("si_p"); sessionStorage.setItem("si_p", "1"); } catch (e) {}
  log("pagina", titolo, prima && F && F !== "Diretto" ? "arrivato da " + F : "");

  var ultTocco = 0;
  var testo = function (el) {
    var t = el.getAttribute("aria-label") || el.getAttribute("title") || "";
    if (!t) { var i = el.querySelector && el.querySelector("img[alt]"); t = (el.innerText || el.textContent || "").replace(/\s+/g, " ").trim(); if (!t && i) t = i.alt; }
    if (!t && el.tagName === "IMG") t = el.alt || "immagine";
    return t.slice(0, 90);
  };
  document.addEventListener("click", function (e) {
    var el = e.target.closest && e.target.closest("a,button,[role=button],label,summary,select,input,.chip,.card,[data-im],.leaflet-marker-icon,img");
    if (!el) { // tocco su qualcosa che non è un pulsante: si registra lo stesso (al massimo uno ogni mezzo secondo)
      var tg = e.target; if (!tg || !tg.closest || Date.now() - ultTocco < 500) return; ultTocco = Date.now();
      if (tg.tagName === "DIALOG") return; // tocco fuori dalla finestra: la chiusura si registra già
      var blk = tg.closest("h1,h2,h3,h4,p,li,figure,span,div") || tg, tt = (blk.innerText || blk.textContent || "").replace(/\s+/g, " ").trim().slice(0, 70);
      var zona = tg.closest("dialog") ? (tg.closest("dialog").getAttribute("aria-label") || "finestra") : (function () { var sx = tg.closest("section[id],div[id],header,footer"); return sx ? (sx.tagName === "FOOTER" ? "fondo pagina" : sx.tagName === "HEADER" ? "in alto" : "sezione " + sx.id) : ""; })();
      log("clic", tt ? "testo «" + tt + "»" : "spazio vuoto", zona);
      return;
    }
    var t0 = Date.now(), dove = "";
    var lst = el.closest(".card[data-i],[data-im]");
    if (el.closest("#cf")) dove = "carosello in alto";
    else if (el.closest(".leaflet-container")) dove = "mappa";
    else if (el.closest("dialog")) { var dg = el.closest("dialog"); dove = dg.id === "dlg" || /\bsi\b/.test(dg.className) ? "scheda della locandina" : (dg.getAttribute("aria-label") || "finestra"); }
    else if (lst && lst.parentElement) { var fr = [].filter.call(lst.parentElement.children, function (x) { return x.matches(".card,[data-im]"); }); dove = "elenco eventi, " + (lst.getAttribute("data-k") || fr.indexOf(lst) + 1) + "ª locandina"; }
    else if (el.closest("header,nav,.top,.menu")) dove = "menu in alto";
    else if (el.closest("footer")) dove = "fondo pagina";
    else { var sx = el.closest("section[id],div[id]"); if (sx && sx.id) dove = "sezione " + sx.id; }
    CTX = { t: t0, dove: dove };
    setTimeout(function () {
      if (ultimoEsplicito >= t0) return; // già registrato con più dettagli (locandina, Portami lì…)
      var tipo = "clic", cosa = testo(el), dett = "";
      var a = el.closest("a[href]");
      if (el.closest(".leaflet-container")) { tipo = "mappa"; if (el.classList.contains("leaflet-marker-icon")) cosa = "paese " + (el.getAttribute("title") || cosa); }
      else if (el.closest(".chip,[aria-pressed]")) tipo = "filtro";
      else if (a) {
        var href = a.getAttribute("href") || "", ext = /^https?:/i.test(href) && href.indexOf(location.hostname) < 0;
        if (/instagram\.com/i.test(href)) tipo = "instagram";
        else if (/maps\.|google\.[a-z.]+\/maps|maps\.apple|waze/i.test(href)) tipo = "portami";
        else if (/^tel:|^mailto:|wa\.me|whatsapp/i.test(href)) { tipo = "link"; dett = href.split(":")[0]; }
        else if (ext) { tipo = "link"; try { dett = new URL(href).hostname; } catch (x) {} }
        else { tipo = "link"; dett = href.slice(0, 80); }
      }
      else if (el.tagName === "IMG" && el.closest("dialog,.zoom,.zx,.full")) tipo = "zoom";
      if (el.tagName === "INPUT" && /text|search|date|email|tel|number/.test(el.type)) return; // si registra quando si scrive o si sceglie
      if (el.tagName === "SELECT") return;
      if (el.closest("dialog") && /^chiudi/i.test(el.getAttribute("aria-label") || "") ) return; // la chiusura si registra già con il tempo di visione
      if (!cosa) cosa = el.tagName.toLowerCase();
      if (dove && tipo !== "mappa") dett = dett ? dett + " · " + dove : dove;
      log(tipo, cosa, dett);
    }, 0);
  }, true);
  // ricerche (quando si smette di scrivere), date, zone e altre scelte
  var tim = {};
  document.addEventListener("input", function (e) {
    var el = e.target; if (!el || el.tagName !== "INPUT" || !/text|search/.test(el.type) || el.closest("form[data-nolog]")) return;
    if (el.closest("form") && !/cerca|search|q/i.test((el.id || "") + (el.name || "") + (el.type || "") + (el.placeholder || ""))) return; // i moduli non si registrano
    clearTimeout(tim[el.id]); tim[el.id] = setTimeout(function () { var v = el.value.trim(); if (v.length >= 2) log("cerca", v); }, 1300);
  }, true);
  document.addEventListener("change", function (e) {
    var el = e.target; if (!el) return;
    if (el.tagName === "SELECT") log(/zon/i.test(el.id + el.name) ? "zona" : "filtro", el.options[el.selectedIndex] ? el.options[el.selectedIndex].text : el.value);
    else if (el.type === "date") log("data", el.value ? new Date(el.value + "T12:00").toLocaleDateString("it-IT", { weekday: "short", day: "numeric", month: "short" }) : "tolta");
    else if (el.type === "checkbox" || el.type === "radio") log("filtro", (el.closest("label") ? testo(el.closest("label")) : el.name) + (el.checked ? " ✓" : " ✗"));
  }, true);
  document.addEventListener("submit", function (e) { var f = e.target; log("modulo", (f.getAttribute("aria-label") || f.id || f.name || "modulo") + " inviato"); invia(); }, true);
  // scorrimento laterale di file e caroselli (non quello in giù della pagina): un'azione quando ci si ferma
  var mano = 0; ["pointerdown", "touchstart", "wheel"].forEach(function (t) { addEventListener(t, function () { mano = Date.now(); }, { capture: true, passive: true }); });
  var latT = typeof WeakMap === "function" ? new WeakMap() : null, latX = latT ? new WeakMap() : null;
  document.addEventListener("scroll", function (e) {
    var el = e.target; if (!el || el === document || el.nodeType !== 1 || !latT) return;
    if (el.id === "vicl" || Date.now() - mano > 1500) return; // «Vicino a te» si registra già dalla pagina
    var x0 = latX.has(el) ? latX.get(el) : null; latX.set(el, el.scrollLeft);
    if (x0 !== null && x0 === el.scrollLeft) return; // si è mosso in verticale: non conta
    clearTimeout(latT.get(el));
    latT.set(el, setTimeout(function () {
      var sx = el.closest("section,dialog,div[id]"), h = sx && sx.querySelector("h2,h3"), nome = el.getAttribute("aria-label") || (h ? h.textContent.trim() : "") || (sx && sx.id) || el.id || "fila";
      var figli = [].filter.call(el.children, function (c) { return c.offsetWidth; }), i = 0;
      for (var k = 0; k < figli.length; k++) { if (figli[k].offsetLeft - el.offsetLeft <= el.scrollLeft + 4) i = k; }
      var vis = figli[i] ? (figli[i].getAttribute("aria-label") || figli[i].innerText || "").replace(/\s+/g, " ").trim().slice(0, 50) : "";
      log("scorri", "Fila: " + nome.slice(0, 50), (vis ? "fino a «" + vis + "» · " : "") + (figli.length ? (i + 1) + "ª di " + figli.length : ""));
    }, 700));
  }, { capture: true, passive: true });
  // quanto scorre la pagina
  var fatto = {}, scT = 0;
  // l'altezza della pagina si legge al massimo tre volte al secondo, e mai più dopo il 90%: così lo scorrimento resta fluido
  addEventListener("scroll", function () {
    if (scT || fatto[90]) return;
    scT = setTimeout(function () {
      scT = 0; var h = document.documentElement, p = (scrollY + innerHeight) / Math.max(1, h.scrollHeight) * 100;
      [50, 90].forEach(function (k) { if (p >= k && !fatto[k]) { fatto[k] = 1; log("scorri", k === 90 ? "fino in fondo" : "metà pagina"); } });
    }, 300);
  }, { passive: true });
  addEventListener("appinstalled", function () { log("app", "app installata"); });
  // errori del sito: si ignorano quelli dei browser interni di Instagram/Facebook e delle estensioni, che non dipendono dal sito
  var ne = 0, FUORI = /_AutofillCallbackHandler|webkit\.messageHandlers|instantSearchSDKJSBridge|__gCrWeb|zaloJSV2|Script error|ResizeObserver loop|Non-Error promise|extension:\/\/|Can't find variable: (fbq|_fb|SymBrowser|MyApp)/i;
  addEventListener("error", function (e) {
    if (!e.message || FUORI.test(e.message)) return;
    var f = e.filename || ""; if (f && f.indexOf(location.origin) !== 0 && !/^\//.test(f)) return; // script esterni al sito
    if (ne++ < 3) log("errore", e.message.slice(0, 100), f.split("/").pop().split("?")[0] + ":" + e.lineno);
  });
})();
