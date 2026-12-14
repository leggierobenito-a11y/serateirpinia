// Banner pubblicitari del sito: due spazi ("vetrina" = locandina sponsor nel carosello, "lista" = card tra gli eventi).
// Senza sponsor mostrano «Aggiungi il tuo banner pubblicitario» e portano ai messaggi Instagram.
// Dati in KV ("banner" = impostazioni, "bimg:<spazio>" = immagine); viste e clic per giorno nel Durable Object.
export const SPAZI = ["vetrina", "lista"];
const j = (o, s = 200, h = {}) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json; charset=utf-8", ...h } });
const txt = (v, n) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, n);
const oggiRoma = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Rome" });
export async function storico(env) { try { return JSON.parse(await env.SERATE.get("bstorico") || "[]"); } catch { return []; } }
// quando uno sponsor finisce (tolto o sostituito) resta nello storico, per il report finale
async function archivia(env, s, b) {
  if (!b || !b.nome) return;
  const L = await storico(env), oggi = oggiRoma();
  L.unshift({ id: Date.now().toString(36), s, nome: b.nome, link: b.link || "", dal: b.dal || b.inizio || "", al: b.al && b.al < oggi ? b.al : oggi, fine: oggi });
  await env.SERATE.put("bstorico", JSON.stringify(L.slice(0, 200)));
}
export async function impostazioni(env) { try { return JSON.parse(await env.SERATE.get("banner") || "{}"); } catch { return {}; } }
// quello che vede il sito: solo gli sponsor attivi oggi
export async function bannerPubblici(env) {
  const B = await impostazioni(env), o = {}, d = oggiRoma();
  for (const s of SPAZI) { const b = B[s]; if (b && b.on && (!b.dal || b.dal <= d) && (!b.al || b.al >= d)) o[s] = { nome: b.nome || "", link: b.link || "", img: b.img ? "/api/banner/img/" + s + "?v=" + b.img : "", testo: b.testo || "" }; }
  return o;
}
const dobj = env => env.DIARIO.get(env.DIARIO.idFromName("sito"));
export async function bannerApi(request, env, p) {
  if (p.startsWith("/api/banner/img/")) {
    const s = p.slice(16); if (!SPAZI.includes(s)) return new Response("Non trovato", { status: 404 });
    const { value, metadata } = await env.SERATE.getWithMetadata("bimg:" + s, { type: "arrayBuffer" });
    if (!value) return new Response("Non trovato", { status: 404 });
    return new Response(value, { headers: { "content-type": (metadata && metadata.tipo) || "image/jpeg", "cache-control": "public, max-age=31536000, immutable" } });
  }
  if (request.method === "GET") return j(await bannerPubblici(env), 200, { "cache-control": "public, max-age=60" });
  if (request.method === "POST") { // vista o clic, una volta per visita (lo decide la pagina)
    let q; try { q = JSON.parse((await request.text()).slice(0, 300)); } catch { return new Response(null, { status: 204 }); }
    const s = txt(q.s, 20), a = q.a === "c" ? "c" : q.a === "v" ? "v" : "";
    if (/bot|crawl|spider|preview|lighthouse|headless/i.test(request.headers.get("user-agent") || "")) return new Response(null, { status: 204 });
    if (SPAZI.includes(s) && a && env.DIARIO) {
      const B = await impostazioni(env), b = B[s];
      try { await dobj(env).bannerConta(s, a, b && b.on && b.nome ? b.nome : "", oggiRoma()); } catch {}
    }
    return new Response(null, { status: 204 });
  }
  return new Response("Metodo non permesso", { status: 405 });
}
// pannello: salva le impostazioni di uno spazio (con l'immagine, se c'è)
const tipoImg = b => b[0] === 0xff && b[1] === 0xd8 ? "image/jpeg" : b[0] === 0x89 && b[1] === 0x50 ? "image/png" : b[0] === 0x52 && b[1] === 0x49 && b[8] === 0x57 && b[9] === 0x45 ? "image/webp" : "";
const dataOk = s => !s || /^\d{4}-\d{2}-\d{2}$/.test(s);
export async function bannerSalva(f, env) {
  const s = txt(f.get("spazio"), 20);
  if (!SPAZI.includes(s)) return j({ errore: "Spazio non valido." }, 400);
  const B = await impostazioni(env), b = B[s] || {};
  if (f.get("togli")) { await archivia(env, s, B[s]); delete B[s]; await env.SERATE.delete("bimg:" + s); await env.SERATE.put("banner", JSON.stringify(B)); return j({ ok: true, banner: B, bstorico: await storico(env) }); }
  let link = txt(f.get("link"), 300);
  if (link && !/^https?:\/\//i.test(link)) link = "https://" + link;
  const dal = txt(f.get("dal"), 10), al = txt(f.get("al"), 10);
  if (!dataOk(dal) || !dataOk(al) || (dal && al && al < dal)) return j({ errore: "Le date non sono valide." }, 400);
  const nuovoNome = txt(f.get("nome"), 80);
  if (b.nome && nuovoNome && nuovoNome !== b.nome) { await archivia(env, s, b); delete b.img; delete b.inizio; await env.SERATE.delete("bimg:" + s); }
  if (!b.inizio) b.inizio = oggiRoma();
  Object.assign(b, { nome: nuovoNome, link, testo: txt(f.get("testo"), 120), dal, al, on: !!f.get("on") });
  const img = f.get("img");
  if (img && typeof img !== "string" && img.size) {
    const x = new Uint8Array(await img.arrayBuffer()), t = tipoImg(x);
    if (!t) return j({ errore: "L'immagine deve essere JPG, PNG o WebP." }, 400);
    if (x.length > 3 * 1024 * 1024) return j({ errore: "L'immagine è troppo pesante (massimo 3 MB)." }, 400);
    await env.SERATE.put("bimg:" + s, x, { metadata: { tipo: t } }); b.img = Date.now().toString(36);
  }
  if (b.on && !b.nome) return j({ errore: "Scrivi il nome dello sponsor." }, 400);
  B[s] = b; await env.SERATE.put("banner", JSON.stringify(B));
  return j({ ok: true, banner: B, bstorico: await storico(env) });
}
export async function bannerStat(env) { try { return env.DIARIO ? await dobj(env).bannerStat() : []; } catch { return []; } }
