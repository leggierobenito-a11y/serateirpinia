import { aggiungiRubrica } from "./rubrica.js";
import { avvisaPannello } from "./diario.js";
import { avvisaProposta } from "./notifiche.js";
// POST /api/proposte: un organizzatore propone un evento. Resta in attesa finché non lo approvi da /admin.html.
// Serve un namespace KV collegato al progetto con il nome SERATE.
const CAT = ["Sagre", "Concerti", "DJ set", "Serate e feste", "Natale e mercatini", "Tradizioni e cultura"];
const MAX_IMG = 2.5 * 1024 * 1024;
const j = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const txt = (v, n) => String(v ?? "").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").trim().slice(0, n);
const dataOk = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s + "T00:00:00Z"));
const tipoImg = b => b[0] === 0xff && b[1] === 0xd8 ? "image/jpeg"
  : b[0] === 0x89 && b[1] === 0x50 ? "image/png"
  : b[0] === 0x52 && b[1] === 0x49 && b[8] === 0x57 && b[9] === 0x45 ? "image/webp" : "";

export async function onRequestPost({ request, env, ectx }) {
  if (!env.SERATE) return j({ errore: "Invio non ancora attivo." }, 503);
  let f;
  try { f = await request.formData(); } catch { return j({ errore: "Richiesta non valida." }, 400); }
  if (txt(f.get("sito"), 10)) return j({ ok: true }); // campo trappola per i bot

  const ip = request.headers.get("cf-connecting-ip") || "x";
  const rl = "rl:" + ip;
  const n = +(await env.SERATE.get(rl) || 0);
  if (n >= 5) return j({ errore: "Hai inviato troppe proposte di seguito. Riprova tra qualche minuto." }, 429);
  await env.SERATE.put(rl, String(n + 1), { expirationTtl: 600 });

  const ev = {
    n: txt(f.get("n"), 120), s: txt(f.get("s"), 10), e: txt(f.get("e"), 10), h: txt(f.get("h"), 200),
    l: txt(f.get("l"), 120), z: txt(f.get("z"), 60), c: txt(f.get("c"), 40), pt: txt(f.get("pt"), 200),
    x: txt(f.get("x"), 1200), contatto: txt(f.get("contatto"), 160),
  };
  const p = txt(f.get("p"), 8);
  if (p !== "" && /^\d{1,5}(\.\d{1,2})?$/.test(p)) ev.p = Number(p);
  if (!ev.n || !ev.l || !ev.z || !ev.contatto || !dataOk(ev.s)) return j({ errore: "Compila titolo, data, luogo, paese e un contatto." }, 400);
  if (ev.e && (!dataOk(ev.e) || ev.e < ev.s)) return j({ errore: "La data di fine non è valida." }, 400);
  if (ev.e === ev.s) ev.e = "";
  if (!CAT.includes(ev.c)) ev.c = "Serate e feste";

  const img = f.get("locandina");
  if (!img || typeof img === "string") return j({ errore: "Manca la locandina." }, 400);
  const buf = new Uint8Array(await img.arrayBuffer());
  if (buf.length > MAX_IMG) return j({ errore: "La locandina è troppo pesante." }, 400);
  const tipo = tipoImg(buf);
  if (!tipo) return j({ errore: "La locandina deve essere un'immagine JPG, PNG o WebP." }, 400);
  const ar = Number(f.get("ar"));
  ev.ar = ar > 0.2 && ar < 3 ? Math.round(ar * 10000) / 10000 : 0.75;

  // miniatura fatta dal telefono (facoltativa): rende le pagine più leggere
  let mb = null;
  const mi = f.get("mini");
  if (mi && typeof mi !== "string") { const x = new Uint8Array(await mi.arrayBuffer()), t = tipoImg(x); if (t && x.length <= 400 * 1024) mb = { x, t }; }

  const id = Date.now().toString(36) + crypto.getRandomValues(new Uint32Array(2)).join("").slice(0, 10);
  ev.id = id; ev.creato = new Date().toISOString();
  await env.SERATE.put("img:" + id, buf, { metadata: { tipo } });
  if (mb) { await env.SERATE.put("imgmin:" + id, mb.x, { metadata: { tipo: mb.t } }); ev.mini = 1; }
  await env.SERATE.put("p:" + id, JSON.stringify(ev));
  await aggiungiRubrica(env, ev);
  await avvisaPannello(env, { proposta: ev.n || "nuovo evento" });
  // notifica sull'app del pannello: parte dopo la risposta, così chi invia l'evento non aspetta (e se non riesce, l'evento è già salvato)
  const avviso = avvisaProposta(env, ev).catch(e => console.log("avviso proposta", e && e.message));
  if (ectx) ectx.waitUntil(avviso); else await avviso;
  return j({ ok: true });
}
