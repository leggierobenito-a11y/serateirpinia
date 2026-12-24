// API delle notifiche push.
// Dal sito:  GET /api/push/chiave · POST /api/push/iscrivi {sub, v, app, disp} · POST /api/push/togli {ep}
//            POST /api/push/evento {n, tipo: "vista"|"aperta", ep} (lo manda il service worker)
// Dal pannello (con la password): GET /api/admin/push (numeri) · POST /api/admin/push {azione: "invia"|"prova"|"auto"|"anteprima"|"iscrivi"}
//            e per gli avvisi a chi gestisce il sito: "avvisi" (accende questo telefono) · "avvisiVia" · "avvisiProva"
import { autorizzato, candidati } from "./admin.js";
import { correzioni } from "./approvati.js";
import { eventiWeekend, eventiOggi } from "./dinamiche.js";

const j = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const dobj = env => env.DIARIO.get(env.DIARIO.idFromName("sito"));
const T = (s, n) => String(s ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);
const epOk = s => { try { const u = new URL(s); return u.protocol === "https:" && s.length < 1000; } catch { return false; } };
const b64ok = (s, a, b) => typeof s === "string" && /^[\w-]+$/.test(s) && s.length >= a && s.length <= b;
const disp = ua => /iPad/.test(ua) ? "iPad" : /iPhone/.test(ua) ? "iPhone" : /Android/.test(ua) ? "Android" : /Macintosh/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : "Altro";
async function corpo(request) { try { return JSON.parse((await request.text()).slice(0, 5000)); } catch { return null; } }

// dati dell'iscrizione come li dà il browser, controllati (null = non validi)
const iscrizione = q => { const s = q && q.sub, k = s && s.keys; return s && epOk(s.endpoint) && k && b64ok(k.p256dh, 80, 100) && b64ok(k.auth, 16, 30) ? { ep: s.endpoint, p256dh: k.p256dh, auth: k.auth } : null; };
async function iscrivi(env, q, ua, adm) {
  const s = iscrizione(q); if (!s) return j({ errore: "Iscrizione non valida" }, 400);
  return j(await dobj(env).pushIscrivi({ ...s, v: T(q.v, 40), disp: disp(ua), app: !!q.app, adm }));
}

// ===== avviso a chi gestisce il sito: un organizzatore ha appena inviato un evento da approvare =====
const dataIt = (g, o) => new Date(g + "T12:00:00Z").toLocaleDateString("it-IT", { timeZone: "Europe/Rome", day: "numeric", month: "long", ...o });
export async function avvisaProposta(env, ev) {
  if (!env.DIARIO) return;
  // quante ne aspettano in tutto, questa compresa: serve al testo e al numero sull'icona del pannello
  const K = new Set(["p:" + ev.id]);
  try { let cursor; do { const r = await env.SERATE.list({ prefix: "p:", cursor }); for (const k of r.keys) K.add(k.name); cursor = r.list_complete ? null : r.cursor; } while (cursor); } catch (e) {}
  const nome = ev.n.length > 90 ? ev.n.slice(0, 88).trim() + "…" : ev.n;
  const quando = ev.e ? "dal " + dataIt(ev.s) + " al " + dataIt(ev.e) : dataIt(ev.s, { weekday: "long" });
  await dobj(env).admManda({ k: "prop-" + ev.id, corpo: {
    t: "📥 Nuovo evento da approvare", b: nome + "\n" + ev.z + ", " + quando + (K.size > 1 ? " · in attesa ce ne sono " + K.size : ""),
    u: "/admin?vai=prop&p=" + ev.id, g: "prop-" + ev.id, n: K.size } });
}

// la ricerca del mattino ha messo eventi nuovi in attesa: un avviso solo per tutti. Si guarda ogni ora, di giorno; in KV ("candvisti")
// restano i codici già segnalati e si scrive solo quando cambia qualcosa. La prima volta segna quelli che ci sono già, senza avvisare.
export async function avvisaRicerca(env) {
  if (!env.DIARIO) return;
  const { ora } = romaOra(); if (ora < 7 || ora > 21) return;
  const url = "https://serateirpinia.it/", via = new Set((await correzioni(env, url)).togli || []);
  const L = (await candidati(env, url)).filter(c => c.n && !via.has(c.im)); if (!L.length) return;
  const prima = await env.SERATE.get("candvisti"), V = new Set(JSON.parse(prima || "[]")), N = L.filter(c => !V.has(c.im));
  if (!N.length) return;
  if (prima !== null) {
    const oggi = romaOra().oggi, stasera = N.filter(c => c.r ? c.r.some(([a, b]) => a <= oggi && oggi <= b) : c.s <= oggi).length;
    const nomi = N.slice(0, 3).map(c => (c.n.length > 48 ? c.n.slice(0, 46).trim() + "…" : c.n) + " (" + c.z + ")");
    await dobj(env).admManda({ k: "ricerca-" + N[0].im, corpo: {
      t: N.length === 1 ? "🔎 La ricerca ha trovato un evento da approvare" : "🔎 La ricerca ha trovato " + N.length + " eventi da approvare",
      b: nomi.join("\n") + (N.length === 4 ? "\ne un altro" : N.length > 4 ? "\ne altri " + (N.length - 3) : "") + (stasera ? "\n⏰ " + (stasera === 1 ? "1 è già oggi" : stasera + " sono già oggi") : ""),
      u: "/admin?vai=prop", g: "ricerca" } });
  }
  await env.SERATE.put("candvisti", JSON.stringify(L.map(c => c.im)));
}

// testo della notifica automatica del weekend
const GG = ["domenica", "lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato"];
export async function messaggioWeekend(env) {
  const W = await eventiWeekend(env), L = W.eventi;
  if (!L.length) return null;
  const nomi = L.slice(0, 3).map(e => e.n.length > 38 ? e.n.slice(0, 36) + "…" : e.n);
  const paesi = new Set(L.map(e => e.z)).size;
  return {
    tipo: "weekend",
    titolo: "🎉 Il weekend in Irpinia: " + L.length + (L.length === 1 ? " evento" : " eventi"),
    testo: nomi.join(" · ") + (L.length > 3 ? " e altri " + (L.length - 3) : "") + ". In " + paesi + (paesi === 1 ? " paese" : " paesi") + ": tocca per vederli tutti 👉",
    url: "/weekend",
    img: L[0].img,
    da: W.a, a: W.b, quanti: L.length,
  };
}

export async function messaggioStasera(env) {
  const L = (await eventiOggi(env)).eventi;
  if (!L.length) return null;
  const nomi = L.slice(0, 3).map(e => e.n.length > 38 ? e.n.slice(0, 36) + "…" : e.n);
  return { tipo: "stasera", titolo: "🌙 Stasera in Irpinia: " + L.length + (L.length === 1 ? " evento" : " eventi"), testo: nomi.join(" · ") + (L.length > 3 ? " e altri " + (L.length - 3) : "") + ". Tocca per vederli 👉", url: "/stasera", img: L[0].img, quanti: L.length };
}
// contenuto di una regola automatica (null = niente da mandare, per esempio weekend senza eventi)
export async function contenutoRegola(env, r) {
  let m = null;
  if (r.tipo === "weekend") m = await messaggioWeekend(env);
  else if (r.tipo === "stasera") m = await messaggioStasera(env);
  else m = { tipo: "auto", titolo: r.titolo, testo: r.testo, url: r.url || "/", img: r.img && r.img !== "auto" ? r.img : "" };
  if (!m || !m.titolo) return null;
  if (r.tipo !== "libera") { if (r.titolo) m.titolo = r.titolo; if (r.testo) m.testo = r.testo; if (r.url) m.url = r.url; if (!r.img) m.img = ""; }
  m.tipo = r.tipo === "libera" ? "auto" : r.tipo;
  return m;
}
const romaOra = () => { const d = new Date(); return { oggi: d.toLocaleDateString("sv-SE", { timeZone: "Europe/Rome" }), ora: +d.toLocaleString("en-GB", { timeZone: "Europe/Rome", hour: "2-digit", hourCycle: "h23" }) }; };
// controllo orario (cron ogni ora, al minuto 7): manda le regole automatiche arrivate al loro momento
export async function automatiche(env) {
  if (!env.DIARIO) return;
  const o = dobj(env), R = await o.pushRegole(), { oggi, ora } = romaOra();
  const gs = (new Date(oggi + "T12:00:00Z").getUTCDay() + 6) % 7; // 0 = lunedì
  let cambiato = false;
  for (const r of R) {
    if (!r.attiva || r.ultimo === oggi || ora < r.ora || ora > r.ora + 2) continue;
    if (r.rip === "una" ? r.data !== oggi : !(r.giorni || []).includes(gs)) continue;
    r.ultimo = oggi; if (r.rip === "una") r.attiva = false; cambiato = true;
    try { const m = await contenutoRegola(env, r); if (m) await o.pushInvia(m); } catch (e) { console.log("regola", r.id, e && e.message); }
  }
  if (cambiato) await o.pushRegole(R);
}

export async function pushApi(request, env, p) {
  if (!env.DIARIO) return j({ errore: "Non disponibile" }, 503);
  const m = request.method, ua = request.headers.get("user-agent") || "";
  if (p === "/api/push/chiave" && m === "GET") { try { return j({ k: await dobj(env).pushPub() }); } catch (e) { return j({ errore: "diario: " + String(e && e.message || e).slice(0, 300) }, 503); } }
  if (p === "/api/push/iscrivi" && m === "POST") return iscrivi(env, await corpo(request), ua, false);
  if (p === "/api/push/togli" && m === "POST") { const q = await corpo(request); if (q && epOk(q.ep)) await dobj(env).pushTogli(q.ep, "disattivate dalla persona"); return j({ ok: true }); }
  if (p === "/api/push/evento" && m === "POST") { const q = await corpo(request); if (q) await dobj(env).pushEvento(q.n, q.tipo, epOk(q.ep) ? q.ep : ""); return j({ ok: true }); }
  if (p === "/api/admin/push") {
    if (!(await autorizzato(request, env))) return j({ errore: "Password sbagliata" }, 401);
    const o = dobj(env);
    if (m === "GET") {
      const stat = await o.pushStat(), ant = {};
      for (const r of stat.regole) ant[r.id] = await contenutoRegola(env, r).catch(() => null);
      let prefs = {}; try { prefs = JSON.parse((env.SERATE && await env.SERATE.get("admin:prefs")) || "{}"); } catch {}
      return j({ prefs, stat, weekend: await messaggioWeekend(env).catch(() => null), stasera: await messaggioStasera(env).catch(() => null), anteprime: ant });
    }
    const q = await corpo(request) || {};
    if (q.azione === "iscrivi") return iscrivi(env, q, ua, true);
    if (q.azione === "avvisi") {
      const s = iscrizione(q); if (!s) return j({ errore: "Iscrizione non valida" }, 400);
      return j(await o.admIscrivi({ ...s, disp: disp(ua), app: !!q.app, auto: !!q.auto, rifatta: !!q.rifatta, era: /^[0-9a-f]{24}$/.test(q.era || "") ? q.era : "" }));
    }
    if (q.azione === "avvisiVia") return j(await o.admVia(q.id));
    if (q.azione === "avvisiProva") {
      const r = await o.admManda({ uno: T(q.id, 80), k: "prova-" + Date.now().toString(36), corpo: { t: q.primo ? "🔔 Avvisi accesi" : "🔔 Prova degli avvisi", b: q.primo ? "Da adesso ti scrivo qui appena arriva un evento da approvare. Tocca per aprire le Proposte." : "Funziona: gli avvisi del pannello arrivano qui. Tocca per aprire le Proposte.", u: "/admin?vai=prop", g: "prova" } });
      return j(r.ok ? r : { ok: false, errore: "Questo dispositivo non riceve più gli avvisi: riaccendili." });
    }
    if (q.azione === "provaSi") return j(await o.pushProva(q.id, !!q.on));
    if (q.azione === "rimuovi") return j(await o.pushRimuovi(q.id));
    if (q.azione === "pref" && ["rep", "home", "repo"].includes(q.k) && env.SERATE) {
      let P = {}; try { P = JSON.parse((await env.SERATE.get("admin:prefs")) || "{}"); } catch {}
      P[q.k] = q.v; const t = JSON.stringify(P); if (t.length > 200000) return j({ errore: "Troppo grande" }, 400);
      await env.SERATE.put("admin:prefs", t); return j({ ok: true });
    }
    if (q.azione === "provaUno") { const m = (await messaggioWeekend(env).catch(() => null)) || { titolo: "🔔 Prova di Serate Irpinia", testo: "Se leggi questo messaggio le notifiche funzionano ✓", url: "/" }; return j(await o.pushInvia(Object.assign({}, m, { uno: String(q.id).slice(0, 80) }))); }
    if (q.azione === "auto") { const n = {}; if (typeof q.weekend === "boolean") n.weekend = q.weekend; if (q.ora >= 8 && q.ora <= 22) n.ora = +q.ora; return j({ ok: true, auto: await o.pushAuto(n) }); }
    if (q.azione === "regola") {
      const x = q.regola || {}, R = await o.pushRegole();
      const r = { id: /^[\w-]{1,30}$/.test(x.id || "") ? x.id : "r" + Date.now().toString(36), tipo: ["weekend", "stasera", "libera"].includes(x.tipo) ? x.tipo : "libera",
        rip: x.rip === "una" ? "una" : "settimana", giorni: Array.isArray(x.giorni) ? [...new Set(x.giorni.map(Number).filter(g => g >= 0 && g <= 6))].sort() : [],
        data: /^\d{4}-\d{2}-\d{2}$/.test(x.data || "") ? x.data : "", ora: Math.min(22, Math.max(8, +x.ora || 17)), attiva: x.attiva !== false,
        titolo: T(x.titolo, 80), testo: T(x.testo, 220), url: /^\/(?!\/)/.test(x.url || "") ? T(x.url, 300) : "/", img: x.img === "auto" ? "auto" : (/^\/(locandine|api\/locandina|api\/banner)\//.test(x.img || "") ? T(x.img, 300) : "") };
      if (r.tipo === "libera" && !r.titolo) return j({ errore: "Scrivi il titolo della notifica" }, 400);
      if (r.rip === "settimana" && !r.giorni.length) return j({ errore: "Scegli almeno un giorno" }, 400);
      if (r.rip === "una" && !r.data) return j({ errore: "Scegli la data" }, 400);
      const i = R.findIndex(z => z.id === r.id); if (i >= 0) { r.ultimo = (r.rip === "una" && R[i].data !== r.data) ? "" : R[i].ultimo || ""; R[i] = r; } else { r.ultimo = ""; R.push(r); }
      return j({ ok: true, regole: await o.pushRegole(R.slice(0, 30)) });
    }
    if (q.azione === "regolaVia") { const R = (await o.pushRegole()).filter(z => z.id !== q.id); return j({ ok: true, regole: await o.pushRegole(R) }); }
    if (q.azione === "regolaOra") { const r = (await o.pushRegole()).find(z => z.id === q.id); if (!r) return j({ errore: "Non trovata" }, 404); const m = await contenutoRegola(env, r); if (!m) return j({ errore: "In questo momento non c’è niente da mandare (nessun evento)." }, 400); return j(await o.pushInvia(Object.assign(m, { prova: !!q.prova }))); }
    if (q.azione === "invia" || q.azione === "prova") {
      const titolo = T(q.titolo, 80), testo = T(q.testo, 220);
      if (!titolo) return j({ errore: "Scrivi il titolo della notifica" }, 400);
      let url = T(q.url, 300); if (!/^\/(?!\/)/.test(url)) url = "/";
      let img = T(q.img, 300); if (img && !/^\/(locandine|api\/locandina|api\/banner)\//.test(img)) img = "";
      return j(await o.pushInvia({ titolo, testo, url, img, tipo: q.tipo === "weekend" ? "weekend" : "manuale", prova: q.azione === "prova" }));
    }
    return j({ errore: "Azione sconosciuta" }, 400);
  }
  return j({ errore: "Non trovato" }, 404);
}
