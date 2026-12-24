import { leggiRubrica, unisci, salvaRubrica } from "./rubrica.js";
import { leggiDiario, leggiMese, biglietto, vetrinaUnisci, statPannello } from "./diario.js";
import { leggiApprovati, correzioni, corretto } from "./approvati.js";
import { leggiLocandina } from "./leggi.js";
import { impostazioni, bannerSalva, bannerStat, storico } from "./banner.js";
// /api/admin: solo per te. Serve la password impostata su Cloudflare come ADMIN_PASSWORD.
// GET: proposte in attesa ed eventi approvati. POST {azione, id, evento}: approva, rifiuta, rimuovi.
const CAT = ["Sagre", "Concerti", "DJ set", "Serate e feste", "Natale e mercatini", "Tradizioni e cultura"];
const j = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const txt = (v, n) => String(v ?? "").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").trim().slice(0, n);
const dataOk = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s + "T00:00:00Z"));
const LUNGA = 6000; // descrizione più lunga che si può salvare: i programmi di Natale di un paese arrivano a 3000 caratteri
// giorni precisi di un evento che non c'è tutti i giorni (es. 24, 27 e 28 dicembre): coppie [primo, ultimo].
// Accettando o modificando dal pannello restano quelli di prima, se le date non sono state cambiate.
const giorniOk = r => Array.isArray(r) && r.length > 0 && r.length <= 60 && r.every(x => Array.isArray(x) && x.length === 2 && dataOk(x[0]) && dataOk(x[1]) && x[0] <= x[1]);
const tieniGiorni = (ev, da) => { if (giorniOk(da.r) && ev.s === da.s && (ev.e || ev.s) === (da.e || da.s)) ev.r = da.r; };

import { datiIG } from "./instagram.js";
export async function autorizzato(request, env) {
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
// ritocchi: locandine fissate in evidenza fino a una data (anche quelle scritte nel sito), eventi nascosti (annullati)
// ed eventi scritti nel sito tolti dal pannello ("tolti": sono anche tra i nascosti, così spariscono ovunque;
// la ricerca del mattino li cancella poi dal sito).
// per il sito: i ritocchi del pannello più le locandine fissate dal repository (dati/correzioni.json, campo "fissati")
export const ritocchiSito = async env => {
  const r = await ritocchi(env);
  try { const x = await env.ASSETS.fetch(new Request("https://serateirpinia.it/dati/correzioni.json")); if (x.ok) { const K = await x.json(); const oggi = new Date().toISOString().slice(0, 10); for (const [im, tf] of Object.entries(K.fissati || {})) if (tf >= oggi && !r.tolti.includes(im)) r.fissati[im] = r.fissati[im] && r.fissati[im] > tf ? r.fissati[im] : tf; } } catch {}
  return r;
};
export const ritocchi = async env => { try { const r = JSON.parse(await env.SERATE.get("ritocchi") || "{}"); return { fissati: r.fissati || {}, nascosti: r.nascosti || [], modifiche: r.modifiche || {}, tolti: r.tolti || [] }; } catch { return { fissati: {}, nascosti: [], modifiche: {}, tolti: [] }; } };
const imOk = s => /^[\w-]{1,80}$/.test(s);
// Eventi trovati dalla ricerca del mattino (file dati/candidati.json, non pubblico): restano in attesa finché
// non li accetti o scarti dal pannello. Le decisioni stanno in KV ("decisi": {im: "ok" | "no"}).
const decisi = async env => { try { return JSON.parse(await env.SERATE.get("decisi") || "{}"); } catch { return {}; } };
async function tuttiCandidati(env, url) {
  try { const r = await env.ASSETS.fetch(new Request(new URL("/dati/candidati.json", url))); if (r.ok) return (await r.json()).candidati || []; } catch {}
  return [];
}
export async function candidati(env, url) {
  const D = await decisi(env), oggi = new Date().toISOString().slice(0, 10);
  return (await tuttiCandidati(env, url)).filter(c => c && c.im && !D[c.im] && (c.e || c.s) >= oggi);
}


// Archivio degli eventi finiti (per i report agli organizzatori): eventi del pannello (KV "archivio") + file dati/archivio.json.
const leggero = e => { const o = {}; for (const k of ["id","im","n","s","e","h","l","z","c","pt","src","mini"]) if (e[k] != null && e[k] !== "") o[k] = e[k]; if (e.x) o.x = String(e.x).slice(0, 300); return o; };
// nome, paese, categoria e data delle locandine uscite dall'archivio (che tiene gli ultimi 500 eventi): poche decine di byte l'una,
// restano per sempre e servono a leggere le statistiche dei mesi vecchi
async function nomiVecchi(env) { try { return JSON.parse(await env.SERATE.get("nomi") || "{}"); } catch { return {}; } }
async function archivia(env, vecchi) {
  if (!vecchi.length) return;
  let A = []; try { A = JSON.parse(await env.SERATE.get("archivio") || "[]"); } catch {}
  const gia = new Set(A.map(e => e.im));
  for (const v of vecchi) if (!gia.has(v.im)) A.push(leggero(v));
  const fuori = A.slice(0, -500);
  if (fuori.length) { const N = await nomiVecchi(env); for (const e of fuori) N[e.im] = [e.n || "", e.z || "", e.c || "", e.s || ""]; await env.SERATE.put("nomi", JSON.stringify(N)); }
  await env.SERATE.put("archivio", JSON.stringify(A.slice(-500)));
}
// divide gli eventi in ancora vivi e finiti (contando le correzioni: un evento allungato non sparisce prima) e archivia i finiti
async function pulisci(env, url, L) {
  const K = await correzioni(env, url), oggi = new Date().toISOString().slice(0, 10), vivi = [], vecchi = [];
  for (const e of L) { const c = corretto(e, K); ((c.e || c.s) >= oggi ? vivi : vecchi).push(e); }
  await archivia(env, vecchi.map(e => corretto(e, K)));
  return { vivi, vecchi };
}
async function archivio(env, url) {
  let A = []; try { A = JSON.parse(await env.SERATE.get("archivio") || "[]"); } catch {}
  try { const r = await env.ASSETS.fetch(new Request(new URL("/dati/archivio.json", url))); if (r.ok) A = A.concat(await r.json()); } catch {}
  // eventi del pannello già scaduti ma non ancora archiviati
  const oggi = new Date().toISOString().slice(0, 10);
  try { const K = await correzioni(env, url); for (const x of JSON.parse(await env.SERATE.get("approvati") || "[]")) { const e = corretto(x, K); if ((e.e || e.s) < oggi) A.push(leggero(e)); } } catch {}
  const v = new Set(); return A.filter(e => e && e.im && !v.has(e.im) && v.add(e.im));
}

export async function onRequest({ request, env }) {
  if (!env.SERATE) return j({ errore: "Manca il collegamento KV SERATE su Cloudflare." }, 503);
  if (!env.ADMIN_PASSWORD) return j({ errore: "Manca la password ADMIN_PASSWORD su Cloudflare." }, 503);
  if (!(await autorizzato(request, env))) {
    await new Promise(r => setTimeout(r, 800));
    return j({ errore: "Password sbagliata." }, 401);
  }
  if (request.method === "GET") {
    // diario in diretta di tutto quello che succede sul sito
    if (new URL(request.url).searchParams.has("diario")) return j(await leggiDiario(env, request.url));
    // statistiche mese per mese
    if (new URL(request.url).searchParams.has("mese")) {
      const [d, N] = await Promise.all([leggiMese(env, new URL(request.url).searchParams.get("mese")), nomiVecchi(env)]);
      d.nomi = {}; for (const im in d.loc || {}) if (N[im]) d.nomi[im] = N[im];
      return j(d);
    }
    // biglietto per collegarsi in diretta (WebSocket) senza mettere la password nell’indirizzo
    if (new URL(request.url).searchParams.has("biglietto")) return j({ b: await biglietto(env) });
    // aggiornamento in diretta del pannello (ogni 30 secondi): solo statistiche e numero di proposte, con poche letture
    if (new URL(request.url).searchParams.has("vivo")) {
      const stat = await statPannello(env);
      let np = null;
      if (new URL(request.url).searchParams.has("p")) { np = 0; let c2; do { const r = await env.SERATE.list({ prefix: "p:", cursor: c2 }); np += r.keys.length; c2 = r.list_complete ? null : r.cursor; } while (c2); }
      const nc = np == null ? null : (await candidati(env, request.url)).length;
      await vetrinaUnisci(env, stat);
      return j({ stat, proposte: np, candidati: nc, ora: Date.now(), bstat: await bannerStat(env) });
    }
    const proposte = [];
    let cursor;
    do {
      const r = await env.SERATE.list({ prefix: "p:", cursor });
      for (const k of r.keys) { const v = await env.SERATE.get(k.name); if (v) proposte.push(JSON.parse(v)); }
      cursor = r.list_complete ? null : r.cursor;
    } while (cursor);
    proposte.sort((a, b) => a.creato < b.creato ? -1 : 1);
    // rubrica degli organizzatori: ci entrano anche i contatti delle proposte ancora in attesa
    const rubrica = await leggiRubrica(env); let rcambio = false;
    for (const p of proposte) if (unisci(rubrica, p)) rcambio = true;
    if (rcambio) await salvaRubrica(env, rubrica);
    const stat = await statPannello(env);
    await vetrinaUnisci(env, stat);
    // resoconti della ricerca automatica del mattino (file dati/ricerca.json, non pubblico)
    let ricerca = null;
    try { const r = await env.ASSETS.fetch(new Request(new URL("/dati/ricerca.json", request.url))); if (r.ok) ricerca = await r.json(); } catch {}
    let igm = null; try { const r = await env.ASSETS.fetch(new Request(new URL("/dati/instagram.json", request.url))); if (r.ok) igm = await r.json(); } catch {}
    return j({ igm, rubrica, proposte, approvati: await leggiApprovati(env, request.url), stat, ritocchi: await ritocchi(env), ricerca, candidati: await candidati(env, request.url), bstorico: await storico(env), banner: await impostazioni(env), bstat: await bannerStat(env), ig: await datiIG(env), archivio: await archivio(env, request.url) });
  }
  if (request.method !== "POST") return j({ errore: "Metodo non permesso." }, 405);

  if ((request.headers.get("content-type") || "").includes("multipart/form-data")) return aggiungi(request, env);
  let q; try { q = await request.json(); } catch { return j({ errore: "Richiesta non valida." }, 400); }
  if (["fissa", "sfissa", "nascondi", "mostra", "modsito", "ripristina", "togli", "rimetti"].includes(q.azione)) {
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
        c: CAT.includes(m.c) ? m.c : "Serate e feste", pt: txt(m.pt, 200), x: txt(m.x, LUNGA),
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
    if (q.azione === "mostra") { r.nascosti = r.nascosti.filter(x => x !== im); r.tolti = r.tolti.filter(x => x !== im); }
    // «Togli» per un evento scritto nel sito: sparisce subito da tutte le pagine (come nascosto) e la ricerca del mattino lo cancella.
    if (q.azione === "togli") { if (!r.tolti.includes(im)) r.tolti.push(im); if (!r.nascosti.includes(im)) r.nascosti.push(im); delete r.fissati[im]; }
    if (q.azione === "rimetti") { r.tolti = r.tolti.filter(x => x !== im); r.nascosti = r.nascosti.filter(x => x !== im); }
    const oggi = new Date().toISOString().slice(0, 10);
    for (const k in r.fissati) if (r.fissati[k] < oggi) delete r.fissati[k];
    r.nascosti = r.nascosti.slice(-400);
    r.tolti = r.tolti.slice(-300);
    await env.SERATE.put("ritocchi", JSON.stringify(r));
    return j({ ok: true });
  }
  if (q.azione === "rubricaTogli" || q.azione === "rubricaNota") {
    const R = await leggiRubrica(env), r = R.find(x => x.k === String(q.k || ""));
    if (!r) return j({ errore: "Contatto non trovato." }, 404);
    if (q.azione === "rubricaTogli") R.splice(R.indexOf(r), 1); else r.nome = String(q.nome || "").trim().slice(0, 80);
    await salvaRubrica(env, R);
    return j({ ok: true });
  }
  const id = txt(q.id, 40);
  if (!/^[a-z0-9]{6,40}$/.test(id)) return j({ errore: "Evento non valido." }, 400);

  if (q.azione === "annulla") { // ripensamento dopo «Scarta»: l'evento torna da controllare
    const D = await decisi(env);
    if (D[id] === "no") { delete D[id]; await env.SERATE.put("decisi", JSON.stringify(D)); }
    return j({ ok: true });
  }
  if (q.azione === "scarta" || q.azione === "accetta") {
    const c = (await tuttiCandidati(env, request.url)).find(x => x.im === id);
    if (!c) return j({ errore: "Evento non trovato: forse è già passato." }, 404);
    const D = await decisi(env);
    if (q.azione === "accetta") {
      const m = q.evento || {};
      const ev = {
        id, s: txt(m.s, 10), e: txt(m.e, 10), h: txt(m.h, 200), n: txt(m.n, 120), l: txt(m.l, 120), z: txt(m.z, 60),
        c: CAT.includes(m.c) ? m.c : "Serate e feste", pt: txt(m.pt, 200), x: txt(m.x, LUNGA),
        im: id, src: "/locandine/" + id + ".webp", ar: c.ar || 0.75, fonte: txt(c.fonte, 400),
      };
      const p = txt(m.p, 8);
      if (p !== "" && /^\d{1,5}(\.\d{1,2})?$/.test(p)) ev.p = Number(p);
      if (m.top) ev.top = 1;
      if (!ev.n || !ev.l || !ev.z || !dataOk(ev.s)) return j({ errore: "Servono almeno titolo, data, luogo e paese." }, 400);
      if (ev.e && (!dataOk(ev.e) || ev.e < ev.s)) return j({ errore: "La data di fine non è valida." }, 400);
      for (const k of ["e", "h", "pt", "x", "fonte"]) if (!ev[k]) delete ev[k];
      if (ev.e === ev.s) delete ev.e;
      tieniGiorni(ev, c);
      const { vivi: L } = await pulisci(env, request.url, (await approvati(env)).filter(e => e.id !== id));
      L.push(ev);
      await env.SERATE.put("approvati", JSON.stringify(L));
    }
    D[id] = q.azione === "accetta" ? "ok" : "no";
    const k = Object.keys(D); for (const x of k.slice(0, Math.max(0, k.length - 1000))) delete D[x];
    await env.SERATE.put("decisi", JSON.stringify(D));
    return j({ ok: true });
  }
  if (q.azione === "rifiuta") {
    await env.SERATE.delete("p:" + id); await env.SERATE.delete("img:" + id); await env.SERATE.delete("imgmin:" + id);
    return j({ ok: true });
  }
  if (q.azione === "rimuovi") {
    const L = (await approvati(env)).filter(e => e.id !== id);
    await env.SERATE.put("approvati", JSON.stringify(L)); await env.SERATE.delete("img:" + id); await env.SERATE.delete("imgmin:" + id);
    return j({ ok: true });
  }
  if (q.azione === "approva" || q.azione === "modifica") {
    const L0 = await approvati(env);
    const orig = q.azione === "modifica" ? L0.find(e => e.id === id) : JSON.parse(await env.SERATE.get("p:" + id) || "null");
    if (!orig) return j({ errore: q.azione === "modifica" ? "Evento non trovato." : "Proposta non trovata: forse è già stata gestita." }, 404);
    const m = q.evento || {}, mod = q.azione === "modifica";
    const ev = {
      id, s: txt(m.s, 10), e: txt(m.e, 10), h: txt(m.h, 200), n: txt(m.n, 120), l: txt(m.l, 120), z: txt(m.z, 60),
      c: CAT.includes(m.c) ? m.c : "Serate e feste", pt: txt(m.pt, 200), x: txt(m.x, LUNGA),
      // modificando, la locandina resta la sua: quelle della ricerca del mattino stanno in /locandine/, non tra quelle inviate
      im: mod && orig.im || "u" + id, src: mod && orig.src || "/api/locandina/" + id, ar: orig.ar || 0.75,
    };
    const p = txt(m.p, 8);
    if (p !== "" && /^\d{1,5}(\.\d{1,2})?$/.test(p)) ev.p = Number(p);
    if (m.top) ev.top = 1;
    if (orig.mini) ev.mini = 1;
    if (!ev.n || !ev.l || !ev.z || !dataOk(ev.s)) return j({ errore: "Servono almeno titolo, data, luogo e paese." }, 400);
    if (ev.e && (!dataOk(ev.e) || ev.e < ev.s)) return j({ errore: "La data di fine non è valida." }, 400);
    for (const k of ["e", "h", "pt", "x"]) if (!ev[k]) delete ev[k];
    if (ev.e === ev.s) delete ev.e;
    if (mod) {
      tieniGiorni(ev, corretto(orig, await correzioni(env, request.url)));
      if (orig.fonte) ev.fonte = orig.fonte;
      ev.mano = new Date().toISOString().slice(0, 16); // da qui in poi le correzioni vecchie non coprono più quello che hai scritto tu
    }
    const { vivi, vecchi } = await pulisci(env, request.url, L0.filter(e => e.id !== id));
    vivi.push(ev);
    await env.SERATE.put("approvati", JSON.stringify(vivi));
    await env.SERATE.delete("p:" + id);
    for (const v of vecchi) { if (v.mini) await env.SERATE.delete("img:" + v.id); }
    return j({ ok: true });
  }
  return j({ errore: "Azione sconosciuta." }, 400);
}

// Aggiungi un evento direttamente da /admin.html (con la locandina), senza passare dalle proposte.
const tipoImg = b => b[0] === 0xff && b[1] === 0xd8 ? "image/jpeg"
  : b[0] === 0x89 && b[1] === 0x50 ? "image/png"
  : b[0] === 0x52 && b[1] === 0x49 && b[8] === 0x57 && b[9] === 0x45 ? "image/webp" : "";
// Miniatura (520 px) fatta dal pannello per gli eventi aggiunti prima che esistessero le miniature.
async function salvaMini(f, env) {
  const id = txt(f.get("id"), 40);
  if (!/^[a-z0-9]{6,40}$/.test(id)) return j({ errore: "Evento non valido." }, 400);
  const L = await approvati(env), ev = L.find(e => e.id === id);
  if (!ev || ev.src !== "/api/locandina/" + id) return j({ errore: "Evento non trovato." }, 404);
  const mi = f.get("mini");
  if (!mi || typeof mi === "string") return j({ errore: "Manca la miniatura." }, 400);
  const x = new Uint8Array(await mi.arrayBuffer()), t = tipoImg(x);
  if (!t || x.length > 400 * 1024) return j({ errore: "Miniatura non valida." }, 400);
  await env.SERATE.put("imgmin:" + id, x, { metadata: { tipo: t } });
  ev.mini = 1;
  await env.SERATE.put("approvati", JSON.stringify(L));
  return j({ ok: true });
}
async function aggiungi(request, env) {
  let f; try { f = await request.formData(); } catch { return j({ errore: "Richiesta non valida." }, 400); }
  if (txt(f.get("azione"), 10) === "mini") return salvaMini(f, env);
  if (txt(f.get("azione"), 10) === "leggi") return leggiLocandina(f, env);
  if (txt(f.get("azione"), 10) === "banner") return bannerSalva(f, env);
  const id = Date.now().toString(36) + crypto.getRandomValues(new Uint32Array(2)).join("").slice(0, 10);
  const ev = {
    id, s: txt(f.get("s"), 10), e: txt(f.get("e"), 10), h: txt(f.get("h"), 200), n: txt(f.get("n"), 120), l: txt(f.get("l"), 120), z: txt(f.get("z"), 60),
    c: CAT.includes(f.get("c")) ? f.get("c") : "Serate e feste", pt: txt(f.get("pt"), 200), x: txt(f.get("x"), LUNGA),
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
  const mi = f.get("mini");
  if (mi && typeof mi !== "string") { const x = new Uint8Array(await mi.arrayBuffer()), t = tipoImg(x); if (t && x.length <= 400 * 1024) { await env.SERATE.put("imgmin:" + id, x, { metadata: { tipo: t } }); ev.mini = 1; } }
  const { vivi: L } = await pulisci(env, request.url, await approvati(env));
  L.push(ev);
  await env.SERATE.put("approvati", JSON.stringify(L));
  return j({ ok: true });
}
