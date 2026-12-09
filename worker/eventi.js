// GET /api/eventi: gli eventi approvati, che il sito aggiunge a quelli scritti in index.html.
import { leggiApprovati } from "./approvati.js";
export async function onRequestGet({ request, env }) {
  const L = env.SERATE ? await leggiApprovati(env, request.url) : [];
  return new Response(JSON.stringify(L), { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=60" } });
}
