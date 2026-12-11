// GET /api/locandina/<id>: l'immagine di una locandina inviata con il modulo o aggiunta dal pannello.
// Con ?min=1 risponde con la miniatura (larga 520 px), se c'è; altrimenti con l'immagine intera.
// L'immagine di un id non cambia mai: il telefono la tiene in memoria a lungo.
export async function onRequestGet({ request, params, env }) {
  const id = String(params.id || "");
  const no = () => new Response("Non trovata", { status: 404, headers: { "cache-control": "no-store" } });
  if (!env.SERATE || !/^[a-z0-9]{6,40}$/.test(id)) return no();
  const min = request && new URL(request.url).searchParams.has("min");
  let r = min ? await env.SERATE.getWithMetadata("imgmin:" + id, { type: "arrayBuffer" }) : null;
  if (!r || !r.value) r = await env.SERATE.getWithMetadata("img:" + id, { type: "arrayBuffer" });
  if (!r || !r.value) return no();
  return new Response(r.value, { headers: { "content-type": (r.metadata && r.metadata.tipo) || "image/webp", "cache-control": "public, max-age=31536000, immutable", "x-content-type-options": "nosniff" } });
}
