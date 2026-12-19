// Irpinia Live: meteo (Open-Meteo), traffico (mappa live di Waze) e webcam (immagini ufficiali SkylineWebcams)
{
  const $ = (i) => document.getElementById(i);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // paesi: nome, latitudine, longitudine (Castelvetere per primo: è il paese di casa)
  const P = [
    ["Castelvetere sul Calore", 40.9298, 14.9866],
    ["Avellino", 40.9146, 14.7906],
    ["Montemarano", 40.9174, 14.9986],
    ["Chiusano di San Domenico", 40.9322, 14.9165],
    ["Montella", 40.8443, 15.0187],
    ["Bagnoli Irpino", 40.8320, 15.0705],
    ["Lago Laceno", 40.8048, 15.1051],
    ["Volturara Irpina", 40.8793, 14.9183],
    ["Nusco", 40.8880, 15.0857],
    ["Lioni", 40.8770, 15.1880],
    ["Sant’Angelo dei Lombardi", 40.9272, 15.1786],
    ["Atripalda", 40.9178, 14.8272],
    ["Ariano Irpino", 41.1527, 15.0889],
    ["Grottaminarda", 41.0704, 15.0594],
    ["Calitri", 40.9000, 15.4380]
  ];

  // codici meteo WMO in italiano
  const W = (c) => c === 0 ? ["Sereno", "☀"] : c <= 2 ? ["Poco nuvoloso", "⛅"] : c === 3 ? ["Nuvoloso", "☁"] : c <= 48 ? ["Nebbia", "🌫"]
    : c <= 57 ? ["Pioviggine", "🌦"] : c <= 67 ? ["Pioggia", "🌧"] : c <= 77 ? ["Neve", "❄"] : c <= 82 ? ["Rovesci", "🌧"] : c <= 86 ? ["Rovesci di neve", "❄"] : ["Temporale", "⛈"];

  // stima del rischio in strada: neve se nevica, ghiaccio se fa freddo e c'è umidità o pioggia recente
  const rischio = (c) => {
    if (!c) return "";
    if (c.snowfall > 0 || (c.weather_code >= 71 && c.weather_code <= 86)) return "ne";
    if (c.temperature_2m <= 1.5 && (c.precipitation > 0 || c.relative_humidity_2m >= 90 || (c.weather_code >= 45 && c.weather_code <= 67))) return "gh";
    return "";
  };

  let dati = [], scelto = 0;
  try { const s = +localStorage.getItem("strade_paese"); if (s >= 0 && s < P.length) scelto = s; } catch (e) {}

  $("pa").innerHTML = P.map((p, i) => `<option value="${i}">${esc(p[0])}</option>`).join("");
  $("pa").value = scelto;
  $("pa").addEventListener("change", () => scegli(+$("pa").value));

  function scegli(i) {
    scelto = i; $("pa").value = i;
    try { localStorage.setItem("strade_paese", i); } catch (e) {}
    disegna();
  }

  function disegna() {
    const d = dati[scelto];
    if (!d) return;
    const c = d.current, [txt, ic] = W(c.weather_code);
    $("nt").textContent = Math.round(c.temperature_2m) + "°";
    $("nc").textContent = ic + " " + txt;
    $("nd").innerHTML = [
      "Percepita " + Math.round(c.apparent_temperature) + "°",
      "Vento " + Math.round(c.wind_speed_10m) + " km/h" + (c.wind_gusts_10m >= 40 ? " (raffiche " + Math.round(c.wind_gusts_10m) + ")" : ""),
      "Umidità " + Math.round(c.relative_humidity_2m) + "%",
      c.precipitation > 0 ? "Pioggia " + c.precipitation + " mm" : ""
    ].filter(Boolean).map((x) => `<span>${esc(x)}</span>`).join("");
    const r = rischio(c), av = $("nav");
    av.className = "av on " + (r === "ne" ? "n" : r === "gh" ? "g" : "ok");
    av.textContent = r === "ne" ? "❄ Sta nevicando: strade innevate, servono gomme da neve o catene."
      : r === "gh" ? "⚠ Possibile ghiaccio sulle strade: guida piano, soprattutto all’alba e la sera."
      : "Nessun rischio di neve o ghiaccio in questo momento.";
    const h = d.hourly, ora = Date.now();
    let html = "";
    for (let k = 0; k < h.time.length && html.split("<div>").length <= 12; k++) {
      const t = new Date(h.time[k]);
      if (t.getTime() < ora - 3600e3) continue;
      html += `<div>${esc(String(t.getHours()).padStart(2, "0"))}:00<b>${Math.round(h.temperature_2m[k])}°</b>${W(h.weather_code[k])[1]}${h.precipitation_probability[k] >= 30 ? `<br><small>${h.precipitation_probability[k]}%</small>` : ""}</div>`;
    }
    $("no").innerHTML = html;
    $("ps").querySelectorAll("button").forEach((b, i) => b.classList.toggle("on", i === scelto));
  }

  function elenco() {
    $("ps").innerHTML = P.map((p, i) => {
      const c = dati[i] && dati[i].current;
      const r = rischio(c);
      const v = c ? Math.round(c.temperature_2m) + "° " + W(c.weather_code)[1] : "…";
      return `<button type="button" data-i="${i}"><span>${esc(p[0].replace("Chiusano di San Domenico", "Chiusano").replace("Sant’Angelo dei Lombardi", "Sant’Angelo d. L."))}</span><span class="${r}">${r === "ne" ? "❄ " : r === "gh" ? "⚠ " : ""}${esc(v)}</span></button>`;
    }).join("");
  }
  $("ps").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-i]");
    if (b) { scegli(+b.dataset.i); $("now").scrollIntoView({ behavior: "smooth", block: "start" }); }
  });

  async function meteo() {
    const u = "https://api.open-meteo.com/v1/forecast?latitude=" + P.map((p) => p[1]).join(",") + "&longitude=" + P.map((p) => p[2]).join(",")
      + "&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,snowfall,weather_code,wind_speed_10m,wind_gusts_10m"
      + "&hourly=temperature_2m,precipitation_probability,weather_code&forecast_days=2&timezone=Europe%2FRome";
    try {
      const r = await fetch(u);
      if (!r.ok) throw 0;
      const j = await r.json();
      dati = Array.isArray(j) ? j : [j];
      elenco(); disegna();
    } catch (e) {
      $("nc").textContent = "Meteo non disponibile in questo momento, riprovo tra poco.";
    }
  }
  elenco();
  meteo();
  setInterval(meteo, 15 * 60e3);

  // traffico: mappa live di Waze, con zone pronte
  const Z = [
    ["Ofantina", 40.905, 14.99, 11],
    ["Castelvetere", 40.9298, 14.9866, 13],
    ["Avellino", 40.9146, 14.7906, 13],
    ["Laceno e Montella", 40.825, 15.06, 12],
    ["A16 e Ariano", 41.08, 15.0, 11],
    ["Alta Irpinia", 40.92, 15.25, 11]
  ];
  const wz = (i) => {
    const z = Z[i];
    $("wz").src = `https://embed.waze.com/it/iframe?zoom=${z[3]}&lat=${z[1]}&lon=${z[2]}&ct=livemap`;
    $("zn").querySelectorAll("button").forEach((b, k) => b.classList.toggle("on", k === i));
  };
  $("zn").innerHTML = Z.map((z, i) => `<button type="button" data-z="${i}">${esc(z[0])}</button>`).join("");
  $("zn").addEventListener("click", (e) => { const b = e.target.closest("button[data-z]"); if (b) wz(+b.dataset.z); });
  wz(0);
  $("gm").href = "https://www.google.com/maps/dir/?api=1&origin=" + encodeURIComponent("Castelvetere sul Calore AV") + "&destination=" + encodeURIComponent("Avellino AV") + "&travelmode=driving";

  // webcam ufficiali SkylineWebcams (immagine di incorporamento aggiornata, il video si apre sul loro sito)
  const C = [
    [4005, "Lago Laceno", "Bagnoli Irpino", "lago-laceno"],
    [3843, "Altopiano del Laceno", "Bagnoli Irpino", "altopiano-laceno"],
    [4008, "Laceno, Monte Raiamagra", "Bagnoli Irpino", "altopiano-del-laceno-raiamagra"],
    [1404, "Montella, piazza Bartoli", "Montella", "montella"],
    [3833, "Piazza Leonardo Capua", "Bagnoli Irpino", "bagnoli-irpino-piazza-leonardo-capua"],
    [3837, "Centro storico", "Bagnoli Irpino", "bagnoli-irpino-centro-storico"],
    [3838, "Panorama dal Castello", "Bagnoli Irpino", "bagnoli-irpino"],
    [6107, "Fiume Sabato", "Atripalda", "atripalda-fiume-sabato-idrogeologico"]
  ];
  const img = (id) => `https://embed.skylinewebcams.com/img/${id}.jpg?t=${Math.floor(Date.now() / 60e3)}`;
  $("cm").innerHTML = C.map((c) => `<a class="cam" href="https://www.skylinewebcams.com/it/webcam/italia/campania/avellino/${c[3]}.html" target="_blank" rel="noopener"><div class="im"><img loading="lazy" alt="Webcam ${esc(c[1])}" data-id="${c[0]}" src="${img(c[0])}" onerror="this.onerror=null;this.src='https://cdn.skylinewebcams.com/social${c[0]}.jpg'"><span class="live">LIVE</span></div><div class="tx"><b>${esc(c[1])}</b><small>${esc(c[2])}</small></div></a>`).join("");
  setInterval(() => {
    if (document.hidden) return;
    $("cm").querySelectorAll("img[data-id]").forEach((im) => { im.src = img(im.dataset.id); });
  }, 60e3);
}
