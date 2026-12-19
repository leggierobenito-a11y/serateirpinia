// /api/meteo: gradi e tempo di adesso per ogni paese dell'Irpinia.
// Dati di MET Norway (api.met.no, licenza CC BY 4.0, uso commerciale consentito citando la fonte).
// Si aggiornano al massimo ogni 30 minuti e restano salvati nel KV, così i visitatori non chiamano mai MET direttamente.
const KEY = "meteo:v1", LOCK = "meteo:lock", OGNI = 30 * 60e3;
const UA = "SerateIrpinia/1.0 https://serateirpinia.it";

export function emoji(code) {
  const c = String(code || ""), notte = c.endsWith("_night"), b = c.replace(/_(day|night|polartwilight)$/, "");
  if (/thunder/.test(b)) return "⛈️";
  if (/snow/.test(b)) return "❄️";
  if (/sleet/.test(b)) return "🌨️";
  if (/rain/.test(b)) return "🌧️";
  if (b === "fog") return "🌫️";
  if (b === "cloudy") return "☁️";
  if (b === "partlycloudy") return notte ? "☁️" : "⛅";
  if (b === "fair") return notte ? "🌙" : "🌤️";
  if (b === "clearsky") return notte ? "🌙" : "☀️";
  return "";
}

// dal JSON di MET: [gradi, emoji] per l'ora attuale
export function leggi(j, ora = Date.now()) {
  const ts = (j && j.properties && j.properties.timeseries) || [];
  let x = ts[0];
  for (const t of ts) { if (Date.parse(t.time) <= ora) x = t; else break; }
  if (!x) return null;
  const d = x.data || {}, temp = d.instant && d.instant.details && d.instant.details.air_temperature;
  const sym = (d.next_1_hours || d.next_6_hours || {}).summary;
  if (typeof temp !== "number") return null;
  return [Math.round(temp), emoji(sym && sym.symbol_code)];
}

async function aggiorna(env) {
  const comuni = await (await env.ASSETS.fetch(new Request("https://serateirpinia.it/comuni.json"))).json();
  const nomi = Object.keys(comuni), m = {};
  for (let i = 0; i < nomi.length; i += 10) {
    await Promise.all(nomi.slice(i, i + 10).map(async (z) => {
      const [lat, lon] = comuni[z];
      try {
        const r = await fetch(`https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${(+lat).toFixed(4)}&lon=${(+lon).toFixed(4)}`, { headers: { "user-agent": UA, accept: "application/json" } });
        if (r.ok) { const v = leggi(await r.json()); if (v) m[z] = v; }
      } catch (e) {}
    }));
    if (i + 10 < nomi.length) await new Promise((ok) => setTimeout(ok, 600));
  }
  const d = { t: Date.now(), m };
  if (Object.keys(m).length) await env.SERATE.put(KEY, JSON.stringify(d));
  return d;
}

export async function meteoApi(request, env, ctx) {
  const cache = caches.default, chiave = new Request("https://serateirpinia.it/api/meteo");
  const inCache = await cache.match(chiave);
  if (inCache) return inCache;
  let d = null;
  try { d = await env.SERATE.get(KEY, { type: "json" }); } catch (e) {}
  if (!d || Date.now() - d.t > OGNI) {
    const occupato = await env.SERATE.get(LOCK);
    if (!occupato) {
      await env.SERATE.put(LOCK, "1", { expirationTtl: 120 });
      const p = aggiorna(env).catch(() => null);
      if (d) ctx.waitUntil(p); else d = (await p) || d;
    }
  }
  const r = new Response(JSON.stringify(d ? { t: d.t, m: d.m } : { t: 0, m: {} }), {
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=300" },
  });
  if (d && d.m && Object.keys(d.m).length) ctx.waitUntil(cache.put(chiave, r.clone()));
  return r;
}
