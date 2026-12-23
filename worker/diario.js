// Diario in diretta: ogni azione delle persone sul sito (pagine, pulsanti, ricerche, filtri, locandine, mappa).
// Anonimo: nessun IP, nessun nome; solo un codice a caso per visitatore, il tipo di dispositivo e la città approssimativa.
// Vive in un Durable Object con SQLite (piano gratuito di Cloudflare). Si tengono gli ultimi 45 giorni.
import { DurableObject } from "cloudflare:workers";
import { nuoveChiavi, invia as pushInviaUno } from "./push.js";

const GIORNI = 45;
const oraRoma = t => +new Date(t).toLocaleString("en-GB", { timeZone: "Europe/Rome", hour: "2-digit", hourCycle: "h23" });
const giornoRoma = t => new Date(t).toLocaleDateString("sv-SE", { timeZone: "Europe/Rome" });

// visite per giorno della settimana, a partire dai conteggi per giorno (R = righe di "giorni" in ordine di data)
const piuGiorni = (g, n) => new Date(Date.parse(g + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const gSett = g => (new Date(g + "T12:00:00Z").getUTCDay() + 6) % 7; // 0 = lunedì … 6 = domenica
export function settimanaDa(R, oggi) {
  const M = {}; for (const r of R) M[r.g] = r;
  const riga = g => { const r = M[g]; return { g, visite: r ? +r.visite : 0, persone: r ? +r.persone : 0, pagine: r ? +r.pagine : 0 }; };
  const lun = piuGiorni(oggi, -gSett(oggi));
  const corrente = [0, 1, 2, 3, 4, 5, 6].map(i => riga(piuGiorni(lun, i)));
  const scorsa = [0, 1, 2, 3, 4, 5, 6].map(i => riga(piuGiorni(lun, i - 7)));
  // media: solo giorni interi (fino a ieri), da quando il conteggio è attivo; i giorni senza visite contano come 0
  const dal = R.length ? R[0].g : null, somma = Array(7).fill(0), n = Array(7).fill(0);
  if (dal) for (let g = dal, k = 0; g < oggi && k < 5000; g = piuGiorni(g, 1), k++) { const i = gSett(g); n[i]++; if (M[g]) somma[i] += +M[g].visite; }
  const media = somma.map((x, i) => ({ visite: n[i] ? Math.round(x / n[i] * 10) / 10 : null, giorni: n[i], tot: x }));
  return { oggi: gSett(oggi), corrente, scorsa, media };
}
const T = s => String(s ?? "").replace(/[\u0000-\u001f]/g, " ").trim();
const hashEp = async ep => { const h = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(ep)))); let o = ""; for (const x of h.slice(0, 12)) o += x.toString(16).padStart(2, "0"); return o; };

export class Diario extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS log(
      id INTEGER PRIMARY KEY AUTOINCREMENT, t INTEGER, v TEXT, s TEXT, tipo TEXT, cosa TEXT, pag TEXT, dett TEXT, disp TEXT, citta TEXT, fonte TEXT)`);
    this.sql.exec("CREATE INDEX IF NOT EXISTS log_t ON log(t)");
    try { this.sql.exec("ALTER TABLE log ADD COLUMN info TEXT"); } catch (e) {}
    try { this.sql.exec("ALTER TABLE log ADD COLUMN im TEXT"); } catch (e) {}
    // i pannelli collegati restano in ascolto anche quando il Durable Object "dorme"; il ping riceve risposta senza svegliarlo
    try { ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong")); } catch (e) {}
    // conteggi per giorno (non si cancellano mai): visite, persone, pagine viste, azioni
    this.sql.exec("CREATE TABLE IF NOT EXISTS giorni(g TEXT PRIMARY KEY, visite INTEGER DEFAULT 0, persone INTEGER DEFAULT 0, pagine INTEGER DEFAULT 0, azioni INTEGER DEFAULT 0)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS vg(v TEXT, g TEXT, PRIMARY KEY(v,g))");
    this.sql.exec("CREATE TABLE IF NOT EXISTS sg(s TEXT, g TEXT, PRIMARY KEY(s,g))");
    this.sql.exec("CREATE TABLE IF NOT EXISTS vis(v TEXT PRIMARY KEY, primo TEXT)");
    // persone che hanno aperto il sito almeno una volta dall'app installata (per sempre)
    this.sql.exec("CREATE TABLE IF NOT EXISTS app(v TEXT PRIMARY KEY, primo TEXT)");
    // una volta sola (non a ogni risveglio): recupera chi aveva già l'app dalle azioni registrate
    this.sql.exec("CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v TEXT)");
    if (!this.sql.exec("SELECT v FROM meta WHERE k='app_ok'").toArray().length) {
      try { for (const r of this.sql.exec("SELECT v, MIN(t) t, info, fonte FROM log WHERE tipo='pagina' AND (fonte='App' OR info LIKE '%\"app\":\"1\"%') GROUP BY v").toArray()) this.sql.exec("INSERT OR IGNORE INTO app(v,primo) VALUES(?,?)", r.v, giornoRoma(r.t)); } catch (e) {}
      this.sql.exec("INSERT OR REPLACE INTO meta(k,v) VALUES('app_ok','1')");
    }
    // quante volte ogni locandina è stata vista nella vetrina della home (una volta per visita)
    this.sql.exec("CREATE TABLE IF NOT EXISTS vetrina(im TEXT PRIMARY KEY, n INTEGER DEFAULT 0)");
    // banner pubblicitari: viste e clic per giorno, spazio e sponsor
    this.sql.exec("CREATE TABLE IF NOT EXISTS banner(g TEXT, s TEXT, sp TEXT, v INTEGER DEFAULT 0, c INTEGER DEFAULT 0, PRIMARY KEY(g,s,sp))");
    // visite per ora del giorno (ora italiana)
    this.sql.exec("CREATE TABLE IF NOT EXISTS ore(g TEXT, h INTEGER, visite INTEGER DEFAULT 0, pagine INTEGER DEFAULT 0, azioni INTEGER DEFAULT 0, PRIMARY KEY(g,h))");
    // azioni per giorno e per tipo (non si cancellano mai): servono ai totali per tipo nel pannello
    this.sql.exec("CREATE TABLE IF NOT EXISTS tg(g TEXT, tipo TEXT, n INTEGER DEFAULT 0, PRIMARY KEY(g,tipo))");
    if (!this.sql.exec("SELECT 1 FROM tg LIMIT 1").toArray().length) {
      for (const r of this.sql.exec("SELECT t,tipo FROM log ORDER BY id").toArray()) this.contaTipo(r);
    }
    const oreVuote = !this.sql.exec("SELECT 1 FROM ore LIMIT 1").toArray().length;
    // la prima volta: ricostruisce i conteggi dalle azioni già registrate
    if (!this.sql.exec("SELECT 1 FROM giorni LIMIT 1").toArray().length && this.sql.exec("SELECT 1 FROM log LIMIT 1").toArray().length) {
      for (const r of this.sql.exec("SELECT t,v,s,tipo FROM log ORDER BY id").toArray()) this.conta(r);
    } else if (oreVuote) {
      // conteggi per giorno già fatti: ricostruisce solo quelli per ora
      const viste = new Set();
      for (const r of this.sql.exec("SELECT t,s,tipo FROM log ORDER BY id").toArray()) {
        const g = giornoRoma(r.t), h = oraRoma(r.t), k = r.s + "|" + g, nuova = r.s && r.s !== "?" && !viste.has(k); viste.add(k);
        this.sql.exec("INSERT OR IGNORE INTO ore(g,h) VALUES(?,?)", g, h);
        this.sql.exec("UPDATE ore SET azioni=azioni+1, pagine=pagine+?, visite=visite+? WHERE g=? AND h=?", r.tipo === "pagina" ? 1 : 0, nuova ? 1 : 0, g, h);
      }
    }
    // persone in tutto: contatore tenuto a mano (contarle ogni volta rileggerebbe tutta la tabella)
    if (!this.sql.exec("SELECT 1 FROM meta WHERE k='persone_tot'").toArray().length)
      this.sql.exec("INSERT OR REPLACE INTO meta(k,v) VALUES('persone_tot', ?)", String(this.sql.exec("SELECT COUNT(*) n FROM vis").one().n));
    this.ultRiep = 0;
  }
  async aggiungi(righe) {
    for (const r of righe) {
      this.sql.exec("INSERT INTO log(t,v,s,tipo,cosa,pag,dett,disp,citta,fonte,info,im) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",
      r.t, r.v, r.s, r.tipo, r.cosa, r.pag, r.dett, r.disp, r.citta, r.fonte, r.info || null, r.im || null);
      r.id = this.sql.exec("SELECT last_insert_rowid() id").one().id;
      this.conta(r);
      if (r.tipo === "app" || r.tipo === "notifiche") { this.pushTabelle(); this.sql.exec("INSERT INTO ev(g,k,n) VALUES(?,?,1) ON CONFLICT(g,k) DO UPDATE SET n=n+1", giornoRoma(r.t), (r.tipo + ":" + T(r.cosa)).slice(0, 60)); this.sql.exec("INSERT OR IGNORE INTO evp(k,v) VALUES(?,?)", (r.tipo + ":" + T(r.cosa)).slice(0, 60), r.v); }
      if (r.tipo === "pagina" && (r.fonte === "App" || /"app":"1"/.test(r.info || ""))) { this.sql.exec("INSERT OR IGNORE INTO app(v,primo) VALUES(?,?)", r.v, giornoRoma(r.t)); this._modi = null; }
    }
    // pulizia ogni tanto
    if (Math.random() < 0.02) {
      this.sql.exec("DELETE FROM log WHERE t < ?", Date.now() - GIORNI * 864e5);
      const lim = giornoRoma(Date.now() - 70 * 864e5);
      this.sql.exec("DELETE FROM vg WHERE g < ?", lim); this.sql.exec("DELETE FROM sg WHERE g < ?", lim);
    }
    // subito ai pannelli collegati
    const ws = this.ctx.getWebSockets();
    if (ws.length) {
      const msg = { righe: righe.slice().reverse() };
      if (Date.now() - this.ultRiep > 10000) { this.ultRiep = Date.now(); msg.riep = this.riepilogo(); }
      const txt = JSON.stringify(msg);
      for (const w of ws) { try { w.send(txt); } catch (e) {} }
    }
    return righe.length;
  }
  // statistiche delle locandine (prima stavano nel KV, che sul piano gratuito ha solo 1.000 scritture al giorno)
  statTab() { if (this._st) return; this._st = 1; this.sql.exec("CREATE TABLE IF NOT EXISTS stat(im TEXT, a TEXT, n INTEGER DEFAULT 0, PRIMARY KEY(im,a))"); this.sql.exec("CREATE TABLE IF NOT EXISTS statu(im TEXT PRIMARY KEY, u TEXT)"); this.sql.exec("CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v TEXT)"); }
  async statConta(per) {
    this.statTab(); const u = new Date().toISOString().slice(0, 10);
    for (const im in per) { for (const a in per[im]) this.sql.exec("INSERT INTO stat(im,a,n) VALUES(?,?,1) ON CONFLICT(im,a) DO UPDATE SET n=n+1", im, a); this.sql.exec("INSERT OR REPLACE INTO statu(im,u) VALUES(?,?)", im, u); }
    return true;
  }
  async statTutte() {
    this.statTab(); const o = {};
    for (const r of this.sql.exec("SELECT im,a,n FROM stat").toArray()) (o[r.im] ||= {})[r.a] = r.n;
    for (const r of this.sql.exec("SELECT im,u FROM statu").toArray()) if (o[r.im]) o[r.im].u = r.u;
    return { stat: o, importate: !!this.sql.exec("SELECT v FROM meta WHERE k='stat_kv'").toArray().length };
  }
  // una volta sola: somma i numeri vecchi presi dal KV
  async statImporta(vecchie) {
    this.statTab(); if (this.sql.exec("SELECT v FROM meta WHERE k='stat_kv'").toArray().length) return false;
    for (const im in vecchie) { const c = vecchie[im] || {}; for (const a in c) if (a !== "u" && a !== "vt" && Number.isFinite(+c[a])) this.sql.exec("INSERT INTO stat(im,a,n) VALUES(?,?,?) ON CONFLICT(im,a) DO UPDATE SET n=n+excluded.n", im, a, +c[a]); if (c.u) this.sql.exec("INSERT OR IGNORE INTO statu(im,u) VALUES(?,?)", im, String(c.u)); }
    this.sql.exec("INSERT OR REPLACE INTO meta(k,v) VALUES('stat_kv','1')"); return true;
  }
  async vetrina(ims) { for (const im of ims) this.sql.exec("INSERT INTO vetrina(im,n) VALUES(?,1) ON CONFLICT(im) DO UPDATE SET n=n+1", im); await this.avvisa({ vt: ims }); return ims.length; }
  async bannerConta(s, a, sp, g) { const col = a === "c" ? "c" : "v"; this.sql.exec("INSERT INTO banner(g,s,sp," + col + ") VALUES(?,?,?,1) ON CONFLICT(g,s,sp) DO UPDATE SET " + col + "=" + col + "+1", g, s, sp); await this.avvisa({ banner: { s, a: col, sp, g } }); }
  async bannerStat() { return this.sql.exec("SELECT g,s,sp,v,c FROM banner WHERE g >= date('now','-400 days') ORDER BY g").toArray(); }
  async vetrinaTutte() { const o = {}; for (const r of this.sql.exec("SELECT im,n FROM vetrina").toArray()) o[r.im] = r.n; return o; }
  // altri avvisi in diretta (per esempio: nuova proposta arrivata)
  async avvisa(o) { const txt = JSON.stringify({ avviso: o }); for (const w of this.ctx.getWebSockets()) { try { w.send(txt); } catch (e) {} } }
  async fetch(request) {
    if (request.headers.get("upgrade") !== "websocket") return new Response("Solo WebSocket", { status: 426 });
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1]);
    pair[1].send(JSON.stringify({ ciao: 1, riep: this.riepilogo() }));
    return new Response(null, { status: 101, webSocket: pair[0] });
  }
  webSocketMessage(ws, m) { if (m === "riep") { try { ws.send(JSON.stringify({ riep: this.riepilogo() })); } catch (e) {} } }
  webSocketClose(ws, code) { try { ws.close(code === 1005 || code === 1006 ? 1000 : code); } catch (e) {} }
  webSocketError() {}
  contaTipo(r) {
    const g = giornoRoma(r.t), tipo = T(r.tipo).slice(0, 20) || "altro";
    this.sql.exec("INSERT INTO tg(g,tipo,n) VALUES(?,?,1) ON CONFLICT(g,tipo) DO UPDATE SET n=n+1", g, tipo);
  }
  conta(r) {
    const g = giornoRoma(r.t);
    this.contaTipo(r);
    this.sql.exec("INSERT OR IGNORE INTO giorni(g) VALUES(?)", g);
    let vis = 0, per = 0;
    if (r.s && r.s !== "?") { this.sql.exec("INSERT OR IGNORE INTO sg(s,g) VALUES(?,?)", r.s, g); vis = this.sql.exec("SELECT changes() n").one().n; }
    if (r.v && r.v !== "?") {
      this.sql.exec("INSERT OR IGNORE INTO vg(v,g) VALUES(?,?)", r.v, g); per = this.sql.exec("SELECT changes() n").one().n;
      this.sql.exec("INSERT OR IGNORE INTO vis(v,primo) VALUES(?,?)", r.v, g);
      if (this.sql.exec("SELECT changes() n").one().n) this.sql.exec("UPDATE meta SET v = CAST(v AS INTEGER) + 1 WHERE k='persone_tot'");
    }
    this.sql.exec("UPDATE giorni SET azioni=azioni+1, pagine=pagine+?, visite=visite+?, persone=persone+? WHERE g=?", r.tipo === "pagina" ? 1 : 0, vis, per, g);
    const h = oraRoma(r.t);
    this.sql.exec("INSERT OR IGNORE INTO ore(g,h) VALUES(?,?)", g, h);
    this.sql.exec("UPDATE ore SET azioni=azioni+1, pagine=pagine+?, visite=visite+? WHERE g=? AND h=?", r.tipo === "pagina" ? 1 : 0, vis, g, h);
  }
  // quante persone usano l'app installata o un browser (da info delle pagine aperte), con cache di 60 s
  modi() {
    const ora = Date.now();
    if (this._modi && ora - this._modi.t < 3600e3) return this._modi.d;
    const inizio = (g) => Date.parse(giornoRoma(ora - g * 864e5) + "T00:00:00+01:00");
    const q = (da) => {
      const c = {};
      for (const r of this.sql.exec("SELECT v, fonte, info FROM log WHERE tipo='pagina' AND t >= ?", da)) {
        let i = {}; try { i = JSON.parse(r.info || "{}"); } catch (e) {}
        const k = String(i.app) === "1" || r.fonte === "App" ? "App installata" : (i.b || "Non indicato");
        (c[k] = c[k] || new Set()).add(r.v);
      }
      // una persona conta una volta sola: se ha usato anche l'app, conta come app
      const app = c["App installata"] || new Set();
      for (const k in c) if (k !== "App installata") for (const v of app) c[k].delete(v);
      return Object.entries(c).map(([k, s]) => ({ k, n: s.size })).filter(x => x.n).sort((a, b) => b.n - a.n);
    };
    const d = { oggi: q(inizio(0)), sett: q(inizio(6)), trenta: q(inizio(29)), appTot: this.sql.exec("SELECT COUNT(*) n, MIN(primo) dal FROM app").one() };
    this._modi = { t: ora, d };
    return d;
  }
  // tutti i numeri dei periodi: visite, pagine, azioni, tipi, grafici e persone di oggi/ieri sono sempre freschi (tabelle piccole);
  // le persone diverse su 7/30 giorni e sul mese (conteggio pesante) e i modi si rifanno al massimo una volta l'ora
  periodi() {
    const ora = Date.now(), oggi = giornoRoma(ora), ieri = giornoRoma(ora - 864e5), g7 = giornoRoma(ora - 6 * 864e5), g30 = giornoRoma(ora - 29 * 864e5), mese = oggi.slice(0, 8) + "01";
    const mp = giornoRoma(Date.parse(mese + "T12:00:00Z") - 864e5).slice(0, 8) + "01", mpf = giornoRoma(Date.parse(mese + "T12:00:00Z") - 864e5);
    const somma = (da, a) => this.sql.exec("SELECT COALESCE(SUM(visite),0) visite, COALESCE(SUM(pagine),0) pagine, COALESCE(SUM(azioni),0) azioni FROM giorni WHERE g >= ? AND g <= ?", da, a).one();
    const pers = (da, a) => this.sql.exec("SELECT COUNT(DISTINCT v) n FROM vg WHERE g >= ? AND g <= ?", da, a).one().n;
    const giorno = g => this.sql.exec("SELECT visite, pagine, azioni, persone FROM giorni WHERE g=?", g).toArray()[0] || { visite: 0, pagine: 0, azioni: 0, persone: 0 };
    if (!this._pp || ora - this._pp.t > 3600e3 || this._pp.g !== oggi) this._pp = { t: ora, g: oggi, d: {
      sett: pers(g7, oggi), mese: pers(mese, oggi), mesePrima: pers(mp, mpf), trenta: pers(g30, oggi),
      nuovi30: this.sql.exec("SELECT COUNT(*) n FROM vis WHERE primo >= ?", g30).one().n, modi: this.modi(),
    } };
    const H = this._pp.d, P = (da, a, k) => Object.assign(somma(da, a), { persone: H[k] });
    const tot = this.sql.exec("SELECT COALESCE(SUM(visite),0) visite, COALESCE(SUM(pagine),0) pagine, COALESCE(SUM(azioni),0) azioni, MIN(g) dal FROM giorni").one();
    tot.persone = +((this.sql.exec("SELECT v FROM meta WHERE k='persone_tot'").toArray()[0] || {}).v || 0);
    return {
      tipi: (() => { const q = (da) => this.sql.exec("SELECT tipo, SUM(n) n FROM tg WHERE g >= ? GROUP BY tipo ORDER BY n DESC", da).toArray();
        return { oggi: q(oggi), sett: q(g7), trenta: q(g30), tot: q("0000"), dal: (this.sql.exec("SELECT MIN(g) g FROM tg").one().g || null) }; })(),
      modi: H.modi,
      oggi: giorno(oggi), ieri: giorno(ieri), sett: P(g7, oggi, "sett"), mese: P(mese, oggi, "mese"), mesePrima: P(mp, mpf, "mesePrima"), trenta: P(g30, oggi, "trenta"), tot, nuovi30: H.nuovi30,
      giorni: this.sql.exec("SELECT g, visite, persone, pagine FROM giorni WHERE g >= ? ORDER BY g", g30).toArray(),
      settimana: settimanaDa(this.sql.exec("SELECT g, visite, persone, pagine FROM giorni ORDER BY g").toArray(), oggi),
      ore: {
        oggi: this.sql.exec("SELECT h, visite, pagine FROM ore WHERE g = ? ORDER BY h", oggi).toArray(),
        ieri: this.sql.exec("SELECT h, visite, pagine FROM ore WHERE g = ? ORDER BY h", ieri).toArray(),
        // media per ora negli ultimi 30 giorni (solo i giorni in cui il conteggio era attivo)
        media: this.sql.exec("SELECT h, ROUND(SUM(visite)*1.0/MAX(1,(SELECT COUNT(*) FROM giorni WHERE g >= ?)),1) visite, SUM(visite) tot FROM ore WHERE g >= ? GROUP BY h ORDER BY h", g30, g30).toArray(),
        ora: oraRoma(ora),
      },
      agg: this._pp.t,
    };
  }
  // il riepilogo legge molte righe: si ricalcola al massimo ogni 30 secondi (il numero di chi è online invece è sempre fresco)
  riepilogo() {
    // fonti, città, pagine e ricerche (rileggono il diario) si rifanno al massimo una volta l'ora;
    // tutto il resto (online, numeri di oggi, tipi, periodi, grafici) è sempre fresco
    const adesso = Date.now(), oggi = giornoRoma(adesso);
    if (!this._rc || adesso - this._rc.t > 3600e3 || this._rc.g !== oggi) this._rc = { t: adesso, g: oggi, d: this.riepilogoPieno() };
    const per = this.periodi(), g = per.oggi;
    return Object.assign({}, this._rc.d, {
      online: (this.sql.exec("SELECT COUNT(DISTINCT v) n FROM log WHERE t > ?", adesso - 5 * 60e3).toArray()[0] || {}).n || 0,
      visitatori: g.persone, visite: g.visite, azioni: g.azioni, ieri: per.ieri.persone,
      tipi: per.tipi.oggi, periodi: per, agg: this._rc.t,
    });
  }
  riepilogoPieno() {
    const ora = Date.now(), rs = new Date(ora).toLocaleString("sv-SE", { timeZone: "Europe/Rome" });
    const off = Date.parse(rs.replace(" ", "T") + "Z") - ora, inizio = Date.parse(rs.slice(0, 10) + "T00:00:00Z") - off;
    const uno = (q2, ...b) => this.sql.exec(q2, ...b).toArray()[0] || {};
    return {
      fonti: this.sql.exec("SELECT fonte, COUNT(DISTINCT s) n FROM log WHERE t > ? AND fonte <> '' GROUP BY fonte ORDER BY n DESC LIMIT 8", inizio).toArray(),
      citta: this.sql.exec("SELECT citta, COUNT(DISTINCT v) n FROM log WHERE t > ? AND citta <> '' GROUP BY citta ORDER BY n DESC LIMIT 8", inizio).toArray(),
      ricerche: this.sql.exec("SELECT cosa, COUNT(*) n FROM log WHERE t > ? AND tipo = 'cerca' GROUP BY lower(cosa) ORDER BY n DESC LIMIT 10", ora - 7 * 864e5).toArray(),
      pagine: this.sql.exec("SELECT pag, COUNT(*) n FROM log WHERE t > ? AND tipo = 'pagina' GROUP BY pag ORDER BY n DESC LIMIT 10", inizio).toArray(),
    };
  }
  async leggi({ dopo = 0, prima = 0, n = 200, tipo = "" } = {}) {
    n = Math.max(1, Math.min(500, n | 0));
    let q = "SELECT id,t,v,s,tipo,cosa,pag,dett,disp,citta,fonte,info,im FROM log WHERE 1=1", a = [];
    if (dopo) { q += " AND id > ?"; a.push(dopo); }
    if (prima) { q += " AND id < ?"; a.push(prima); }
    if (tipo) { q += " AND tipo = ?"; a.push(tipo); }
    q += " ORDER BY id DESC LIMIT ?"; a.push(n);
    const righe = this.sql.exec(q, ...a).toArray();
    return { righe, riep: this.riepilogo(), ora: Date.now() };
  }
  // ===== notifiche push =====
  pushTabelle() {
    if (this._pt) return; this._pt = 1;
    // iscritti: un dispositivo per riga (adm = telefono della proprietaria, per le prove)
    this.sql.exec("CREATE TABLE IF NOT EXISTS push(id TEXT PRIMARY KEY, ep TEXT, p256dh TEXT, auth TEXT, v TEXT, disp TEXT, app INTEGER DEFAULT 0, adm INTEGER DEFAULT 0, creato INTEGER, visto INTEGER, ok INTEGER DEFAULT 0, ko INTEGER DEFAULT 0)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS pushvia(id TEXT PRIMARY KEY, t INTEGER, perche TEXT, disp TEXT)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS pushinv(id INTEGER PRIMARY KEY AUTOINCREMENT, t INTEGER, tipo TEXT, titolo TEXT, testo TEXT, url TEXT, img TEXT, dest INTEGER DEFAULT 0, ok INTEGER DEFAULT 0, ko INTEGER DEFAULT 0, viste INTEGER DEFAULT 0, aperte INTEGER DEFAULT 0, fine INTEGER)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS pushcoda(inv INTEGER, id TEXT, PRIMARY KEY(inv,id))");
    this.sql.exec("CREATE TABLE IF NOT EXISTS pushapre(inv INTEGER, id TEXT, tipo TEXT, PRIMARY KEY(inv,id,tipo))");
    try { this.sql.exec("ALTER TABLE pushapre ADD COLUMN t INTEGER"); } catch (e) {}
    try { this.sql.exec("ALTER TABLE push ADD COLUMN stato INTEGER"); } catch (e) {}
    try { this.sql.exec("ALTER TABLE push ADD COLUMN st_t INTEGER"); } catch (e) {}
    try { this.sql.exec("ALTER TABLE push ADD COLUMN nasc INTEGER DEFAULT 0"); } catch (e) {}
    try { this.sql.exec("ALTER TABLE pushinv ADD COLUMN err TEXT"); } catch (e) {}
    // contatori per giorno di app e notifiche (clic su Scarica l'app, installazioni, permessi…) e persone diverse per ogni voce
    this.sql.exec("CREATE TABLE IF NOT EXISTS ev(g TEXT, k TEXT, n INTEGER DEFAULT 0, PRIMARY KEY(g,k))");
    this.sql.exec("CREATE TABLE IF NOT EXISTS evp(k TEXT, v TEXT, PRIMARY KEY(k,v))");
  }
  async pushChiavi() { let k = await this.ctx.storage.get("vapid"); if (!k) { k = await nuoveChiavi(); await this.ctx.storage.put("vapid", k); } return k; }
  async pushPub() { return (await this.pushChiavi()).pub; }
  // "togli dall'elenco": il telefono smette di essere di prova e sparisce dall'elenco del pannello,
  // ma resta iscritto e continua a ricevere le notifiche per tutti (se l'app è stata cancellata, Apple/Google lo fanno togliere da soli al primo invio)
  async pushRimuovi(id) { this.pushTabelle(); this.sql.exec("UPDATE push SET adm=0, nasc=1 WHERE id=?", String(id).slice(0, 80)); return { ok: true }; }
  async pushProva(id, on) { this.sql.exec("UPDATE push SET adm=?, nasc=0 WHERE id=?", on ? 1 : 0, String(id).slice(0, 80)); return { ok: true }; }
  async pushIscrivi(o) {
    this.pushTabelle();
    const id = await hashEp(o.ep), ora = Date.now(), c = this.sql.exec("SELECT adm FROM push WHERE id=?", id).toArray()[0];
    this.sql.exec(`INSERT INTO push(id,ep,p256dh,auth,v,disp,app,adm,creato,visto) VALUES(?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET ep=excluded.ep, p256dh=excluded.p256dh, auth=excluded.auth, v=excluded.v, disp=excluded.disp, app=MAX(app,excluded.app), adm=MAX(adm,excluded.adm), visto=excluded.visto`,
      id, o.ep, o.p256dh, o.auth, o.v, o.disp, o.app ? 1 : 0, o.adm ? 1 : 0, ora, ora);
    this.sql.exec("DELETE FROM pushvia WHERE id=?", id);
    if (!c) this.avvisa({ push: "🔔 Notifiche attivate da una persona (" + o.disp + (o.app ? ", app" : "") + ")" });
    return { ok: true, nuovo: !c };
  }
  async pushTogli(ep, perche) {
    this.pushTabelle();
    const id = await hashEp(ep), r = this.sql.exec("SELECT disp FROM push WHERE id=?", id).toArray()[0];
    if (r) { this.sql.exec("DELETE FROM push WHERE id=?", id); this.sql.exec("INSERT OR REPLACE INTO pushvia(id,t,perche,disp) VALUES(?,?,?,?)", id, Date.now(), perche || "disattivate", r.disp); }
    return { ok: true };
  }
  async pushEvento(inv, tipo, ep) {
    this.pushTabelle(); inv = +inv;
    if (!inv || !["vista", "aperta"].includes(tipo)) return;
    const id = ep ? await hashEp(ep) : "?" + Math.random();
    const r = this.sql.exec("INSERT OR IGNORE INTO pushapre(inv,id,tipo,t) VALUES(?,?,?,?)", inv, id, tipo, Date.now());
    if (r.rowsWritten) { this.sql.exec(tipo === "vista" ? "UPDATE pushinv SET viste=viste+1 WHERE id=?" : "UPDATE pushinv SET aperte=aperte+1 WHERE id=?", inv); this.avvisa({ pushstat: 1 }); }
  }
  // mette in coda una notifica per tutti (o solo per i dispositivi di prova); l'invio vero lo fa alarm() a gruppi di 40
  async pushInvia(o) {
    this.pushTabelle();
    const solo = !!o.prova || !!o.uno, dest = o.uno ? this.sql.exec("SELECT id FROM push WHERE id=?", String(o.uno)).toArray() : this.sql.exec(solo ? "SELECT id FROM push WHERE adm=1" : "SELECT id FROM push").toArray();
    if (!dest.length) return { ok: false, errore: solo ? "Nessun telefono segnato per le prove (forse era quello dell’app del pannello che hai cancellato). In «Il tuo telefono per le prove» premi «Usa per le prove» sul tuo iPhone, oppure usa «Invia a tutti»." : "Nessun telefono iscritto alle notifiche in questo momento." };
    this.sql.exec("INSERT INTO pushinv(t,tipo,titolo,testo,url,img,dest) VALUES(?,?,?,?,?,?,?)", Date.now(), solo ? "prova" : (o.tipo || "manuale"), T(o.titolo).slice(0, 80), T(o.testo).slice(0, 220), "", T(o.img).slice(0, 300), dest.length);
    const id = this.sql.exec("SELECT last_insert_rowid() id").one().id;
    let u = T(o.url) || "/"; if (!/^\//.test(u)) u = "/";
    // weekend e stasera si aprono nella home con il filtro già scelto (non nel catalogo)
    if (/^\/weekend\/?$/.test(u)) u = "/?w=weekend"; else if (/^\/stasera\/?$/.test(u)) u = "/?w=oggi";
    u += (u.includes("?") ? "&" : "?") + "n=" + id;
    this.sql.exec("UPDATE pushinv SET url=? WHERE id=?", u, id);
    for (const d of dest) this.sql.exec("INSERT OR IGNORE INTO pushcoda(inv,id) VALUES(?,?)", id, d.id);
    await this.ctx.storage.setAlarm(Date.now() + 50);
    return { ok: true, id, dest: dest.length };
  }
  async alarm() {
    this.pushTabelle();
    const k = await this.pushChiavi();
    this.sql.exec("DELETE FROM pushcoda WHERE id NOT IN (SELECT id FROM push)");
    const righe = this.sql.exec("SELECT c.inv, p.id, p.ep, p.p256dh, p.auth FROM pushcoda c JOIN push p ON p.id=c.id LIMIT 40").toArray();
    const I = {}; for (const r of righe) if (!I[r.inv]) I[r.inv] = this.sql.exec("SELECT * FROM pushinv WHERE id=?", r.inv).one();
    await Promise.all(righe.map(async r => {
      const x = I[r.inv], res = await pushInviaUno(r, { id: x.id, t: x.titolo, b: x.testo, u: x.url, i: x.img }, k);
      this.sql.exec("DELETE FROM pushcoda WHERE inv=? AND id=?", r.inv, r.id);
      this.sql.exec("UPDATE push SET stato=?, st_t=? WHERE id=?", res.stato || 0, Date.now(), r.id);
      if (!res.ok) { const e = JSON.parse(this.sql.exec("SELECT err FROM pushinv WHERE id=?", r.inv).one().err || "{}"); e[res.stato || 0] = (e[res.stato || 0] || 0) + 1; this.sql.exec("UPDATE pushinv SET err=? WHERE id=?", JSON.stringify(e), r.inv); }
      if (res.ok) { this.sql.exec("UPDATE pushinv SET ok=ok+1 WHERE id=?", r.inv); this.sql.exec("UPDATE push SET ok=ok+1 WHERE id=?", r.id); }
      else {
        this.sql.exec("UPDATE pushinv SET ko=ko+1 WHERE id=?", r.inv);
        if (res.via) { const d = this.sql.exec("SELECT disp FROM push WHERE id=?", r.id).toArray()[0]; this.sql.exec("DELETE FROM push WHERE id=?", r.id); this.sql.exec("INSERT OR REPLACE INTO pushvia(id,t,perche,disp) VALUES(?,?,?,?)", r.id, Date.now(), "app tolta o notifiche spente dal telefono", d ? d.disp : ""); }
        else this.sql.exec("UPDATE push SET ko=ko+1 WHERE id=?", r.id);
      }
    }));
    const resto = this.sql.exec("SELECT COUNT(*) n FROM pushcoda").one().n;
    if (resto) await this.ctx.storage.setAlarm(Date.now() + 1000);
    this.sql.exec("UPDATE pushinv SET fine=? WHERE fine IS NULL AND id NOT IN (SELECT inv FROM pushcoda)", Date.now());
    this.avvisa({ pushstat: 1 });
  }
  // notifiche automatiche: elenco di regole {id, tipo: weekend|stasera|libera, rip: settimana|una, giorni:[0-6 lun..dom], data, ora,
  // attiva, titolo, testo, url, img (titolo/testo vuoti = testo automatico), ultimo}
  async pushRegole(nuove) {
    let R = await this.ctx.storage.get("pushregole");
    if (!R) { const a = (await this.ctx.storage.get("pushauto")) || { weekend: true, ora: 17, ultimo: "" };
      R = [{ id: "weekend", tipo: "weekend", rip: "settimana", giorni: [4], ora: a.ora || 17, attiva: a.weekend !== false, titolo: "", testo: "", url: "/weekend", img: "auto", ultimo: a.ultimo || "" }]; }
    if (nuove) { R = nuove; await this.ctx.storage.put("pushregole", R); }
    return R;
  }
  async pushAuto(nuove) {
    let a = (await this.ctx.storage.get("pushauto")) || { weekend: true, ora: 17, ultimo: "" };
    if (nuove) { a = Object.assign(a, nuove); await this.ctx.storage.put("pushauto", a); }
    return a;
  }
  // quando le persone aprono l'app (ultimi 30 giorni): aperture per ora e per giorno della settimana, ora italiana;
  // per confronto le visite al sito per ora, e a che ora vengono aperte le notifiche
  pushOrari() {
    // pesante (rilegge 30 giorni di pagine): rifatto al massimo una volta l'ora
    if (this._po && Date.now() - this._po.t < 3600e3) return this._po.d;
    this._po = { t: Date.now(), d: this.pushOrariPieno() };
    return this._po.d;
  }
  pushOrariPieno() {
    const da = Date.now() - 30 * 864e5, ore = Array(24).fill(0), gg = Array(7).fill(0), vis = Array(24).fill(0), not = Array(24).fill(0), visti = new Set();
    const dowRoma = t => (new Date(giornoRoma(t) + "T12:00:00Z").getUTCDay() + 6) % 7;
    for (const r of this.sql.exec("SELECT t, s, fonte, info FROM log WHERE tipo='pagina' AND t >= ? AND (fonte='App' OR info LIKE '%\"app\":\"1\"%')", da)) {
      const h = oraRoma(r.t), k = r.s + "|" + giornoRoma(r.t) + "|" + h; if (visti.has(k)) continue; visti.add(k);
      ore[h]++; gg[dowRoma(r.t)]++;
    }
    for (const r of this.sql.exec("SELECT h, SUM(visite) n FROM ore WHERE g >= ? GROUP BY h", giornoRoma(da))) vis[r.h] = r.n;
    for (const r of this.sql.exec("SELECT t FROM pushapre WHERE tipo='aperta' AND t >= ?", da)) not[oraRoma(r.t)]++;
    return { ore, gg, vis, not, tot: visti.size };
  }
  // solo numeri totali, senza dettagli sulle persone: per il widget del telefono (/api/totali). Si ricalcola al massimo ogni 5 minuti
  totali() {
    const ora = Date.now();
    if (this._tot && ora - this._tot.t < 300e3) return this._tot.d;
    this.pushTabelle();
    const oggi = giornoRoma(ora), ieri = giornoRoma(ora - 864e5), g7 = giornoRoma(ora - 6 * 864e5), g30 = giornoRoma(ora - 29 * 864e5);
    const uno = (q, ...b) => this.sql.exec(q, ...b).toArray()[0] || {};
    const giorno = g => uno("SELECT visite, azioni, persone FROM giorni WHERE g=?", g);
    const o = giorno(oggi), y = giorno(ieri);
    const d = {
      online: uno("SELECT COUNT(DISTINCT v) n FROM log WHERE t > ?", ora - 5 * 60e3).n || 0,
      oggi: { persone: o.persone || 0, visite: o.visite || 0, azioni: o.azioni || 0 },
      ieri: { persone: y.persone || 0, visite: y.visite || 0, azioni: y.azioni || 0 },
      sett: uno("SELECT COUNT(DISTINCT v) n FROM vg WHERE g >= ? AND g <= ?", g7, oggi).n || 0,
      persone: +(uno("SELECT v FROM meta WHERE k='persone_tot'").v || 0),
      app: uno("SELECT COUNT(*) n FROM app").n || 0,
      appOggi: uno("SELECT COUNT(*) n FROM app WHERE primo>=?", oggi).n || 0,
      notifiche: uno("SELECT COUNT(*) n FROM push").n || 0,
      giorni: this.sql.exec("SELECT g, persone FROM giorni WHERE g >= ? ORDER BY g", g7).toArray(),
      mese: uno("SELECT COUNT(DISTINCT v) n FROM vg WHERE g >= ? AND g <= ?", oggi.slice(0, 8) + "01", oggi).n || 0,
      trenta: uno("SELECT COUNT(DISTINCT v) n FROM vg WHERE g >= ? AND g <= ?", g30, oggi).n || 0,
      visite7: uno("SELECT COALESCE(SUM(visite),0) n FROM giorni WHERE g >= ?", g7).n || 0,
      azioni7: uno("SELECT COALESCE(SUM(azioni),0) n FROM giorni WHERE g >= ?", g7).n || 0,
      nuovi30: uno("SELECT COUNT(*) n FROM vis WHERE primo >= ?", g30).n || 0,
      nuoviOggi: uno("SELECT COUNT(*) n FROM vis WHERE primo >= ?", oggi).n || 0,
      // da dove arrivano oggi (solo il nome della fonte e quante visite)
      fonti: this.sql.exec("SELECT fonte, COUNT(DISTINCT s) n FROM log WHERE t > ? AND fonte <> '' GROUP BY fonte ORDER BY n DESC LIMIT 5", Date.parse(oggi + "T00:00:00+01:00")).toArray(),
      // in più per il widget: azioni di oggi per tipo, visite per ora, locandine più aperte oggi (solo il titolo pubblico), banner
      tipiOggi: Object.fromEntries(this.sql.exec("SELECT tipo, n FROM tg WHERE g=?", oggi).toArray().map(r => [r.tipo, r.n])),
      ore: this.sql.exec("SELECT h, visite FROM ore WHERE g=? ORDER BY h", oggi).toArray(),
      top: this.sql.exec("SELECT cosa, COUNT(*) n FROM log WHERE t > ? AND tipo='locandina' AND cosa <> '' GROUP BY cosa ORDER BY n DESC LIMIT 5", Date.parse(oggi + "T00:00:00+01:00")).toArray(),
      banner: uno("SELECT COALESCE(SUM(v),0) v, COALESCE(SUM(c),0) c FROM banner WHERE g=?", oggi),
      t: ora,
    };
    this._tot = { t: ora, d };
    return d;
  }
  async pushStat() {
    this.pushTabelle();
    const ora = Date.now(), uno = (q, ...b) => this.sql.exec(q, ...b).one(), oggi = giornoRoma(ora), g7 = giornoRoma(ora - 6 * 864e5), g30 = giornoRoma(ora - 29 * 864e5);
    const inizio = g => Date.parse(g + "T00:00:00+01:00");
    const conta = (k, da) => uno("SELECT COALESCE(SUM(n),0) n FROM ev WHERE k=? AND g>=?", k, da).n;
    const voce = k => ({ oggi: conta(k, oggi), sett: conta(k, g7), trenta: conta(k, g30), tot: conta(k, "0000"), persone: uno("SELECT COUNT(*) n FROM evp WHERE k=?", k).n });
    const voci = {}; for (const r of this.sql.exec("SELECT DISTINCT k FROM ev").toArray()) voci[r.k] = voce(r.k);
    const appP = d => uno("SELECT COUNT(*) n FROM app WHERE primo>=?", d).n;
    return {
      chiave: !!(await this.ctx.storage.get("vapid")),
      iscritti: uno("SELECT COUNT(*) n FROM push").n,
      prova: uno("SELECT COUNT(*) n FROM push WHERE adm=1").n,
      // solo i telefoni di prova veri; gli ultimi iscritti a parte (per sceglierne uno come prova, se serve)
      ultimi: this.sql.exec("SELECT id, disp, app, adm, creato, visto, ok, ko, stato, st_t FROM push WHERE adm=1 ORDER BY creato DESC").toArray(),
      recenti: this.sql.exec("SELECT id, disp, app, adm, creato, visto, ok, ko, stato, st_t FROM push WHERE adm=0 AND IFNULL(nasc,0)=0 ORDER BY creato DESC LIMIT 8").toArray(),
      perDisp: this.sql.exec("SELECT disp, COUNT(*) n FROM push GROUP BY disp ORDER BY n DESC").toArray(),
      daApp: uno("SELECT COUNT(*) n FROM push WHERE app=1").n,
      nuovi: { oggi: uno("SELECT COUNT(*) n FROM push WHERE creato>=?", inizio(oggi)).n, sett: uno("SELECT COUNT(*) n FROM push WHERE creato>=?", inizio(g7)).n, trenta: uno("SELECT COUNT(*) n FROM push WHERE creato>=?", inizio(g30)).n },
      tolti: { sett: uno("SELECT COUNT(*) n FROM pushvia WHERE t>=?", inizio(g7)).n, trenta: uno("SELECT COUNT(*) n FROM pushvia WHERE t>=?", inizio(g30)).n, tot: uno("SELECT COUNT(*) n FROM pushvia").n },
      app: { tot: uno("SELECT COUNT(*) n FROM app").n, dal: uno("SELECT MIN(primo) g FROM app").g, oggi: appP(oggi), sett: appP(g7), trenta: appP(g30) },
      voci,
      giorni: this.sql.exec("SELECT g, k, n FROM ev WHERE g>=? ORDER BY g", g30).toArray(),
      appGiorni: this.sql.exec("SELECT primo g, COUNT(*) n FROM app WHERE primo>=? GROUP BY primo ORDER BY primo", g30).toArray(),
      invii: this.sql.exec("SELECT * FROM pushinv ORDER BY id DESC LIMIT 40").toArray(),
      coda: uno("SELECT COUNT(*) n FROM pushcoda").n,
      auto: await this.pushAuto(),
      regole: await this.pushRegole(),
      orari: this.pushOrari(),
    };
  }

}

// POST /api/log dal sito: [{tipo,cosa,pag,dett}], con v (visitatore) e s (visita) in testa
const TIPI = ["pagina", "clic", "locandina", "cerca", "filtro", "data", "zona", "mappa", "condividi", "portami", "salva", "calendario", "instagram", "scarica", "link", "modulo", "zoom", "scorri", "app", "esci", "errore", "chiudi", "notifiche"];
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
    for (const k of ["b", "os", "mod", "sc", "l", "n", "d0", "r", "c", "con", "tema", "app"]) if (q.i[k] != null) o[k] = T(q.i[k]).slice(0, 60);
    if (cf.region) o.rg = T(cf.region).slice(0, 40);
    if (cf.country) o.nz = T(cf.country).slice(0, 4);
    info = JSON.stringify(o);
  }
  const ora = Date.now();
  const righe = [];
  for (const x of q.a.slice(0, 60)) {
    if (!x || !TIPI.includes(x.tipo)) continue;
    let t = +x.t || ora; if (t > ora || t < ora - 30 * 60e3) t = ora;
    righe.push({ t, v, s, tipo: x.tipo, cosa: T(x.cosa).slice(0, 120), pag: T(x.pag).slice(0, 120), dett: T(x.dett).slice(0, 160), disp, citta, fonte: T(q.f).slice(0, 30), info: x.tipo === "pagina" ? info : null, im: /^[\w-]{1,80}$/.test(x.im) ? x.im : null });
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

// biglietto per il collegamento in diretta del pannello: valido 2 minuti, firmato con la password del pannello
const enc = new TextEncoder();
async function firma(env, testo) {
  const k = await crypto.subtle.importKey("raw", enc.encode("diretta:" + (env.ADMIN_PASSWORD || "")), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return [...new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(testo)))].map(b => b.toString(16).padStart(2, "0")).join("");
}
export async function biglietto(env) { const scad = Date.now() + 120e3; return scad + "." + await firma(env, String(scad)); }
export async function diretta(request, env) {
  if (!env.DIARIO || !env.ADMIN_PASSWORD) return new Response("Non disponibile", { status: 503 });
  const b = new URL(request.url).searchParams.get("b") || "", [scad, f] = b.split(".");
  if (!scad || +scad < Date.now() || !f || f !== await firma(env, scad)) return new Response("Biglietto non valido", { status: 401 });
  return env.DIARIO.get(env.DIARIO.idFromName("sito")).fetch(request);
}
export async function totali(env, request, ectx) {
  const h = { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=300", "access-control-allow-origin": "*" };
  const cache = caches.default, chiave = new Request(new URL("/api/totali", request.url).toString());
  const c = await cache.match(chiave); if (c) return c;
  let d = { online: 0, oggi: {}, ieri: {}, giorni: [] };
  try { if (env.DIARIO) d = await env.DIARIO.get(env.DIARIO.idFromName("sito")).totali(); } catch (e) {}
  try { const r = await env.ASSETS.fetch(new Request(new URL("/dati/instagram.json", request.url))); if (r.ok) { const ig = await r.json(); d = { ...d, ig: { follower: ig.follower ?? null, views: ig.views ?? null, aggiornato: ig.aggiornato || null } }; } } catch (e) {}
  const res = new Response(JSON.stringify(d), { headers: h });
  ectx?.waitUntil?.(cache.put(chiave, res.clone()));
  return res;
}
export async function avvisaPannello(env, o) { try { if (env.DIARIO) await env.DIARIO.get(env.DIARIO.idFromName("sito")).avvisa(o); } catch (e) {} }

// viste nella vetrina della home: nel Durable Object (non nel KV, che ha poche scritture gratuite al giorno)
export async function vetrinaConta(env, ims) { try { if (env.DIARIO && ims.length) await env.DIARIO.get(env.DIARIO.idFromName("sito")).vetrina(ims); } catch (e) {} }
// statistiche delle locandine per il pannello: dal Diario; la prima volta importa quelle vecchie dal KV
export async function statPannello(env) {
  const kv = async () => { const st = {}; let cursor; do { const r = await env.SERATE.list({ prefix: "st:", cursor }); for (const k of r.keys) { if (k.metadata) st[k.name.slice(3)] = k.metadata; else { const v = await env.SERATE.get(k.name); if (v) st[k.name.slice(3)] = JSON.parse(v); } } cursor = r.list_complete ? null : r.cursor; } while (cursor); return st; };
  if (!env.DIARIO) return kv();
  const o = env.DIARIO.get(env.DIARIO.idFromName("sito"));
  try {
    let t = await o.statTutte();
    if (!t.importate) { try { if (await o.statImporta(await kv())) t = await o.statTutte(); } catch (e) {} }
    return t.stat;
  } catch (e) { try { return await kv(); } catch (e2) { return {}; } }
}
export async function statConta(env, per) { if (!env.DIARIO) return false; try { await env.DIARIO.get(env.DIARIO.idFromName("sito")).statConta(per); return true; } catch (e) { return false; } }
export async function vetrinaUnisci(env, stat) {
  try { if (!env.DIARIO) return; const V = await env.DIARIO.get(env.DIARIO.idFromName("sito")).vetrinaTutte(); for (const im in V) (stat[im] ||= {}).vt = V[im]; } catch (e) {}
}
