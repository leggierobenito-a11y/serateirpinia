/* Serate Irpinia: notifiche e posizione nell'app installata.
   Solo dentro l'app (aperta dall'icona sulla schermata Home) compare, la prima volta, una finestra di benvenuto
   con due pulsanti: attivare le notifiche (nuove serate e programma del weekend) e la posizione (mappa).
   Sul sito nel browser non compare nulla. */
(function () {
  // tocco su una notifica con l'app già aperta: il service worker chiede di andare alla pagina giusta (sulle altre pagine lo fa traccia.js)
  if ("serviceWorker" in navigator && !window.siVai) window.siVai = 1, navigator.serviceWorker.addEventListener("message", function (m) { var d = m.data || {}; if (d.tipo === "vai" && typeof d.u === "string" && d.u.indexOf(location.origin) === 0) location.assign(d.u); });
  var inst = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  var puoPush = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  var LS = window.localStorage, ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  function sl(t, c) { try { window.siLog && window.siLog(t, c); } catch (e) {} }
  function get(k) { try { return LS.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { LS.setItem(k, v); } catch (e) {} }
  function chiave(k) { var r = atob(k.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((k.length + 3) % 4)), u = new Uint8Array(r.length); for (var i = 0; i < r.length; i++) u[i] = r.charCodeAt(i); return u; }

  // iscrizione del telefono al servizio push, sempre con la chiave attuale del sito:
  // se il telefono ne ha una fatta con una chiave vecchia (es. Android dopo il cambio delle chiavi), la rifà
  async function sottoscrivi() {
    var reg = await navigator.serviceWorker.ready, s = await reg.pushManager.getSubscription();
    var k = (await (await fetch("/api/push/chiave", { cache: "no-store" })).json()).k, nuova = chiave(k);
    if (s) {
      var vec = s.options && s.options.applicationServerKey ? new Uint8Array(s.options.applicationServerKey) : null, uguale = !!vec && vec.length === nuova.length;
      for (var i = 0; uguale && i < vec.length; i++) if (vec[i] !== nuova[i]) uguale = false;
      if (!uguale) { try { await s.unsubscribe(); } catch (e) {} s = null; sl("notifiche", "iscrizione rifatta con la chiave nuova"); }
    }
    if (!s) s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: nuova });
    return s;
  }

  // iscrive questo telefono alle notifiche (va chiamata dopo un tocco della persona)
  async function iscrivi() {
    // su alcuni Android la richiesta non compare e la risposta non arriva mai: dopo 8 secondi si smette di aspettare
    var p = Notification.permission === "granted" ? "granted" : await Promise.race([Notification.requestPermission(), new Promise(function (r) { setTimeout(function () { r("attesa"); }, 8000); })]);
    if (p === "attesa") { sl("notifiche", "il telefono non ha mostrato la richiesta di permesso (" + (/SamsungBrowser/.test(navigator.userAgent) ? "Samsung Internet" : /Android/.test(navigator.userAgent) ? "Android" : ios ? "iPhone" : "altro") + ")"); return p; }
    if (p !== "granted") { sl("notifiche", p === "denied" ? "rifiutate" : "non scelte"); return p; }
    try {
      var s = await sottoscrivi();
      var r = await fetch("/api/push/iscrivi", { method: "POST", body: JSON.stringify({ sub: s.toJSON(), v: get("si_v") || "", app: inst ? 1 : 0 }) });
      if (!r.ok) { sl("notifiche", "iscrizione non riuscita (" + r.status + ")"); return "errore"; }
    } catch (e) { sl("notifiche", "iscrizione non riuscita: " + String(e && e.message || e).slice(0, 80)); return "errore"; }
    set("si_push", String(Date.now())); sl("notifiche", "attivate");
    return "granted";
  }
  window.siNotifiche = iscrivi;
  // aperta da una notifica (?n=numero): compare nella diretta con il codice della persona
  try { var nn = new URLSearchParams(location.search).get("n"); if (nn && /^\d+$/.test(nn) && !sessionStorage.getItem("si_n" + nn)) { sessionStorage.setItem("si_n" + nn, "1"); setTimeout(function () { sl("notifiche", "aperta la notifica n. " + nn); }, 800); } } catch (e) {}

    var giaSess = false; try { giaSess = !!sessionStorage.getItem("si_push_s"); sessionStorage.setItem("si_push_s", "1"); } catch (e) {}
  // chi ha già detto sì (anche con una versione vecchia dell'app): a ogni apertura si riconferma l'iscrizione, così nessuno resta fuori
  if (puoPush && Notification.permission === "granted" && !giaSess) {
    sottoscrivi().then(function (s) {
      set("si_push", String(Date.now()));
      return fetch("/api/push/iscrivi", { method: "POST", body: JSON.stringify({ sub: s.toJSON(), v: get("si_v") || "", app: inst ? 1 : 0 }) });
    }).catch(function (e) { sl("notifiche", "iscrizione non riuscita: " + String(e && e.message || e).slice(0, 80)); });
  }

  // tornando dalle impostazioni del telefono: se ora le notifiche sono permesse, iscrive subito
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState !== "visible" || !puoPush || Notification.permission !== "granted") return;
    try { if (sessionStorage.getItem("si_push_ok")) return; } catch (e) {}
    iscrivi().then(function (p) { if (p === "granted") { try { sessionStorage.setItem("si_push_ok", "1"); } catch (e) {} var b = document.querySelector("#benv [data-n]"); if (b) { b.textContent = "Attive ✓"; b.className = "ok"; b.disabled = true; } var a = document.querySelector("#benv .ntaiuto"); if (a) a.remove(); } });
  });

  if (!inst) return;
  // finestra di benvenuto: a ogni apertura dell'app finché notifiche e posizione non sono attive
  // (con "Più tardi" non ricompare durante la stessa navigazione, ma alla prossima apertura dell'app sì)
  var notOk = !puoPush || Notification.permission !== "default", fatto = get("si_benv") === "ok", volte = +get("si_benv_n") || 0;
  var posOk = get("si_pos") === "ok";
  var sesso = function () { try { return sessionStorage.getItem("si_benv_s"); } catch (e) { return null; } };
  var segnaSess = function () { try { sessionStorage.setItem("si_benv_s", "1"); } catch (e) {} };
  if (fatto || sesso() || (notOk && posOk)) return;

  function mostra() {
    if (document.querySelector("dialog[open]")) { setTimeout(mostra, 4000); return; }
    var st = document.createElement("style");
    st.textContent = "#benv{border:0;padding:0;background:transparent;max-width:min(440px,94vw);width:100%}#benv::backdrop{background:rgba(0,0,0,.75)}" +
      "#benv .bx{background:#0B0F17;color:#fff;border:1.5px solid rgba(245,197,24,.45);border-radius:22px;padding:22px 20px 18px;font:inherit;text-align:center}" +
      "#benv img{width:64px;height:64px;border-radius:16px}#benv h3{margin:10px 0 4px;font-size:1.35em}#benv .sub{opacity:.75;margin:0 0 14px}" +
      "#benv .rg{display:flex;gap:12px;align-items:center;text-align:left;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12);border-radius:16px;padding:12px;margin:0 0 10px}" +
      "#benv .rg .e{font-size:1.6em}#benv .rg div{flex:1;min-width:0}#benv .rg b{display:block}#benv .rg small{opacity:.75;line-height:1.3;display:block}" +
      "#benv button{font:inherit;font-weight:800;border-radius:999px;border:0;cursor:pointer}#benv .rg button{background:#f5c518;color:#111;padding:9px 14px;flex:0 0 auto}" +
      "#benv .rg button.ok{background:#4ade80}#benv .rg button:disabled{opacity:1}#benv .fine{margin-top:6px;background:transparent;color:#fff;border:1.5px solid rgba(255,255,255,.3);padding:10px 22px}";
    document.head.appendChild(st);
    var d = document.createElement("dialog"); d.id = "benv"; d.setAttribute("aria-label", "Benvenuto nell'app");
    var rigaN = puoPush
      ? '<div class="rg"><span class="e">🔔</span><div><b>Notifiche</b><small>Nuove serate e, ogni venerdì, il programma del weekend.</small></div><button type="button" data-n>Attiva</button></div>'
      : '<div class="rg"><span class="e">🔔</span><div><b>Notifiche</b><small>' + (ios ? "Per riceverle aggiorna l’iPhone a iOS 16.4 o successivo." : "Questo telefono non le supporta.") + '</small></div></div>';
    d.innerHTML = '<div class="bx"><img src="/icon-192.png" alt=""><h3>Benvenuto nell’app! 🎉</h3><p class="sub">Due tocchi e non ti perdi più una serata in Irpinia.</p>' + rigaN +
      '<div class="rg"><span class="e">📍</span><div><b>Serate vicino a te</b><small>Ti mostriamo gli eventi più vicini a dove sei, con i km.</small></div><button type="button" data-p>Attiva</button></div>' +
      '<button type="button" class="fine" data-f>Più tardi</button></div>';
    document.body.appendChild(d);
    var bn = d.querySelector("[data-n]"), bp = d.querySelector("[data-p]"), bf = d.querySelector("[data-f]");
    function segna(b, ok, testo) { b.textContent = testo; b.className = ok ? "ok" : ""; b.disabled = ok; aggiorna(); }
    function aggiorna() { var tutto = (!bn || bn.disabled) && bp.disabled; bf.textContent = tutto ? "Fatto ✓" : "Più tardi"; if (tutto) { set("si_benv", "ok"); setTimeout(function () { if (d.open) { d.close(); d.remove(); } }, 1200); } }
    if (bn) {
      if (Notification.permission === "granted") segna(bn, true, "Attive ✓");
      else if (Notification.permission === "denied") { bn.outerHTML = '<small style="opacity:.75;max-width:120px">Bloccate: riattivale da Impostazioni › Notifiche</small>'; bn = null; }
      if (bn && !bn.disabled) bn.onclick = function () {
        bn.textContent = "…";
        iscrivi().then(function (p) {
          if (p === "granted") { segna(bn, true, "Attive ✓"); var a0 = d.querySelector(".ntaiuto"); if (a0) a0.remove(); return; }
          segna(bn, false, p === "denied" ? "Bloccate" : p === "errore" || p === "attesa" ? "Riprova" : "Attiva");
          if ((p === "attesa" || p === "denied") && !d.querySelector(".ntaiuto")) {
            var a = document.createElement("p"); a.className = "ntaiuto"; a.style.cssText = "font-size:.86em;opacity:.85;margin:0 0 10px;line-height:1.4;text-align:left";
            var sam = /SamsungBrowser/.test(navigator.userAgent), andr = /Android/.test(navigator.userAgent);
            a.textContent = ios ? "Il telefono non ha chiesto il permesso: apri Impostazioni › Notifiche › Serate Irpinia e attiva «Consenti notifiche», poi torna qui."
              : sam ? "L’app è aperta con Samsung Internet, che ha bloccato la richiesta. Apri Samsung Internet › menu ≡ › Impostazioni › Siti e download › Notifiche: attiva «Consenti richieste di notifica» e metti serateirpinia.it su «Consentito». Poi torna qui: si attivano da sole. Oppure usa l’app con Chrome:"
              : "Il telefono non ha chiesto il permesso: apri Chrome › menu ⋮ › Impostazioni › Impostazioni sito › Notifiche: attivale e metti serateirpinia.it su «Consenti» (controlla anche Impostazioni › App › Chrome › Notifiche). Poi torna qui: si attivano da sole.";
            bn.closest(".rg").insertAdjacentElement("afterend", a);
            if (sam || (andr && !/Chrome\//.test(navigator.userAgent))) {
              var ac = document.createElement("a"); ac.href = "intent://serateirpinia.it/app#Intent;scheme=https;package=com.android.chrome;end";
              ac.textContent = "Apri in Chrome"; ac.style.cssText = "display:inline-block;margin:8px 0 0;background:#f5c518;color:#111;font-weight:800;border-radius:999px;padding:8px 16px;text-decoration:none";
              ac.onclick = function () { sl("notifiche", "aperta l’app in Chrome dal benvenuto"); };
              a.appendChild(document.createElement("br")); a.appendChild(ac);
            }
          }
        })
          .catch(function () { segna(bn, false, "Riprova"); });
      };
    }
    if (posOk) segna(bp, true, "Attiva ✓");
    bp.onclick = function () {
      if (!navigator.geolocation) { segna(bp, false, "Non disponibile"); return; }
      bp.textContent = "…";
      navigator.geolocation.getCurrentPosition(function (pos) { set("si_pos", "ok"); sl("app", "posizione attivata"); segna(bp, true, "Attiva ✓"); try { window.siVicino && window.siVicino(pos); } catch (e) {} },
        function (e) { var c = e && e.code; sl("app", "posizione non attivata", c === 1 ? "negata o bloccata dal telefono" : c === 3 ? "tempo scaduto" : "posizione non trovata"); segna(bp, false, c === 1 ? "Bloccata" : "Riprova");
          if (c === 1 && !d.querySelector(".posaiuto")) { var pa = document.createElement("p"); pa.className = "posaiuto"; pa.style.cssText = "font-size:.86em;opacity:.85;margin:8px 0 0;line-height:1.4"; pa.textContent = "Il telefono non ha chiesto il permesso: apri Impostazioni › Privacy (e sicurezza) › Localizzazione, controlla che sia attiva e che «Siti web Safari» sia su «Mentre usi l'app». Poi riapri l'app e premi di nuovo Attiva."; bp.parentNode.insertAdjacentElement("afterend", pa); } }, { timeout: 15000, maximumAge: 6e5 });
    };
    bf.onclick = function () { segnaSess(); d.close(); d.remove(); };
    d.addEventListener("cancel", segnaSess);
    segnaSess();
    sl("app", "benvenuto mostrato");
    d.showModal();
  }
  if (document.readyState === "complete") setTimeout(mostra, 1500); else addEventListener("load", function () { setTimeout(mostra, 1500); });
})();
