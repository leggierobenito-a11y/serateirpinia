/* Serate Irpinia: diario anonimo delle azioni sul sito, mostrato in diretta nel pannello admin.
   Nessun dato personale: un codice a caso per il visitatore, la pagina e cosa viene premuto. */
(function () {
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
  var Q = [], pag = location.pathname + (location.search && !/fbclid|igsh/.test(location.search) ? location.search : "");
  var titolo = (document.querySelector("h1") || {}).textContent || document.title || pag;
  titolo = titolo.replace(/\s+/g, " ").trim().slice(0, 90);
  function invia() {
    if (!Q.length) return;
    var b = JSON.stringify({ v: V, s: S, f: F, a: Q.splice(0, 60) });
    try { if (navigator.sendBeacon && navigator.sendBeacon("/api/log", new Blob([b], { type: "text/plain" }))) return; } catch (e) {}
    try { fetch("/api/log", { method: "POST", body: b, keepalive: true }).catch(function () {}); } catch (e) {}
  }
  var ultimoEsplicito = 0;
  function log(tipo, cosa, dett, esplicito) {
    if (esplicito) ultimoEsplicito = Date.now();
    Q.push({ t: Date.now(), tipo: tipo, cosa: String(cosa || "").slice(0, 120), pag: pag, dett: String(dett || "").slice(0, 160) });
    if (Q.length > 40) invia();
  }
  window.siLog = function (tipo, cosa, dett) { log(tipo, cosa, dett, true); };
  setInterval(invia, 4000);
  addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") { log("esci", titolo, Math.round((Date.now() - T0) / 1000) + " s sulla pagina"); invia(); } });
  addEventListener("pagehide", invia);
  var T0 = Date.now();
  var prima = true; try { prima = !sessionStorage.getItem("si_p"); sessionStorage.setItem("si_p", "1"); } catch (e) {}
  log("pagina", titolo, prima && F && F !== "Diretto" ? "arrivato da " + F : "");

  var testo = function (el) {
    var t = el.getAttribute("aria-label") || el.getAttribute("title") || "";
    if (!t) { var i = el.querySelector && el.querySelector("img[alt]"); t = (el.innerText || el.textContent || "").replace(/\s+/g, " ").trim(); if (!t && i) t = i.alt; }
    if (!t && el.tagName === "IMG") t = el.alt || "immagine";
    return t.slice(0, 90);
  };
  document.addEventListener("click", function (e) {
    var el = e.target.closest && e.target.closest("a,button,[role=button],label,summary,select,input,.chip,.card,[data-im],.leaflet-marker-icon,img");
    if (!el) return;
    var t0 = Date.now();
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
      if (!cosa) cosa = el.tagName.toLowerCase();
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
  // quanto scorre la pagina
  var fatto = {};
  addEventListener("scroll", function () {
    var h = document.documentElement, p = (scrollY + innerHeight) / Math.max(1, h.scrollHeight) * 100;
    [50, 90].forEach(function (k) { if (p >= k && !fatto[k]) { fatto[k] = 1; log("scorri", k === 90 ? "fino in fondo" : "metà pagina"); } });
  }, { passive: true });
  addEventListener("appinstalled", function () { log("app", "app installata"); });
  var ne = 0; addEventListener("error", function (e) { if (ne++ < 3 && e.message) log("errore", e.message.slice(0, 100), (e.filename || "").split("/").pop() + ":" + e.lineno); });
})();
