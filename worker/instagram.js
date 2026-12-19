// Statistiche del profilo Instagram @serateirpinia (API ufficiali di Meta).
// La chiave sta su Cloudflare come segreto IG_TOKEN (mai nel codice). Va bene sia una chiave creata con il login di
// Instagram (inizia con "IG", la rinnoviamo noi ogni settimana e la teniamo nel KV) sia quella di un utente di
// sistema di Facebook (inizia con "EA", non scade).
// Raccolta: una volta all'ora (cron). Nel KV: "ig:dati" (ultima lettura) e "ig:storia" (follower giorno per giorno).
const V = "v21.0";
const j = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

async function chiave(env) {
  let k = null;
  try { k = await env.SERATE.get("ig:token"); } catch (e) {}
  return k || env.IG_TOKEN || "";
}
async function get(base, path, token) {
  const u = new URL(base + "/" + V + path);
  u.searchParams.set("access_token", token);
  const r = await fetch(u.toString());
  const d = await r.json().catch(() => ({}));
  if (!r.ok || d.error) { const e = new Error((d.error && d.error.message) || ("HTTP " + r.status)); e.codice = d.error && d.error.code; throw e; }
  return d;
}
const oggi = () => new Date(Date.now() + 3600e3).toISOString().slice(0, 10);

async function rinnova(env, token) {
  // solo per le chiavi del login di Instagram: durano 60 giorni, le allunghiamo ogni 7
  if (!token.startsWith("IG")) return token;
  const ult = +(await env.SERATE.get("ig:rinnovo") || 0);
  if (Date.now() - ult < 7 * 864e5) return token;
  try {
    const r = await fetch("https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=" + encodeURIComponent(token));
    const d = await r.json();
    if (d.access_token) { await env.SERATE.put("ig:token", d.access_token); await env.SERATE.put("ig:rinnovo", String(Date.now())); return d.access_token; }
  } catch (e) {}
  await env.SERATE.put("ig:rinnovo", String(Date.now()));
  return token;
}

async function totale(base, id, token, metrica, giorni) {
  const until = Math.floor(Date.now() / 1000), since = until - giorni * 86400;
  try {
    const d = await get(base, `/${id}/insights?metric=${metrica}&period=day&metric_type=total_value&since=${since}&until=${until}`, token);
    const x = d.data && d.data[0];
    return x && x.total_value ? x.total_value.value : null;
  } catch (e) { return null; }
}

export async function raccogliIG(env) {
  let token = await chiave(env);
  if (!token) return { ok: false, errore: "manca la chiave IG_TOKEN" };
  token = await rinnova(env, token);
  const IGL = token.startsWith("IG"), base = IGL ? "https://graph.instagram.com" : "https://graph.facebook.com";
  let prof;
  try {
    if (IGL) {
      const d = await get(base, "/me?fields=user_id,username,name,followers_count,follows_count,media_count,profile_picture_url", token);
      prof = { id: d.user_id || d.id, ...d };
    } else {
      const d = await get(base, "/me/accounts?fields=instagram_business_account{id,username,name,followers_count,follows_count,media_count,profile_picture_url}&limit=50", token);
      const p = (d.data || []).map(x => x.instagram_business_account).filter(Boolean);
      prof = p.find(x => /serateirpinia/i.test(x.username || "")) || p[0];
      if (!prof) throw new Error("la chiave non vede nessun profilo Instagram collegato a una Pagina");
    }
  } catch (e) {
    const err = { ok: false, errore: String(e.message || e).slice(0, 200), t: Date.now() };
    await env.SERATE.put("ig:errore", JSON.stringify(err));
    return err;
  }
  const id = prof.id, M = ["reach", "views", "profile_views", "accounts_engaged", "total_interactions", "follows_and_unfollows"];
  const g1 = {}, g7 = {}, g28 = {};
  await Promise.all(M.map(async m => { g1[m] = await totale(base, id, token, m, 1); g7[m] = await totale(base, id, token, m, 7); g28[m] = await totale(base, id, token, m, 28); }));
  let media = [];
  try {
    const d = await get(base, `/${id}/media?fields=id,caption,media_type,media_product_type,timestamp,permalink,thumbnail_url,media_url,like_count,comments_count&limit=12`, token);
    media = await Promise.all((d.data || []).map(async x => {
      const o = { id: x.id, tipo: x.media_product_type === "REELS" ? "reel" : x.media_type === "CAROUSEL_ALBUM" ? "carosello" : x.media_type === "VIDEO" ? "video" : "post",
        testo: String(x.caption || "").slice(0, 90), t: x.timestamp, url: x.permalink, img: x.thumbnail_url || (x.media_type !== "VIDEO" ? x.media_url : ""), like: x.like_count || 0, com: x.comments_count || 0 };
      for (const met of ["views,reach,saved,shares,total_interactions", "reach,saved,shares", "reach"]) {
        try { const r = await get(base, `/${x.id}/insights?metric=${met}`, token); (r.data || []).forEach(v => { o[v.name] = v.values && v.values[0] ? v.values[0].value : (v.total_value ? v.total_value.value : null); }); break; } catch (e) {}
      }
      return o;
    }));
  } catch (e) {}
  const dati = { ok: true, t: Date.now(), u: prof.username, nome: prof.name || "", foto: prof.profile_picture_url || "", follower: prof.followers_count, seguiti: prof.follows_count, post: prof.media_count, g1, g7, g28, media };
  await env.SERATE.put("ig:dati", JSON.stringify(dati));
  await env.SERATE.delete("ig:errore");
  let st = {};
  try { st = JSON.parse(await env.SERATE.get("ig:storia") || "{}"); } catch (e) {}
  if (typeof prof.followers_count === "number") {
    st[oggi()] = prof.followers_count;
    const k = Object.keys(st).sort(); while (k.length > 400) delete st[k.shift()];
    await env.SERATE.put("ig:storia", JSON.stringify(st));
  }
  return dati;
}

// per il pannello (già dentro /api/admin, che chiede la password)
export async function datiIG(env) {
  let d = null, st = {}, err = null;
  try { d = JSON.parse(await env.SERATE.get("ig:dati") || "null"); } catch (e) {}
  try { st = JSON.parse(await env.SERATE.get("ig:storia") || "{}"); } catch (e) {}
  try { err = JSON.parse(await env.SERATE.get("ig:errore") || "null"); } catch (e) {}
  return { dati: d, storia: st, errore: err, chiave: !!(env.IG_TOKEN || await env.SERATE.get("ig:token")) };
}

// /api/ig/stato: solo per controllare che il collegamento funzioni (niente dati privati, niente chiave)
export async function statoIG(env, forza) {
  const tok = !!(env.IG_TOKEN || await env.SERATE.get("ig:token"));
  if (!tok) return j({ chiave: false });
  let d = null;
  try { d = JSON.parse(await env.SERATE.get("ig:dati") || "null"); } catch (e) {}
  if (forza || !d || Date.now() - d.t > 3600e3) {
    const lock = await env.SERATE.get("ig:lock");
    if (!lock) { await env.SERATE.put("ig:lock", "1", { expirationTtl: 300 }); d = await raccogliIG(env); }
  }
  if (!d) return j({ chiave: true, ok: null });
  return j({ chiave: true, ok: !!d.ok, profilo: d.u || null, errore: d.ok ? null : d.errore, t: d.t || null });
}
