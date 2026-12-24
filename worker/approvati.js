// Eventi approvati dal pannello (KV) + descrizioni scritte dopo (dati/descrizioni.json nel sito).
// Quando un organizzatore non scrive la descrizione, il pannello mette un testo di base che finisce con AUTO;
// la ricerca del mattino legge la locandina e scrive la descrizione vera in dati/descrizioni.json.
// Se l'evento ha già una descrizione scritta a mano (dall'organizzatore o dal pannello), resta quella.
export const AUTO = "Tutti i dettagli sono sulla locandina.";
export async function leggiApprovati(env, url) {
  const file = async f => { try { const r = await env.ASSETS.fetch(new Request(new URL(f, url || "https://serateirpinia.it/"))); return r.ok ? await r.json() : {}; } catch { return {}; } };
  // le tre letture insieme; dati/correzioni.json: correzioni fatte dal repository (eventi da togliere e campi da cambiare)
  let [L, D, K] = await Promise.all([(async () => { try { return JSON.parse(await env.SERATE.get("approvati") || "[]"); } catch { return []; } })(), file("/dati/descrizioni.json"), file("/dati/correzioni.json")]);
  const via = new Set(K.togli || []), mod = K.modifiche || {};
  L = L.filter(e => e && !via.has(e.id)).map(e => mod[e.id] ? Object.assign({}, e, mod[e.id]) : e);
  return L.map(e => {
    const d = e && D[e.id];
    if (!d || !d.x) return e;
    return (!e.x || String(e.x).trim().endsWith(AUTO)) ? Object.assign({}, e, { x: d.x }) : e;
  });
}
