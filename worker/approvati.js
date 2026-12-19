// Eventi approvati dal pannello (KV) + descrizioni scritte dopo (dati/descrizioni.json nel sito).
// Quando un organizzatore non scrive la descrizione, il pannello mette un testo di base che finisce con AUTO;
// la ricerca del mattino legge la locandina e scrive la descrizione vera in dati/descrizioni.json.
// Se l'evento ha già una descrizione scritta a mano (dall'organizzatore o dal pannello), resta quella.
export const AUTO = "Tutti i dettagli sono sulla locandina.";
export async function leggiApprovati(env, url) {
  let L = [];
  try { L = JSON.parse(await env.SERATE.get("approvati") || "[]"); } catch {}
  let D = {};
  try { const r = await env.ASSETS.fetch(new Request(new URL("/dati/descrizioni.json", url || "https://serateirpinia.it/"))); if (r.ok) D = await r.json(); } catch {}
  // correzioni fatte dal repository (dati/correzioni.json): eventi da togliere e campi da cambiare
  let K = {};
  try { const r = await env.ASSETS.fetch(new Request(new URL("/dati/correzioni.json", url || "https://serateirpinia.it/"))); if (r.ok) K = await r.json(); } catch {}
  const via = new Set(K.togli || []), mod = K.modifiche || {};
  L = L.filter(e => e && !via.has(e.id)).map(e => mod[e.id] ? Object.assign({}, e, mod[e.id]) : e);
  return L.map(e => {
    const d = e && D[e.id];
    if (!d || !d.x) return e;
    return (!e.x || String(e.x).trim().endsWith(AUTO)) ? Object.assign({}, e, { x: d.x }) : e;
  });
}
