// Diario in diretta: ogni azione delle persone sul sito (pagine, pulsanti, ricerche, filtri, locandine, mappa).
// Anonimo: nessun IP, nessun nome; solo un codice a caso per visitatore, il tipo di dispositivo e la città approssimativa.
// Vive in un Durable Object con SQLite (piano gratuito di Cloudflare). Si tengono gli ultimi 45 giorni.
import { DurableObject } from "cloudflare:workers";
import { nuoveChiavi, invia as pushInviaUno } from "./push.js";

const GIORNI = 45;
const oraRoma = t => +new Date(t).toLocaleString("en-GB", { timeZone: "Europe/Rome", hour: "2-digit", hourCycle: "h23" });
const giornoRoma = t => new Date(t).toLocaleDateString("sv-SE", { timeZone: "Europe/Rome" });
// istante della mezzanotte italiana del giorno g (AAAA-MM-GG), giusto anche con l'ora legale
const mezzanotte = g => { for (const o of ["+01:00", "+02:00"]) { const t = Date.parse(g + "T00:00:00" + o); if (giornoRoma(t) === g && oraRoma(t) === 0) return t; } return Date.parse(g + "T00:00:00+01:00"); };

// visite per giorno della settimana, a partire dai conteggi per giorno (R = righe di "giorni" in ordine di data)
const piuGiorni = (g, n) => new Date(Date.parse(g + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const estremi = m => { const g1 = m + "-01", [y, k] = m.split("-").map(Number); return [g1, m + "-" + String(new Date(Date.UTC(y, k, 0)).getUTCDate()).padStart(2, "0")]; };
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
    // pulizia ogni tanto (prima si mettono al sicuro i mesi finiti: dopo 45 giorni il diario si cancella)
    if (Math.random() < 0.02) {
      try { this.mesiChiudi(); } catch (e) { console.log("mesi", e && e.message); }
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
    this.statTab(); this.mesiTab(); const u = new Date().toISOString().slice(0, 10), m = giornoRoma(Date.now()).slice(0, 7);
    for (const im in per) { for (const a in per[im]) { this.sql.exec("INSERT INTO stat(im,a,n) VALUES(?,?,1) ON CONFLICT(im,a) DO UPDATE SET n=n+1", im, a); this.statMese(m, im, a); } this.sql.exec("INSERT OR REPLACE INTO statu(im,u) VALUES(?,?)", im, u); }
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
  async vetrina(ims) { this.mesiTab(); const m = giornoRoma(Date.now()).slice(0, 7); for (const im of ims) { this.sql.exec("INSERT INTO vetrina(im,n) VALUES(?,1) ON CONFLICT(im) DO UPDATE SET n=n+1", im); this.statMese(m, im, "vt"); } await this.avvisa({ vt: ims }); return ims.length; }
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
  modiTra(da, a) {
    const c = {};
    for (const r of this.sql.exec("SELECT v, fonte, info FROM log WHERE tipo='pagina' AND t >= ? AND t < ?", da, a)) {
      let i = {}; try { i = JSON.parse(r.info || "{}"); } catch (e) {}
      const k = String(i.app) === "1" || r.fonte === "App" ? "App installata" : (i.b || "Non indicato");
      (c[k] = c[k] || new Set()).add(r.v);
    }
    // una persona conta una volta sola: se ha usato anche l'app, conta come app
    const app = c["App installata"] || new Set();
    for (const k in c) if (k !== "App installata") for (const v of app) c[k].delete(v);
    return Object.entries(c).map(([k, s]) => ({ k, n: s.size })).filter(x => x.n).sort((a, b) => b.n - a.n);
  }
  // quante persone usano l'app installata o un browser (da info delle pagine aperte), rifatto al massimo una volta l'ora
  modi() {
    const ora = Date.now();
    if (this._modi && ora - this._modi.t < 3600e3) return this._modi.d;
    const inizio = (g) => mezzanotte(giornoRoma(ora - g * 864e5));
    const q = da => this.modiTra(da, ora + 864e5);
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
      giorni: this.sql.exec("SELECT g, visite, persone, pagine, azioni FROM giorni WHERE g >= ? ORDER BY g", g30).toArray(),
      settimana: settimanaDa(this.sql.exec("SELECT g, visite, persone, pagine FROM giorni ORDER BY g").toArray(), oggi),
      ore: {
        oggi: this.sql.exec("SELECT h, visite, pagine, azioni FROM ore WHERE g = ? ORDER BY h", oggi).toArray(),
        ieri: this.sql.exec("SELECT h, visite, pagine, azioni FROM ore WHERE g = ? ORDER BY h", ieri).toArray(),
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
  // ===== statistiche mese per mese =====
  // statm: le azioni su ogni locandina divise per mese ("stat" e "vetrina" tengono solo il totale di sempre).
  // mesi:  la fotografia di un mese finito, con quello che la pulizia del diario farebbe perdere (persone diverse, fonti, città,
  //        ricerche, pagine, dispositivi). Tutto il resto (visite, azioni, ore, app, banner, notifiche) sta in tabelle che non si cancellano mai.
  mesiTab() {
    if (this._mt) return;
    this.statTab();
    this.sql.exec("CREATE TABLE IF NOT EXISTS statm(m TEXT, im TEXT, a TEXT, n INTEGER DEFAULT 0, PRIMARY KEY(m,im,a)) WITHOUT ROWID");
    this.sql.exec("CREATE TABLE IF NOT EXISTS mesi(m TEXT PRIMARY KEY, j TEXT, t INTEGER)");
    if (!this.sql.exec("SELECT 1 FROM meta WHERE k='statm_ok'").toArray().length) {
      // il sito è nato a dicembre 2026 e i conteggi per mese partono nello stesso mese: i totali di adesso sono tutti di dicembre
      const m = giornoRoma(Date.now()).slice(0, 7);
      if (m === "2026-12") {
        this.sql.exec("INSERT OR IGNORE INTO statm(m,im,a,n) SELECT ?, im, a, n FROM stat WHERE n > 0 AND a <> 'vt'", m);
        this.sql.exec("INSERT OR IGNORE INTO statm(m,im,a,n) SELECT ?, im, 'vt', n FROM vetrina WHERE n > 0", m);
      }
      this.sql.exec("INSERT OR REPLACE INTO meta(k,v) VALUES('statm_ok', ?)", m);
    }
    this._mt = 1;
  }
  statMese(m, im, a) { this.sql.exec("INSERT INTO statm(m,im,a,n) VALUES(?,?,?,1) ON CONFLICT(m,im,a) DO UPDATE SET n=n+1", m, im, a); }
  // persone diverse del mese, e in quanti giorni diversi sono venute (1, 2, 3…)
  mesePresenze(g1, g2) {
    const fedeli = this.sql.exec("SELECT x.c g, COUNT(*) n FROM (SELECT v, COUNT(*) c FROM vg WHERE g >= ? AND g <= ? GROUP BY v) x GROUP BY x.c ORDER BY x.c", g1, g2).toArray();
    return { persone: fedeli.reduce((s, r) => s + r.n, 0), fedeli };
  }
  // la parte pesante di un mese: rilegge il diario
  mesePieno(m) {
    const [g1, g2] = estremi(m), da = mezzanotte(g1), a = mezzanotte(piuGiorni(g2, 1));
    const righe = (q, ...b) => this.sql.exec(q, ...b).toArray(), uno = (q, ...b) => righe(q, ...b)[0] || {};
    const cls = (campo, conta, altro, n) => righe("SELECT " + campo + " k, COUNT(" + conta + ") n FROM log WHERE t >= ? AND t < ? " + altro + " GROUP BY k ORDER BY n DESC, k LIMIT " + n, da, a);
    const lt = uno("SELECT MIN(t) t FROM log").t;
    return {
      ...this.mesePresenze(g1, g2),
      fonti: cls("fonte", "DISTINCT s", "AND fonte <> ''", 12),
      citta: cls("citta", "DISTINCT v", "AND citta <> ''", 15),
      ricerche: cls("lower(trim(cosa))", "*", "AND tipo = 'cerca'", 20),
      zone: cls("cosa", "*", "AND tipo = 'zona' AND cosa NOT LIKE 'Tutte%'", 12),
      pagine: cls("CASE WHEN instr(pag,'?') > 0 THEN substr(pag, 1, instr(pag,'?') - 1) ELSE pag END", "*", "AND tipo = 'pagina'", 15),
      disp: cls("disp", "DISTINCT v", "AND disp <> ''", 8),
      modi: this.modiTra(da, a),
      // tempo passato sul sito: somma delle pause tra un'azione e l'altra della stessa visita (le pause oltre 5 minuti non contano)
      attivo: Math.round((uno("SELECT SUM(MIN(d, 300000)) ms FROM (SELECT t - LAG(t) OVER (PARTITION BY s ORDER BY t) d FROM log WHERE t >= ? AND t < ? AND s <> '?') WHERE d > 0", da, a).ms || 0) / 1000),
      // il diario copriva già tutto il mese? (falso solo se una parte era già stata cancellata)
      intero: lt == null || lt <= da || giornoRoma(lt) <= (uno("SELECT MIN(g) g FROM giorni WHERE g >= ?", g1).g || g1),
    };
  }
  // mette al sicuro i mesi finiti (una volta sola per mese)
  mesiChiudi() {
    this.mesiTab();
    const ora = Date.now(), corrente = giornoRoma(ora).slice(0, 7);
    if (this._chiusi === corrente) return;
    const fatti = new Set(this.sql.exec("SELECT m FROM mesi").toArray().map(r => r.m));
    for (const { m } of this.sql.exec("SELECT DISTINCT substr(g,1,7) m FROM giorni ORDER BY m").toArray())
      if (m < corrente && !fatti.has(m)) this.sql.exec("INSERT OR IGNORE INTO mesi(m,j,t) VALUES(?,?,?)", m, JSON.stringify(this.mesePieno(m)), ora);
    this._chiusi = corrente;
  }
  // tutto quello che serve alla sezione «Mesi» del pannello. Numeri di visite, azioni, locandine e app sempre freschi;
  // la parte pesante del mese in corso si rifà al massimo una volta l'ora
  mese(chiesto) {
    this.mesiChiudi(); this.pushTabelle();
    const ora = Date.now(), oggi = giornoRoma(ora), corrente = oggi.slice(0, 7);
    const righe = (q, ...b) => this.sql.exec(q, ...b).toArray(), uno = (q, ...b) => righe(q, ...b)[0] || {};
    const elenco = righe("SELECT substr(g,1,7) m, SUM(visite) visite, SUM(pagine) pagine, SUM(azioni) azioni, MIN(g) dal, MAX(g) al, COUNT(*) attivi FROM giorni WHERE g <= ? GROUP BY 1 ORDER BY 1", oggi);
    if (!elenco.some(x => x.m === corrente)) elenco.push({ m: corrente, visite: 0, pagine: 0, azioni: 0, dal: oggi, al: oggi, attivi: 0 });
    const m = elenco.some(x => x.m === chiesto) ? chiesto : corrente, inCorso = m === corrente;
    const foto = {}; for (const r of righe("SELECT m, j FROM mesi")) { try { foto[r.m] = JSON.parse(r.j); } catch (e) {} }
    if (!this._me || this._me.m !== corrente || ora - this._me.t > 3600e3) this._me = { m: corrente, t: ora, d: this.mesePieno(corrente) };
    foto[corrente] = Object.assign({}, this._me.d, this.mesePresenze(...estremi(corrente)));
    const nuove = Object.fromEntries(righe("SELECT substr(primo,1,7) m, COUNT(*) n FROM vis GROUP BY 1").map(r => [r.m, r.n]));
    const app = Object.fromEntries(righe("SELECT substr(primo,1,7) m, COUNT(*) n FROM app GROUP BY 1").map(r => [r.m, r.n]));
    for (const x of elenco) { x.persone = (foto[x.m] || {}).persone || 0; x.nuove = nuove[x.m] || 0; x.app = app[x.m] || 0; }
    const [g1, g2] = estremi(m), fine = inCorso ? oggi : g2, da = mezzanotte(g1), a = mezzanotte(piuGiorni(g2, 1));
    // il mese prima: per il mese in corso si confrontano gli stessi giorni già finiti (dal primo a ieri, perché oggi è a metà), per un mese finito il mese intero
    const ieri = piuGiorni(oggi, -1), mp = piuGiorni(g1, -1).slice(0, 7), [p1, p2] = estremi(mp), pi = p1.slice(0, 8) + ieri.slice(8), pf = inCorso && pi < p2 ? pi : p2;
    let prima = null, finora = null;
    if (elenco.some(x => x.m === mp) && (!inCorso || ieri >= g1)) {
      if (inCorso) finora = { a: ieri, persone: uno("SELECT COUNT(DISTINCT v) n FROM vg WHERE g >= ? AND g <= ?", g1, ieri).n || 0, tipi: righe("SELECT tipo, SUM(n) n FROM tg WHERE g >= ? AND g <= ? GROUP BY tipo", g1, ieri) };
      const s = uno("SELECT COALESCE(SUM(visite),0) visite, COALESCE(SUM(pagine),0) pagine, COALESCE(SUM(azioni),0) azioni, MIN(g) dal FROM giorni WHERE g >= ? AND g <= ?", p1, pf);
      prima = Object.assign(s, { m: mp, da: p1, a: pf, intero: pf === p2,
        persone: pf === p2 ? (foto[mp] || {}).persone || 0 : uno("SELECT COUNT(DISTINCT v) n FROM vg WHERE g >= ? AND g <= ?", p1, pf).n || 0,
        nuove: uno("SELECT COUNT(*) n FROM vis WHERE primo >= ? AND primo <= ?", p1, pf).n || 0,
        app: uno("SELECT COUNT(*) n FROM app WHERE primo >= ? AND primo <= ?", p1, pf).n || 0,
        tipi: righe("SELECT tipo, SUM(n) n FROM tg WHERE g >= ? AND g <= ? GROUP BY tipo", p1, pf) });
    }
    // quando vengono: 7 giorni (lunedì = 0) per 24 ore, solo sui giorni finiti (servono per la media)
    const calore = Array.from({ length: 7 }, () => Array(24).fill(0)), ore = Array.from({ length: 24 }, (_, h) => ({ h, visite: 0, pagine: 0, azioni: 0 }));
    for (const r of righe("SELECT g, h, visite, pagine, azioni FROM ore WHERE g >= ? AND g <= ?", g1, g2)) { if (!inCorso || r.g < oggi) calore[gSett(r.g)][r.h] += r.visite; const o = ore[r.h]; o.visite += r.visite; o.pagine += r.pagine; o.azioni += r.azioni; }
    const loc = {}; for (const r of righe("SELECT im, a, n FROM statm WHERE m = ?", m)) (loc[r.im] ||= {})[r.a] = r.n;
    const f = foto[m] || {};
    return {
      m, oggi, inCorso, da: g1, a: g2, fine, mesi: elenco, prima, finora,
      tot: elenco.find(x => x.m === m),
      giorni: righe("SELECT g, visite, persone, pagine, azioni FROM giorni WHERE g >= ? AND g <= ? ORDER BY g", g1, g2),
      appGiorni: righe("SELECT primo g, COUNT(*) n FROM app WHERE primo >= ? AND primo <= ? GROUP BY primo ORDER BY primo", g1, g2),
      nuoveGiorni: righe("SELECT primo g, COUNT(*) n FROM vis WHERE primo >= ? AND primo <= ? GROUP BY primo ORDER BY primo", g1, g2),
      ore, calore,
      tipi: righe("SELECT tipo, SUM(n) n FROM tg WHERE g >= ? AND g <= ? GROUP BY tipo ORDER BY n DESC", g1, g2),
      loc,
      persone: { fedeli: f.fedeli || [], attivo: f.attivo || 0, intero: f.intero !== false },
      fonti: f.fonti || [], citta: f.citta || [], ricerche: f.ricerche || [], zone: f.zone || [], pagine: f.pagine || [], disp: f.disp || [], modi: f.modi || [],
      ev: righe("SELECT k, SUM(n) n FROM ev WHERE g >= ? AND g <= ? GROUP BY k ORDER BY n DESC", g1, g2),
      push: {
        nuovi: uno("SELECT COUNT(*) n FROM push WHERE creato >= ? AND creato < ?", da, a).n || 0,
        tolti: uno("SELECT COUNT(*) n FROM pushvia WHERE t >= ? AND t < ?", da, a).n || 0,
        invii: righe("SELECT id, t, tipo, titolo, dest, ok, ko, viste, aperte FROM pushinv WHERE tipo <> 'prova' AND t >= ? AND t < ? ORDER BY id DESC LIMIT 60", da, a),
      },
      banner: righe("SELECT s, sp, SUM(v) v, SUM(c) c FROM banner WHERE g >= ? AND g <= ? GROUP BY s, sp ORDER BY v DESC", g1, g2),
      agg: inCorso ? this._me.t : ora, ora,
    };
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
  // ===== avvisi del pannello: chi gestisce il sito viene avvisato appena arriva un evento da approvare =====
  // Elenco a parte da quello del pubblico: qui non arrivano le notifiche per tutti, e questi avvisi non arrivano a nessun altro.
  admTabelle() {
    if (this._at) return; this._at = 1;
    // via: 0 = attivo · 1 = spento dal pannello · 2 = non vale più (app tolta o notifiche spente dal telefono)
    this.sql.exec("CREATE TABLE IF NOT EXISTS pushadm(id TEXT PRIMARY KEY, ep TEXT, p256dh TEXT, auth TEXT, disp TEXT, app INTEGER DEFAULT 0, creato INTEGER, visto INTEGER, stato INTEGER, st_t INTEGER, via INTEGER DEFAULT 0)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS pushadmcoda(k TEXT, id TEXT, corpo TEXT, t INTEGER, prove INTEGER DEFAULT 0, PRIMARY KEY(k,id))");
  }
  // auto = riconferma che il telefono fa da solo quando si apre il pannello; era = il suo codice di prima, se l'iscrizione è cambiata
  async admIscrivi(o) {
    this.admTabelle();
    const riga = x => this.sql.exec("SELECT * FROM pushadm WHERE id=?", x).toArray()[0];
    const id = await hashEp(o.ep), ora = Date.now(), c = riga(id), v = o.era && o.era !== id ? riga(o.era) : null;
    if (o.auto && (c || v) && (c || v).via === 1) return { ok: true, attivo: false }; // spento da un altro dispositivo: resta spento
    if (o.auto && c && c.via === 2 && !o.rifatta) return { ok: true, attivo: false, rifai: true }; // Apple o Google non la accettano più: il telefono ne fa una nuova
    this.sql.exec(`INSERT INTO pushadm(id,ep,p256dh,auth,disp,app,creato,visto,via) VALUES(?,?,?,?,?,?,?,?,0)
      ON CONFLICT(id) DO UPDATE SET ep=excluded.ep, p256dh=excluded.p256dh, auth=excluded.auth, disp=excluded.disp, app=excluded.app, visto=excluded.visto, via=0`,
      id, o.ep, o.p256dh, o.auth, o.disp, o.app ? 1 : 0, v ? v.creato : ora, ora);
    if (v) this.sql.exec("DELETE FROM pushadm WHERE id=?", o.era);
    return { ok: true, attivo: true, id };
  }
  async admVia(id) {
    this.admTabelle(); id = String(id).slice(0, 80);
    this.sql.exec("UPDATE pushadm SET via=1 WHERE id=?", id); this.sql.exec("DELETE FROM pushadmcoda WHERE id=?", id);
    return { ok: true };
  }
  admElenco() { this.admTabelle(); return this.sql.exec("SELECT id, disp, app, creato, visto, stato, st_t FROM pushadm WHERE via=0 ORDER BY creato DESC").toArray(); }
  // mette in coda un avviso per i telefoni del pannello (uno = solo quel telefono); l'invio vero lo fa alarm()
  async admManda(o) {
    this.admTabelle();
    const L = o.uno ? this.sql.exec("SELECT id FROM pushadm WHERE via=0 AND id=?", String(o.uno)).toArray() : this.sql.exec("SELECT id FROM pushadm WHERE via=0 LIMIT 20").toArray();
    for (const d of L) this.sql.exec("INSERT OR REPLACE INTO pushadmcoda(k,id,corpo,t,prove) VALUES(?,?,?,?,0)", String(o.k).slice(0, 80), d.id, JSON.stringify(o.corpo), Date.now());
    if (L.length) await this.ctx.storage.setAlarm(Date.now() + 50);
    return { ok: !!L.length, dest: L.length };
  }
  // invia gli avvisi in coda; se Apple o Google sono occupati riprova dopo 10 secondi, 1, 5 e 30 minuti. Ritorna quando riprovare (null = finito)
  async admCoda(k) {
    this.admTabelle();
    const R = this.sql.exec("SELECT c.k, c.id, c.corpo, c.prove, p.ep, p.p256dh, p.auth FROM pushadmcoda c JOIN pushadm p ON p.id=c.id AND p.via=0 WHERE c.t<=? LIMIT 20", Date.now()).toArray();
    await Promise.all(R.map(async r => {
      const x = await pushInviaUno(r, JSON.parse(r.corpo), k, { urgenza: "high", ttl: 3 * 86400 }), attesa = [10, 60, 300, 1800][r.prove];
      this.sql.exec("UPDATE pushadm SET stato=?, st_t=? WHERE id=?", x.stato || 0, Date.now(), r.id);
      if (x.via) this.sql.exec("UPDATE pushadm SET via=2 WHERE id=? AND via=0", r.id);
      if (!x.ok && !x.via && attesa && (!x.stato || x.stato === 429 || x.stato >= 500)) this.sql.exec("UPDATE pushadmcoda SET prove=prove+1, t=? WHERE k=? AND id=?", Date.now() + attesa * 1000, r.k, r.id);
      else this.sql.exec("DELETE FROM pushadmcoda WHERE k=? AND id=?", r.k, r.id);
    }));
    this.sql.exec("DELETE FROM pushadmcoda WHERE id NOT IN (SELECT id FROM pushadm WHERE via=0)");
    return this.sql.exec("SELECT MIN(t) t FROM pushadmcoda").one().t;
  }
  async alarm() {
    this.pushTabelle();
    const k = await this.pushChiavi();
    let poi = null; try { poi = await this.admCoda(k); } catch (e) { console.log("avvisi del pannello", e && e.message); }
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
    else if (poi) await this.ctx.storage.setAlarm(Math.max(Date.now() + 1000, poi));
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
    this.pushTabelle(); this.mesiTab();
    const oggi = giornoRoma(ora), ieri = giornoRoma(ora - 864e5), g7 = giornoRoma(ora - 6 * 864e5), g30 = giornoRoma(ora - 29 * 864e5);
    const uno = (q, ...b) => this.sql.exec(q, ...b).toArray()[0] || {};
    const giorno = g => uno("SELECT visite, azioni, persone FROM giorni WHERE g=?", g);
    const o = giorno(oggi), y = giorno(ieri);
    // un mese intero (o fino a oggi): visite e azioni dai giorni, persone diverse dalle presenze o, se già pulite, dalla fotografia del mese
    const mese = m => { const [g1, g2] = estremi(m), x = uno("SELECT COUNT(*) gg, COALESCE(SUM(visite),0) visite, COALESCE(SUM(azioni),0) azioni FROM giorni WHERE g >= ? AND g <= ?", g1, g2); if (!x.gg) return null;
      let p = null; const f = uno("SELECT j FROM mesi WHERE m=?", m).j; if (f) try { p = JSON.parse(f).persone; } catch (e) {}
      return { m, persone: p ?? (uno("SELECT COUNT(DISTINCT v) n FROM vg WHERE g >= ? AND g <= ?", g1, g2).n || 0), visite: x.visite, azioni: x.azioni }; };
    const mm = oggi.slice(0, 7), qui = mese(mm);
    const d = {
      online: uno("SELECT COUNT(DISTINCT v) n FROM log WHERE t > ?", ora - 5 * 60e3).n || 0,
      oggi: { persone: o.persone || 0, visite: o.visite || 0, azioni: o.azioni || 0 },
      ieri: { persone: y.persone || 0, visite: y.visite || 0, azioni: y.azioni || 0 },
      // ieri fino a quest'ora, per confrontare oggi alla pari
      ieriOra: { h: oraRoma(ora), ...uno("SELECT COUNT(DISTINCT NULLIF(v,'?')) persone, COUNT(DISTINCT NULLIF(s,'?')) visite FROM log WHERE t >= ? AND t < ?", mezzanotte(ieri), ora - 864e5) },
      sett: uno("SELECT COUNT(DISTINCT v) n FROM vg WHERE g >= ? AND g <= ?", g7, oggi).n || 0,
      persone: +(uno("SELECT v FROM meta WHERE k='persone_tot'").v || 0),
      app: uno("SELECT COUNT(*) n FROM app").n || 0,
      appOggi: uno("SELECT COUNT(*) n FROM app WHERE primo>=?", oggi).n || 0,
      notifiche: uno("SELECT COUNT(*) n FROM push").n || 0,
      giorni: this.sql.exec("SELECT g, persone FROM giorni WHERE g >= ? ORDER BY g", g7).toArray(),
      mese: qui ? qui.persone : 0,
      mesi: [qui, mese(piuGiorni(mm + "-01", -1).slice(0, 7))].filter(Boolean),
      trenta: uno("SELECT COUNT(DISTINCT v) n FROM vg WHERE g >= ? AND g <= ?", g30, oggi).n || 0,
      visite7: uno("SELECT COALESCE(SUM(visite),0) n FROM giorni WHERE g >= ?", g7).n || 0,
      azioni7: uno("SELECT COALESCE(SUM(azioni),0) n FROM giorni WHERE g >= ?", g7).n || 0,
      nuovi30: uno("SELECT COUNT(*) n FROM vis WHERE primo >= ?", g30).n || 0,
      nuoviOggi: uno("SELECT COUNT(*) n FROM vis WHERE primo >= ?", oggi).n || 0,
      // da dove arrivano oggi (solo il nome della fonte e quante visite)
      fonti: this.sql.exec("SELECT fonte, COUNT(DISTINCT s) n FROM log WHERE t > ? AND fonte <> '' GROUP BY fonte ORDER BY n DESC LIMIT 5", mezzanotte(oggi)).toArray(),
      // in più per il widget: azioni di oggi per tipo, visite per ora, locandine più aperte oggi (solo il titolo pubblico), banner
      tipiOggi: Object.fromEntries(this.sql.exec("SELECT tipo, n FROM tg WHERE g=?", oggi).toArray().map(r => [r.tipo, r.n])),
      ore: this.sql.exec("SELECT h, visite FROM ore WHERE g=? ORDER BY h", oggi).toArray(),
      top: this.sql.exec("SELECT cosa, MAX(im) im, COUNT(*) n FROM log WHERE t > ? AND tipo='locandina' AND cosa <> '' GROUP BY cosa ORDER BY n DESC, cosa LIMIT 5", mezzanotte(oggi)).toArray(),
      banner: uno("SELECT COALESCE(SUM(v),0) v, COALESCE(SUM(c),0) c FROM banner WHERE g=?", oggi),
      t: ora,
    };
    this._tot = { t: ora, d };
    return d;
  }
  async pushStat() {
    this.pushTabelle();
    const ora = Date.now(), uno = (q, ...b) => this.sql.exec(q, ...b).one(), oggi = giornoRoma(ora), g7 = giornoRoma(ora - 6 * 864e5), g30 = giornoRoma(ora - 29 * 864e5);
    const inizio = mezzanotte;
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
      avvisi: this.admElenco(),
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

// statistiche di un mese (AAAA-MM; vuoto = mese in corso) per la sezione «Mesi» del pannello
export async function leggiMese(env, m) {
  if (!env.DIARIO) return { manca: true };
  return env.DIARIO.get(env.DIARIO.idFromName("sito")).mese(/^\d{4}-(0[1-9]|1[0-2])$/.test(m || "") ? m : "");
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
  // quanti eventi inviati dagli organizzatori aspettano una risposta (solo il numero)
  try { let n = 0, cursor; do { const r = await env.SERATE.list({ prefix: "p:", cursor }); n += r.keys.length; cursor = r.list_complete ? null : r.cursor; } while (cursor); d = { ...d, attesa: n }; } catch (e) {}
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
