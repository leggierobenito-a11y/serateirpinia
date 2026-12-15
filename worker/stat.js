// POST /api/stat: conta, per ogni locandina, quante volte viene aperta e quanti premono i pulsanti.
// Il sito manda un solo pacchetto per visita (quando si chiude o si lascia la pagina).
// I numeri si vedono in /admin.html e servono da mostrare ai locali che pagano la locandina fissata.
import { vetrinaConta, statConta } from "./diario.js";
const AZ = ["v", "pg", "nav", "shr", "cal", "ig", "sv", "dl", "vt"];
export async function onRequestPost({ request, env }) {
  const ok = new Response(null, { status: 204 });
  if (!env.SERATE) return ok;
  const ua = request.headers.get("user-agent") || "";
  if (/bot|crawl|spider|preview|facebookexternalhit|whatsapp/i.test(ua)) return ok;
  let q;
  try { q = JSON.parse((await request.text()).slice(0, 12000)); } catch { return ok; }
  if (!Array.isArray(q)) return ok;
  const per = {}, vt = new Set();
  for (const x of q.slice(0, 160)) {
    if (!Array.isArray(x) || typeof x[0] !== "string" || !/^[\w-]{1,80}$/.test(x[0]) || !AZ.includes(x[1])) continue;
    if (x[1] === "vt") { vt.add(x[0]); continue; } // vista nella vetrina della home
    (per[x[0]] ||= {})[x[1]] = 1; // ogni azione conta una volta per visita
  }
  await vetrinaConta(env, [...vt].slice(0, 80));
  const ids = Object.keys(per).slice(0, 8);
  const P = {}; for (const im of ids) P[im] = per[im];
  if (ids.length && await statConta(env, P)) return ok;
  await Promise.all(ids.map(async im => {
    const k = "st:" + im;
    const c = JSON.parse(await env.SERATE.get(k) || "{}");
    for (const a in per[im]) c[a] = (c[a] || 0) + 1;
    c.u = new Date().toISOString().slice(0, 10);
    await env.SERATE.put(k, JSON.stringify(c), { expirationTtl: 60 * 60 * 24 * 400, metadata: c }); // i numeri anche nei metadati: il pannello li legge tutti con una sola lettura
  }));
  return ok;
}
