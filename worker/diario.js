// Diario in diretta: ogni azione delle persone sul sito (pagine, pulsanti, ricerche, filtri, locandine, mappa).
// Anonimo: nessun IP, nessun nome; solo un codice a caso per visitatore, il tipo di dispositivo e la città approssimativa.
// Vive in un Durable Object con SQLite (piano gratuito di Cloudflare). Si tengono gli ultimi 45 giorni.
import { DurableObject } from "cloudflare:workers";

const GIORNI = 45;
const T = s => String(s ?? "").replace(/[\u0000-\u001f]/g, " ").trim();

export class Diario extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS log(
      id INTEGER PRIMARY KEY AUTOINCREMENT, t INTEGER, v TEXT, s TEXT, tipo TEXT, cosa TEXT, pag TEXT, dett TEXT, disp TEXT, citta TEXT, fonte TEXT)`);
    this.sql.exec("CREATE INDEX IF NOT EXISTS log_t ON log(t)");
    try { this.sql.exec("ALTER TABLE log ADD COLUMN info TEXT"); } catch (e) {}
  }
  async aggiungi(righe) {
    for (const r of righe) this.sql.exec("INSERT INTO log(t,v,s,tipo,cosa,pag,dett,disp,citta,fonte,info) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
      r.t, r.v, r.s, r.tipo, r.cosa, r.pag, r.dett, r.disp, r.citta, r.fonte, r.info || null);
    // pulizia ogni tanto
    if (Math.random() < 0.02) this.sql.exec("DELETE FROM log WHERE t < ?", Date.now() - GIORNI * 864e5);
    return righe.length;
  }
  async leggi({ dopo = 0, prima = 0, n = 200, tipo = "" } = {}) {
    n = Math.max(1, Math.min(500, n | 0));
    let q = "SELECT id,t,v,s,tipo,cosa,pag,dett,disp,citta,fonte,info FROM log WHERE 1=1", a = [];
    if (dopo) { q += " AND id > ?"; a.push(dopo); }
    if (prima) { q += " AND id < ?"; a.push(prima); }
    if (tipo) { q += " AND tipo = ?"; a.push(tipo); }
    q += " ORDER BY id DESC LIMIT ?"; a.push(n);
    const righe = this.sql.exec(q, ...a).toArray();
    const ora = Date.now(), rs = new Date(ora).toLocaleString("sv-SE", { timeZone: "Europe/Rome" });
    const off = Date.parse(rs.replace(" ", "T") + "Z") - ora, inizio = Date.parse(rs.slice(0, 10) + "T00:00:00Z") - off;
    const uno = (q2, ...b) => this.sql.exec(q2, ...b).toArray()[0] || {};
    const riep = {
      online: uno("SELECT COUNT(DISTINCT v) n FROM log WHERE t > ?", ora - 5 * 60e3).n || 0,
      visitatori: uno("SELECT COUNT(DISTINCT v) n FROM log WHERE t > ?", inizio).n || 0,
      visite: uno("SELECT COUNT(DISTINCT s) n FROM log WHERE t > ?", inizio).n || 0,
      azioni: uno("SELECT COUNT(*) n FROM log WHERE t > ?", inizio).n || 0,
      ieri: uno("SELECT COUNT(DISTINCT v) n FROM log WHERE t > ? AND t <= ?", inizio - 864e5, inizio).n || 0,
      tipi: this.sql.exec("SELECT tipo, COUNT(*) n FROM log WHERE t > ? GROUP BY tipo ORDER BY n DESC", inizio).toArray(),
      fonti: this.sql.exec("SELECT fonte, COUNT(DISTINCT s) n FROM log WHERE t > ? AND fonte <> '' GROUP BY fonte ORDER BY n DESC LIMIT 8", inizio).toArray(),
      citta: this.sql.exec("SELECT citta, COUNT(DISTINCT v) n FROM log WHERE t > ? AND citta <> '' GROUP BY citta ORDER BY n DESC LIMIT 8", inizio).toArray(),
      ricerche: this.sql.exec("SELECT cosa, COUNT(*) n FROM log WHERE t > ? AND tipo = 'cerca' GROUP BY lower(cosa) ORDER BY n DESC LIMIT 10", ora - 7 * 864e5).toArray(),
      pagine: this.sql.exec("SELECT pag, COUNT(*) n FROM log WHERE t > ? AND tipo = 'pagina' GROUP BY pag ORDER BY n DESC LIMIT 10", inizio).toArray(),
    };
    return { righe, riep, ora };
  }
}

// POST /api/log dal sito: [{tipo,cosa,pag,dett}], con v (visitatore) e s (visita) in testa
const TIPI = ["pagina", "clic", "locandina", "cerca", "filtro", "data", "zona", "mappa", "condividi", "portami", "salva", "calendario", "instagram", "scarica", "link", "modulo", "zoom", "scorri", "app", "esci", "errore", "chiudi"];
export async function registra(request, env) {
  const ok = new Response(null, { status: 204 });
  if (!env.DIARIO) return ok;
  const ua = request.headers.get("user-agent") || "";
  if (/bot|crawl|spider|preview|facebookexternalhit|whatsapp|headless|lighthouse/i.test(ua)) return ok;
  let q; try { q = JSON.parse((await request.text()).slice(0, 20000)); } catch { return ok; }
  if (!q || !Array.isArray(q.a)) return ok;
  const v = /^[\w-]{6,40}$/.test(q.v) ? q.v : "?", s = /^[\w-]{6,40}$/.test(q.s) ? q.s : "?";
  const disp = /iPad/.test(ua) ? "iPad" : /iPhone/.test(ua) ? "iPhone" : /Android/.test(ua) ? (/Mobile/.test(ua) ? "Android" : "Tablet Android") : /Macintosh/.test(ua) ? "Mac" : /Windows/.test(ua) ? "PC Windows" : /Linux/.test(ua) ? "PC Linux" : "Altro";
  const cf = request.cf || {};
  const citta = T(cf.city).slice(0, 40);
  // dettagli del dispositivo e della visita (solo sulla riga "pagina")
  let info = null;
  if (q.i && typeof q.i === "object") {
    const o = {};
    for (const k of ["b", "os", "mod", "sc", "l", "n", "d0", "r", "c", "con", "tema"]) if (q.i[k] != null) o[k] = T(q.i[k]).slice(0, 60);
    if (cf.region) o.rg = T(cf.region).slice(0, 40);
    if (cf.country) o.nz = T(cf.country).slice(0, 4);
    info = JSON.stringify(o);
  }
  const ora = Date.now();
  const righe = [];
  for (const x of q.a.slice(0, 60)) {
    if (!x || !TIPI.includes(x.tipo)) continue;
    let t = +x.t || ora; if (t > ora || t < ora - 30 * 60e3) t = ora;
    righe.push({ t, v, s, tipo: x.tipo, cosa: T(x.cosa).slice(0, 120), pag: T(x.pag).slice(0, 120), dett: T(x.dett).slice(0, 160), disp, citta, fonte: T(q.f).slice(0, 30), info: x.tipo === "pagina" ? info : null });
  }
  if (!righe.length) return ok;
  const st = env.DIARIO.get(env.DIARIO.idFromName("sito"));
  await st.aggiungi(righe);
  return ok;
}
export async function leggiDiario(env, url) {
  if (!env.DIARIO) return { righe: [], riep: null, manca: true };
  const p = new URL(url).searchParams;
  const st = env.DIARIO.get(env.DIARIO.idFromName("sito"));
  return st.leggi({ dopo: +p.get("dopo") || 0, prima: +p.get("prima") || 0, n: +p.get("n") || 200, tipo: (p.get("tipo") || "").slice(0, 20) });
}
