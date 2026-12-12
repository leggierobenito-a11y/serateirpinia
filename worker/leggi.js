// Lettura automatica di una locandina con Workers AI (binding AI in wrangler.jsonc).
// Riceve un'immagine JPEG piccola e restituisce i campi dell'evento già compilati, da controllare nel pannello.
const CAT = ["Sagre", "Concerti", "DJ set", "Serate e feste", "Natale e mercatini", "Tradizioni e cultura"];
const M1 = "@cf/meta/llama-4-scout-17b-16e-instruct";
const M2 = "@cf/meta/llama-3.2-11b-vision-instruct";

const istruzioni = oggi => `Sei l'assistente di Serate Irpinia, sito di eventi in provincia di Avellino. Leggi la locandina dell'evento nell'immagine e rispondi SOLO con un oggetto JSON, senza altro testo, con queste chiavi:
"n": nome dell'evento (breve, come scritto sulla locandina, senza date),
"s": primo giorno in formato AAAA-MM-GG,
"e": ultimo giorno in formato AAAA-MM-GG se l'evento dura più giorni, altrimenti "",
"h": orari in italiano, es. "Dalle 21:00" o "Ore 20:30" (vuoto se non scritti),
"l": luogo (locale, piazza, via),
"z": comune della provincia di Avellino in cui si svolge,
"c": una categoria tra ${CAT.map(c => '"' + c + '"').join(", ")},
"p": prezzo in euro come numero (0 se gratis o ingresso libero, vuoto se non scritto),
"pt": note sul prezzo (es. "Ingresso 10 € con drink"),
"x": descrizione in italiano di 2-4 frasi con le informazioni della locandina (programma, artisti, DJ, chi organizza, telefono per info o prenotazioni). Non inventare niente che non sia scritto.
Oggi è ${oggi}: se la locandina non indica l'anno, usa la prima data futura (da oggi in poi).`;

function estraiJSON(r) {
  let v = r && (r.response ?? r.result?.response ?? r);
  if (v && typeof v === "object" && !Array.isArray(v) && ("n" in v || "s" in v)) return v;
  v = String(typeof v === "string" ? v : JSON.stringify(v ?? ""));
  const a = v.indexOf("{"), b = v.lastIndexOf("}");
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(v.slice(a, b + 1)); } catch { return null; }
}

const s = (v, n) => String(v ?? "").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").trim().slice(0, n);
const dataOk = d => /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(Date.parse(d + "T00:00:00Z"));
const piuAnno = d => (Number(d.slice(0, 4)) + 1) + d.slice(4);

function pulisci(o, oggi) {
  const ev = { n: s(o.n, 120), s: s(o.s, 10), e: s(o.e, 10), h: s(o.h, 200), l: s(o.l, 120), z: s(o.z, 60), pt: s(o.pt, 200), x: s(o.x, 1200) };
  ev.c = CAT.find(c => c.toLowerCase() === s(o.c, 40).toLowerCase()) || "Serate e feste";
  const p = s(o.p, 10).replace(",", ".").replace(/[^\d.]/g, "");
  ev.p = p !== "" && !isNaN(Number(p)) ? String(Number(p)) : "";
  if (!dataOk(ev.s)) ev.s = "";
  if (!dataOk(ev.e) || (ev.s && ev.e < ev.s)) ev.e = "";
  // anno sbagliato (data già passata da più di un giorno): sposta all'anno dopo
  const ieri = new Date(Date.parse(oggi + "T00:00:00Z") - 864e5).toISOString().slice(0, 10);
  for (let k = 0; k < 2 && ev.s && (ev.e || ev.s) < ieri; k++) { ev.s = piuAnno(ev.s); if (ev.e) ev.e = piuAnno(ev.e); }
  if (ev.e === ev.s) ev.e = "";
  return ev;
}

export async function leggiLocandina(f, env) {
  const j = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
  if (!env.AI) return j({ errore: "La lettura automatica non è attiva: manca il collegamento AI." }, 503);
  const img = f.get("img");
  if (!img || typeof img === "string") return j({ errore: "Manca l'immagine." }, 400);
  const buf = new Uint8Array(await img.arrayBuffer());
  if (buf.length > 1.5 * 1024 * 1024) return j({ errore: "Immagine troppo pesante." }, 400);
  let bin = ""; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
  const uri = "data:" + (img.type || "image/jpeg") + ";base64," + btoa(bin);
  const oggi = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Rome" });
  const sys = istruzioni(oggi), domanda = "Leggi questa locandina e rispondi solo con il JSON.";
  const tentativi = [
    () => env.AI.run(M1, { messages: [{ role: "system", content: sys }, { role: "user", content: [{ type: "text", text: domanda }, { type: "image_url", image_url: { url: uri } }] }], max_tokens: 1000, temperature: 0.1 }),
    async () => {
      const go = () => env.AI.run(M2, { messages: [{ role: "system", content: sys }, { role: "user", content: domanda }], image: uri, max_tokens: 1000, temperature: 0.1 });
      try { return await go(); } catch (x) {
        if (!/agree|licen|5016/i.test(String(x && x.message))) throw x;
        await env.AI.run(M2, { prompt: "agree" }); return go();
      }
    },
  ];
  let errore = "";
  for (const t of tentativi) {
    try { const o = estraiJSON(await t()); if (o) return j({ ok: true, ev: pulisci(o, oggi) }); errore = "risposta non leggibile"; }
    catch (x) { errore = String(x && x.message || x).slice(0, 200); }
  }
  return j({ errore: "Non sono riuscito a leggere la locandina (" + errore + "). Compila i campi a mano." }, 502);
}
