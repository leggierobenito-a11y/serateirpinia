// /api/admin: solo per te. Serve la password impostata su Cloudflare come ADMIN_PASSWORD.
// GET: proposte in attesa ed eventi approvati. POST {azione, id, evento}: approva, rifiuta, rimuovi.
const CAT = ["Sagre", "Concerti", "DJ set", "Serate e feste", "Natale e mercatini", "Tradizioni e cultura"];
const j = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const txt = (v, n) => String(v ?? "").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").trim().slice(0, n);
const dataOk = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s + "T00:00:00Z"));

async function autorizzato(request, env) {
  const pw = env.ADMIN_PASSWORD || "";
  const dato = (request.headers.get("authorization") || "").replace(/^Bearer /, "");
  if (pw.length < 8 || !dato) return false;
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([pw, dato].map(s => crypto.subtle.digest("SHA-256", enc.encode(s))));
  const x = new Uint8Array(a), y = new Uint8Array(b);
  let d = 0; for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return d === 0;
}
const approvati = async env => JSON.parse(await env.SERATE.get("approvati") || "[]");
// ritocchi: locandine fissate in evidenza fino a una data (anche quelle scritte nel sito) e eventi nascosti (annullati).
export const ritocchi = async env => { try { const r = JSON.parse(await env.SERATE.get("ritocchi") || "{}"); return { fissati: r.fissati || {}, nascosti: r.nascosti || [], modifiche: r.modifiche || {} }; } catch { return { fissati: {}, nascosti: [], modifiche: {} }; } };
const imOk = s => /^[\w-]{1,80}$/.test(s);

export async function onRequest({ request, env }) {
  if (!env.SERATE) return j({ errore: "Manca il collegamento KV SERATE su Cloudflare." }, 503);
  if (!env.ADMIN_PASSWORD) return j({ errore: "Manca la password ADMIN_PASSWORD su Cloudflare." }, 503);
  if (!(await autorizzato(request, env))) {
    await new Promise(r => setTimeout(r, 800));
    return j({ errore: "Password sbagliata." }, 401);
  }
  if (request.method === "GET") {
    const proposte = [];
    let cursor;
    do {
      const r = await env.SERATE.list({ prefix: "p:", cursor });
      for (const k of r.keys) { const v = await env.SERATE.get(k.name); if (v) proposte.push(JSON.parse(v)); }
      cursor = r.list_complete ? null : r.cursor;
    } while (cursor);
    proposte.sort((a, b) => a.creato < b.creato ? -1 : 1);
    const stat = {};
    cursor = undefined;
    do {
      const r = await env.SERATE.list({ prefix: "st:", cursor });
      await Promise.all(r.keys.map(async k => { const v = await env.SERATE.get(k.name); if (v) stat[k.name.slice(3)] = JSON.parse(v); }));
      cursor = r.list_complete ? null : r.cursor;
    } while (cursor);
    // resoconti della ricerca automatica del mattino (file dati/ricerca.json, non pubblico)
    let ricerca = null;
    try { const r = await env.ASSETS.fetch(new Request(new URL("/dati/ricerca.json", request.url))); if (r.ok) ricerca = await r.json(); } catch {}
    return j({ proposte, approvati: await approvati(env), stat, ritocchi: await ritocchi(env), ricerca });
  }
  if (request.method !== "POST") return j({ errore: "Metodo non permesso." }, 405);

  if ((request.headers.get("content-type") || "").includes("multipart/form-data")) return aggiungi(request, env);
  let q; try { q = await request.json(); } catch { return j({ errore: "Richiesta non valida." }, 400); }
  // pulsante "Cerca nuovi eventi ora": avvia subito la ricerca automatica (routine di Claude Code)
  if (q.azione === "cerca") {
    if (!env.ROUTINE_TOKEN) return j({ errore: "Manca il codice ROUTINE_TOKEN su Cloudflare: segui le istruzioni per attivare il pulsante." }, 503);
    const ultima = Number(await env.SERATE.get("ricerca:ultima") || 0), ora = Date.now();
    if (ora - ultima < 15 * 60 * 1000) return j({ errore: "Una ricerca è già partita da meno di 15 minuti: aspetta il rapporto." }, 429);
    const id = env.ROUTINE_ID || "trig_01NqsChRVT7vqcM5dycnJUCx";
    let r;
    try {
      r = await fetch("https://api.anthropic.com/v1/claude_code/routines/" + encodeURIComponent(id) + "/fire", {
        method: "POST",
        headers: { authorization: "Bearer " + env.ROUTINE_TOKEN, "anthropic-version": "2023-06-01", "content-type": "application/json" },
        body: JSON.stringify({ text: "Ricerca avviata a mano dal pannello admin. Se oggi c'è già un rapporto in dati/ricerca.json, aggiungine uno nuovo in cima con anche il campo \"ora\" (HH:MM, ora italiana)." }),
      });
    } catch { return j({ errore: "Non riesco a contattare Claude: riprova tra poco." }, 502); }
    if (!r.ok) return j({ errore: r.status === 401 || r.status === 403 ? "Il codice ROUTINE_TOKEN non è valido: generane uno nuovo." : "La ricerca non è partita (errore " + r.status + "): riprova tra poco." }, 502);
    await env.SERATE.put("ricerca:ultima", String(ora), { expirationTtl: 3600 });
    return j({ ok: true });
  }
  if (["fissa", "sfissa", "nascondi", "mostra", "modsito", "ripristina"].includes(q.azione)) {
    const im = txt(q.im, 80);
    if (!imOk(im)) return j({ errore: "Evento non valido." }, 400);
    const r = await ritocchi(env);
    if (q.azione === "fissa") {
      const tf = txt(q.tf, 10);
      if (!dataOk(tf)) return j({ errore: "Scegli fino a che giorno resta fissata." }, 400);
      r.fissati[im] = tf;
    }
    if (q.azione === "sfissa") delete r.fissati[im];
    // modifica di un evento scritto nel sito: si salvano solo i campi nuovi (null = campo tolto)
    if (q.azione === "modsito") {
      const m = q.evento || {}, mod = {
        n: txt(m.n, 120), s: txt(m.s, 10), e: txt(m.e, 10), h: txt(m.h, 200), l: txt(m.l, 120), z: txt(m.z, 60),
        c: CAT.includes(m.c) ? m.c : "Serate e feste", pt: txt(m.pt, 200), x: txt(m.x, 1200),
      };
      const p = txt(m.p, 8);
      mod.p = p !== "" && /^\d{1,5}(\.\d{1,2})?$/.test(p) ? Number(p) : null;
      if (!mod.n || !mod.l || !mod.z || !dataOk(mod.s)) return j({ errore: "Servono almeno titolo, data, luogo e paese." }, 400);
      if (mod.e && (!dataOk(mod.e) || mod.e < mod.s)) return j({ errore: "La data di fine non è valida." }, 400);
      if (mod.e === mod.s) mod.e = "";
      for (const k of ["e", "h", "pt", "x"]) if (!mod[k]) mod[k] = null;
      r.modifiche[im] = mod;
      const k = Object.keys(r.modifiche); for (const x of k.slice(0, Math.max(0, k.length - 300))) delete r.modifiche[x];
    }
    if (q.azione === "ripristina") delete r.modifiche[im];
    if (q.azione === "nascondi" && !r.nascosti.includes(im)) r.nascosti.push(im);
    if (q.azione === "mostra") r.nascosti = r.nascosti.filter(x => x !== im);
    const oggi = new Date().toISOString().slice(0, 10);
    for (const k in r.fissati) if (r.fissati[k] < oggi) delete r.fissati[k];
    r.nascosti = r.nascosti.slice(-200);
    await env.SERATE.put("ritocchi", JSON.stringify(r));
    return j({ ok: true });
  }
  const id = txt(q.id, 40);
  if (!/^[a-z0-9]{6,40}$/.test(id)) return j({ errore: "Evento non valido." }, 400);

  if (q.azione === "rifiuta") {
    await env.SERATE.delete("p:" + id); await env.SERATE.delete("img:" + id);
    return j({ ok: true });
  }
  if (q.azione === "rimuovi") {
    const L = (await approvati(env)).filter(e => e.id !== id);
    await env.SERATE.put("approvati", JSON.stringify(L)); await env.SERATE.delete("img:" + id);
    return j({ ok: true });
  }
  if (q.azione === "approva" || q.azione === "modifica") {
    const L0 = await approvati(env);
    const orig = q.azione === "modifica" ? L0.find(e => e.id === id) : JSON.parse(await env.SERATE.get("p:" + id) || "null");
    if (!orig) return j({ errore: q.azione === "modifica" ? "Evento non trovato." : "Proposta non trovata: forse è già stata gestita." }, 404);
    const m = q.evento || {};
    const ev = {
      id, s: txt(m.s, 10), e: txt(m.e, 10), h: txt(m.h, 200), n: txt(m.n, 120), l: txt(m.l, 120), z: txt(m.z, 60),
      c: CAT.includes(m.c) ? m.c : "Serate e feste", pt: txt(m.pt, 200), x: txt(m.x, 1200),
      im: "u" + id, src: "/api/locandina/" + id, ar: orig.ar || 0.75,
    };
    const p = txt(m.p, 8);
    if (p !== "" && /^\d{1,5}(\.\d{1,2})?$/.test(p)) ev.p = Number(p);
    if (m.top) ev.top = 1;
    if (!ev.n || !ev.l || !ev.z || !dataOk(ev.s)) return j({ errore: "Servono almeno titolo, data, luogo e paese." }, 400);
    if (ev.e && (!dataOk(ev.e) || ev.e < ev.s)) return j({ errore: "La data di fine non è valida." }, 400);
    for (const k of ["e", "h", "pt", "x"]) if (!ev[k]) delete ev[k];
    if (ev.e === ev.s) delete ev.e;
    const L = L0.filter(e => e.id !== id);
    const oggi = new Date().toISOString().slice(0, 10);
    const vivi = L.filter(e => (e.e || e.s) >= oggi), vecchi = L.filter(e => (e.e || e.s) < oggi);
    vivi.push(ev);
    await env.SERATE.put("approvati", JSON.stringify(vivi));
    await env.SERATE.delete("p:" + id);
    for (const v of vecchi) await env.SERATE.delete("img:" + v.id);
    return j({ ok: true });
  }
  return j({ errore: "Azione sconosciuta." }, 400);
}

// Aggiungi un evento direttamente da /admin.html (con la locandina), senza passare dalle proposte.
const tipoImg = b => b[0] === 0xff && b[1] === 0xd8 ? "image/jpeg"
  : b[0] === 0x89 && b[1] === 0x50 ? "image/png"
  : b[0] === 0x52 && b[1] === 0x49 && b[8] === 0x57 && b[9] === 0x45 ? "image/webp" : "";
async function aggiungi(request, env) {
  let f; try { f = await request.formData(); } catch { return j({ errore: "Richiesta non valida." }, 400); }
  const id = Date.now().toString(36) + crypto.getRandomValues(new Uint32Array(2)).join("").slice(0, 10);
  const ev = {
    id, s: txt(f.get("s"), 10), e: txt(f.get("e"), 10), h: txt(f.get("h"), 200), n: txt(f.get("n"), 120), l: txt(f.get("l"), 120), z: txt(f.get("z"), 60),
    c: CAT.includes(f.get("c")) ? f.get("c") : "Serate e feste", pt: txt(f.get("pt"), 200), x: txt(f.get("x"), 1200),
    im: "u" + id, src: "/api/locandina/" + id,
  };
  const p = txt(f.get("p"), 8).replace(",", ".");
  if (p !== "" && /^\d{1,5}(\.\d{1,2})?$/.test(p)) ev.p = Number(p);
  if (f.get("top")) ev.top = 1;
  if (!ev.n || !ev.l || !ev.z || !dataOk(ev.s)) return j({ errore: "Servono almeno titolo, data, luogo e paese." }, 400);
  if (ev.e && (!dataOk(ev.e) || ev.e < ev.s)) return j({ errore: "La data di fine non è valida." }, 400);
  for (const k of ["e", "h", "pt", "x"]) if (!ev[k]) delete ev[k];
  if (ev.e === ev.s) delete ev.e;
  const img = f.get("locandina");
  if (!img || typeof img === "string") return j({ errore: "Manca la locandina." }, 400);
  const buf = new Uint8Array(await img.arrayBuffer());
  if (buf.length > 4 * 1024 * 1024) return j({ errore: "La locandina è troppo pesante." }, 400);
  const tipo = tipoImg(buf);
  if (!tipo) return j({ errore: "La locandina deve essere un'immagine JPG, PNG o WebP." }, 400);
  const ar = Number(f.get("ar"));
  ev.ar = ar > 0.2 && ar < 3 ? Math.round(ar * 10000) / 10000 : 0.75;
  await env.SERATE.put("img:" + id, buf, { metadata: { tipo } });
  const oggi = new Date().toISOString().slice(0, 10);
  const L = (await approvati(env)).filter(e => (e.e || e.s) >= oggi);
  L.push(ev);
  await env.SERATE.put("approvati", JSON.stringify(L));
  return j({ ok: true });
}
