// Rubrica degli organizzatori: il contatto che lasciano in «Pubblica un evento» (telefono o Instagram),
// con il locale o l'organizzazione e gli eventi che hanno mandato. Solo nel pannello (KV "rubrica"), mai pubblicata.
const pulisci = s => String(s || "").trim().slice(0, 160);
// il numero di telefono dentro il contatto: cifre, con +39 davanti se manca
export function telefono(c) {
  const m = String(c || "").replace(/[\s.\-\/()]/g, "").match(/(\+|00)?\d{8,13}/);
  if (!m) return "";
  let t = m[0].replace(/^00/, "+");
  if (!t.startsWith("+")) t = (t.startsWith("39") && t.length > 11 ? "+" : "+39") + t;
  return t;
}
export const instagram = c => { const m = String(c || "").match(/@([A-Za-z0-9._]{2,30})/) || String(c || "").match(/instagram\.com\/([A-Za-z0-9._]{2,30})/i); return m ? m[1].toLowerCase() : ""; };
export async function leggiRubrica(env) { try { return JSON.parse(await env.SERATE.get("rubrica") || "[]"); } catch { return []; } }
// aggiunge (o aggiorna) il contatto di una proposta; restituisce true se ha cambiato qualcosa
export function unisci(R, ev) {
  const contatto = pulisci(ev.contatto); if (!contatto) return false;
  const tel = telefono(contatto), ig = instagram(contatto), k = tel || (ig ? "@" + ig : contatto.toLowerCase());
  const e = { id: ev.id || "", n: pulisci(ev.n).slice(0, 120), l: pulisci(ev.l).slice(0, 120), z: pulisci(ev.z).slice(0, 60), s: pulisci(ev.s).slice(0, 10) };
  let r = R.find(x => x.k === k);
  if (!r) { r = { k, tel, ig, contatto, eventi: [], primo: ev.creato || new Date().toISOString() }; R.push(r); }
  if (e.id && r.eventi.some(x => x.id === e.id)) return false;
  r.eventi.unshift(e); r.eventi = r.eventi.slice(0, 30); if (contatto.length >= r.contatto.length) r.contatto = contatto; r.ultimo = ev.creato || new Date().toISOString();
  if (tel) r.tel = tel; if (ig) r.ig = ig;
  return true;
}
export async function salvaRubrica(env, R) { R.sort((a, b) => (b.ultimo || "") < (a.ultimo || "") ? -1 : 1); await env.SERATE.put("rubrica", JSON.stringify(R)); }
export async function aggiungiRubrica(env, ev) { try { const R = await leggiRubrica(env); if (unisci(R, ev)) await salvaRubrica(env, R); } catch (e) {} }
