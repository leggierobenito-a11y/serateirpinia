// GET /api/locandina/<id>: l'immagine di una locandina inviata con il modulo.
export async function onRequestGet({ params, env }) {
  const id = String(params.id || "");
  if (!env.SERATE || !/^[a-z0-9]{6,40}$/.test(id)) return new Response("Non trovata", { status: 404 });
  const { value, metadata } = await env.SERATE.getWithMetadata("img:" + id, { type: "arrayBuffer" });
  if (!value) return new Response("Non trovata", { status: 404 });
  return new Response(value, { headers: { "content-type": (metadata && metadata.tipo) || "image/webp", "cache-control": "public, max-age=86400", "x-content-type-options": "nosniff" } });
}
