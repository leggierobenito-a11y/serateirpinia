// API delle notifiche push.
// Dal sito:  GET /api/push/chiave · POST /api/push/iscrivi {sub, v, app, disp} · POST /api/push/togli {ep}
//            POST /api/push/evento {n, tipo: "vista"|"aperta", ep} (lo manda il service worker)
// Dal pannello (con la password): GET /api/admin/push (numeri) · POST /api/admin/push {azione: "invia"|"prova"|"auto"|"anteprima"|"iscrivi"}
import { autorizzato } from "./admin.js";
import { eventiWeekend } from "./dinamiche.js";

const j = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const dobj = env => env.DIARIO.get(env.DIARIO.idFromName("sito"));
const T = (s, n) => String(s ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);
const epOk = s => { try { const u = new URL(s); return u.protocol === "https:" && s.length < 1000; } catch { return false; } };
const b64ok = (s, a, b) => typeof s === "string" && /^[\w-]+$/.test(s) && s.length >= a && s.length <= b;
const disp = ua => /iPad/.test(ua) ? "iPad" : /iPhone/.test(ua) ? "iPhone" : /Android/.test(ua) ? "Android" : /Macintosh/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : "Altro";
async function corpo(request) { try { return JSON.parse((await request.text()).slice(0, 5000)); } catch { return null; } }

async function iscrivi(env, q, ua, adm) {
  const s = q && q.sub, k = s && s.keys;
  if (!s || !epOk(s.endpoint) || !k || !b64ok(k.p256dh, 80, 100) || !b64ok(k.auth, 16, 30)) return j({ errore: "Iscrizione non valida" }, 400);
  return j(await dobj(env).pushIscrivi({ ep: s.endpoint, p256dh: k.p256dh, auth: k.auth, v: T(q.v, 40), disp: disp(ua), app: !!q.app, adm }));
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

// controllo orario (cron ogni ora): il venerdì all'ora scelta parte il programma del weekend
export async function automatiche(env) {
  if (!env.DIARIO) return;
  const o = dobj(env), A = await o.pushAuto();
  const adesso = new Date(), oggi = adesso.toLocaleDateString("sv-SE", { timeZone: "Europe/Rome" });
  const dow = new Date(oggi + "T12:00:00Z").getUTCDay(), ora = +adesso.toLocaleString("en-GB", { timeZone: "Europe/Rome", hour: "2-digit", hourCycle: "h23" });
  if (A.weekend && dow === 5 && ora >= (A.ora || 17) && ora <= 22 && A.ultimo !== oggi) {
    await o.pushAuto({ ultimo: oggi });
    const m = await messaggioWeekend(env);
    if (m) await o.pushInvia(m);
  }
}

export async function pushApi(request, env, p) {
  if (!env.DIARIO) return j({ errore: "Non disponibile" }, 503);
  const m = request.method, ua = request.headers.get("user-agent") || "";
  if (p === "/api/push/chiave" && m === "GET") return j({ k: await dobj(env).pushPub() });
  if (p === "/api/push/iscrivi" && m === "POST") return iscrivi(env, await corpo(request), ua, false);
  if (p === "/api/push/togli" && m === "POST") { const q = await corpo(request); if (q && epOk(q.ep)) await dobj(env).pushTogli(q.ep, "disattivate dalla persona"); return j({ ok: true }); }
  if (p === "/api/push/evento" && m === "POST") { const q = await corpo(request); if (q) await dobj(env).pushEvento(q.n, q.tipo, epOk(q.ep) ? q.ep : ""); return j({ ok: true }); }
  if (p === "/api/admin/push") {
    if (!(await autorizzato(request, env))) return j({ errore: "Password sbagliata" }, 401);
    const o = dobj(env);
    if (m === "GET") return j({ stat: await o.pushStat(), weekend: await messaggioWeekend(env).catch(() => null) });
    const q = await corpo(request) || {};
    if (q.azione === "iscrivi") return iscrivi(env, q, ua, true);
    if (q.azione === "auto") { const n = {}; if (typeof q.weekend === "boolean") n.weekend = q.weekend; if (q.ora >= 8 && q.ora <= 22) n.ora = +q.ora; return j({ ok: true, auto: await o.pushAuto(n) }); }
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
