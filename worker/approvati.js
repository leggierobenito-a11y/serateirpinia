// Eventi approvati dal pannello (KV) + descrizioni scritte dopo (dati/descrizioni.json nel sito).
// Quando un organizzatore non scrive la descrizione, il pannello mette un testo di base che finisce con AUTO;
// la ricerca del mattino legge la locandina e scrive la descrizione vera in dati/descrizioni.json.
// Se l'evento ha già una descrizione scritta a mano (dall'organizzatore o dal pannello), resta quella.
export const AUTO = "Tutti i dettagli sono sulla locandina.";
const file = async (env, url, f) => { try { const r = await env.ASSETS.fetch(new Request(new URL(f, url || "https://serateirpinia.it/"))); return r.ok ? await r.json() : {}; } catch { return {}; } };
// dati/correzioni.json: correzioni fatte dal repository (eventi da togliere e campi da cambiare; un campo vuoto o null si toglie)
export const correzioni = (env, url) => file(env, url, "/dati/correzioni.json");
// L'evento con la sua correzione. Se dopo è stato modificato a mano dal pannello («mano»: giorno e ora) vale quello che c'è scritto
// nel pannello, a meno che la correzione sia più nuova («dal»: giorno e ora, stesso formato: 2026-12-24T10:30).
export function corretto(e, K) {
  const m = ((K && K.modifiche) || {})[e.id];
  if (!m || (e.mano && !(m.dal && m.dal > e.mano))) return e;
  const o = Object.assign({}, e, m); delete o.dal;
  for (const k in m) if (o[k] === null || o[k] === "") delete o[k];
  // date cambiate senza dire i giorni precisi: quelli di prima non valgono più
  if (o.r && !m.r && (o.s !== e.s || (o.e || o.s) !== (e.e || e.s))) delete o.r;
  return o;
}
export async function leggiApprovati(env, url) {
  // le tre letture insieme
  const [L, D, K] = await Promise.all([(async () => { try { return JSON.parse(await env.SERATE.get("approvati") || "[]"); } catch { return []; } })(), file(env, url, "/dati/descrizioni.json"), correzioni(env, url)]);
  const via = new Set(K.togli || []);
  return L.filter(e => e && !via.has(e.id)).map(e => {
    let o = corretto(e, K);
    const d = D[e.id];
    if (d && d.x && (!o.x || String(o.x).trim().endsWith(AUTO))) o = Object.assign({}, o, { x: d.x });
    if (o.mano) { o = Object.assign({}, o); delete o.mano; } // serve solo qui
    return o;
  });
}
