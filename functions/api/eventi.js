// GET /api/eventi: gli eventi approvati, che il sito aggiunge a quelli scritti in index.html.
export async function onRequestGet({ env }) {
  const L = env.SERATE ? JSON.parse(await env.SERATE.get("approvati") || "[]") : [];
  return new Response(JSON.stringify(L), { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=60" } });
}
