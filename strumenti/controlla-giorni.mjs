// Controllo automatico dei giorni nelle schede (sito, pannello e in attesa): giorno della settimana giusto e giorni scritti
// nella descrizione uguali a quelli in cui la scheda compare. Non cambia niente: elenca solo le schede da guardare con la locandina davanti.
// Uso: curl -s https://serateirpinia.it/api/eventi > /tmp/api.json && node strumenti/controlla-giorni.mjs /tmp/api.json [AAAA-MM-GG] [passati]
import { readFileSync } from 'node:fs';
import { leggiApprovati } from '../worker/approvati.js';
const [, , api, oggi = new Date().toISOString().slice(0, 10), passati] = process.argv, qui = new URL('..', import.meta.url), leggi = f => readFileSync(new URL(f, qui), 'utf8');
const KV = JSON.parse(readFileSync(api, 'utf8')), ANNO = +oggi.slice(0, 4), MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'], GG = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'];
const giorno = t => new Date(t).toISOString().slice(0, 10), ms = d => Date.parse(d + 'T12:00:00Z');
const env = { SERATE: { get: async () => JSON.stringify(KV) }, ASSETS: { fetch: async r => { try { return new Response(leggi('.' + new URL(r.url).pathname)); } catch { return new Response('', { status: 404 }); } } } };
const P = await leggiApprovati(env, 'https://serateirpinia.it/'), S = leggi('index.html').split('\n').filter(l => /^\s*\{"?s"?:"20/.test(l)).map(l => Function('return ' + l.trim().replace(/,$/, ''))());
const VIA = JSON.parse(leggi('dati/correzioni.json')).togli || [], C = JSON.parse(leggi('dati/candidati.json')).candidati.filter(c => !VIA.includes(c.im) && !P.some(p => p.id === c.im));
let n = 0, k = 0;
for (const [dove, L] of [['pannello', P], ['sito', S], ['in attesa', C]]) for (const e of L) {
  if ((e.e || e.s) < oggi) continue; n++;
  const T = (e.h || '') + '\n' + (e.x || ''), D = new Set(), no = [], a = ms(e.s) - 40 * 864e5, b = ms(e.e || e.s) + 40 * 864e5;
  // tutte le date possibili vicine all'evento con quel numero (e quel mese, se c'è)
  const date = (g, m) => { const o = []; for (let y = ANNO - 1; y <= ANNO + 1; y++) for (let i = 0; i < 12; i++) { if (m && MESI[i] !== m) continue; const d = y + '-' + String(i + 1).padStart(2, '0') + '-' + String(g).padStart(2, '0'); if (!isNaN(ms(d)) && giorno(ms(d)) === d && ms(d) >= a && ms(d) <= b) o.push(d); } return o; };
  for (const m of T.matchAll(/(?<![a-zà-ù])(luned[iì]|marted[iì]|mercoled[iì]|gioved[iì]|venerd[iì]|sabato|domenica|lun|mar|mer|gio|ven|sab|dom)\.? (\d{1,2})(?!\d|[:.]\d)(?:°)?(?: (gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre))?/gi)) {
    const ok = date(+m[2], m[3] && m[3].toLowerCase()).filter(d => GG[new Date(ms(d)).getUTCDay()] === m[1].slice(0, 3).toLowerCase());
    if (!ok.length) no.push('«' + m[0] + '» non torna'); else D.add(ok.find(d => (e.r || [[e.s, e.e || e.s]]).some(([x, y]) => x <= d && d <= y)) || ok[0]);
  }
  for (const m of T.matchAll(/(?<![\d:.])(\d{1,2}) (gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre)/gi)) { const o = date(+m[1], m[2].toLowerCase()); if (o.length) D.add(o[0]); }
  const R = e.r || [[e.s, e.e || e.s]], dentro = d => R.some(([x, y]) => x <= d && d <= y), v = d => d.slice(8) + '/' + d.slice(5, 7), out = [...no];
  const fuori = [...D].filter(d => d >= oggi && !dentro(d)).sort(); if (fuori.length) out.push('nel testo ma la scheda non compare: ' + fuori.map(v).join(' '));
  if (e.r) { const vuoti = []; for (const [x, y] of e.r) for (let t = ms(x); t <= ms(y); t += 864e5) if (giorno(t) >= oggi && !D.has(giorno(t))) vuoti.push(v(giorno(t))); if (vuoti.length) out.push('la scheda compare ma nel testo non c’è: ' + vuoti.join(' '));
    if (e.r[0][0] !== e.s || e.r[e.r.length - 1][1] !== (e.e || e.s)) out.push('s/e diversi da r'); }
  else if (e.e && e.e !== e.s && D.size > 2) { let tot = 0; for (let t = Math.max(ms(e.s), ms(oggi)); t <= ms(e.e); t += 864e5) if (!D.has(giorno(t))) tot++; if (tot) out.push('compare tutti i giorni, ma nel testo ne mancano ' + tot + ': servono i giorni precisi (r)?'); }
  if (passati) { const w = [...D].filter(d => d < oggi).sort(); if (w.length) out.push('già passati nel testo: ' + w.map(v).join(' ')); }
  if (out.length) { k++; console.log(dove + ' ' + (e.id || e.im) + ' (' + e.n.slice(0, 40) + ', ' + e.z + '): ' + out.join('; ')); }
}
console.log(n + ' schede controllate, ' + k + ' da guardare');
