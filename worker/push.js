// Notifiche push (Web Push standard, senza servizi esterni a pagamento).
// Le chiavi VAPID vengono create una volta sola dentro Cloudflare e restano lì: la chiave privata non esce mai.
// Cifratura del messaggio: RFC 8291 (aes128gcm). Firma: JWT ES256 (RFC 8292).
const enc = new TextEncoder();
export const b64u = buf => { let s = ""; for (const x of new Uint8Array(buf)) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
export const deb64u = s => { s = String(s).replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
const unisci = (...a) => { const n = a.reduce((x, y) => x + y.length, 0), o = new Uint8Array(n); let i = 0; for (const p of a) { o.set(p, i); i += p.length; } return o; };

// nuove chiavi VAPID: {pub: base64url della chiave pubblica non compressa (65 byte), jwk: chiave privata}
export async function nuoveChiavi() {
  const k = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  return { pub: b64u(await crypto.subtle.exportKey("raw", k.publicKey)), jwk: await crypto.subtle.exportKey("jwk", k.privateKey) };
}

async function hkdf(salt, ikm, info, n) {
  const k = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, k, n * 8));
}

// cifra il testo per un iscritto (p256dh e auth in base64url, come li dà il browser)
export async function cifra(testo, p256dh, auth) {
  const ua = deb64u(p256dh), segreto = deb64u(auth);
  const loc = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const locPub = new Uint8Array(await crypto.subtle.exportKey("raw", loc.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", ua, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const condiviso = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, loc.privateKey, 256));
  const ikm = await hkdf(segreto, condiviso, unisci(enc.encode("WebPush: info\0"), ua, locPub), 32);
  const sale = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(sale, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(sale, ikm, enc.encode("Content-Encoding: nonce\0"), 12);
  const k = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const chiaro = unisci(enc.encode(testo), new Uint8Array([2]));
  const cifrato = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, k, chiaro));
  const rs = new Uint8Array(4); new DataView(rs.buffer).setUint32(0, 4096);
  return unisci(sale, rs, new Uint8Array([locPub.length]), locPub, cifrato);
}

// firma VAPID per il servizio push dell'iscritto (Apple, Google, Mozilla…)
export async function vapid(endpoint, chiavi) {
  const aud = new URL(endpoint).origin;
  const h = b64u(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const c = b64u(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: "https://serateirpinia.it" })));
  const k = await crypto.subtle.importKey("jwk", chiavi.jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const firma = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, k, enc.encode(h + "." + c));
  return "vapid t=" + h + "." + c + "." + b64u(firma) + ", k=" + chiavi.pub;
}

// invia una notifica a un iscritto. Ritorna {ok, via} (via = l'iscrizione non vale più e va tolta)
// opz: ttl = per quanti secondi il servizio la conserva se il telefono è spento, urgenza = "normal" o "high" (subito, anche con il telefono in risparmio)
export async function invia(sub, dati, chiavi, opz = {}) {
  try {
    const corpo = await cifra(JSON.stringify(dati), sub.p256dh, sub.auth);
    const r = await fetch(sub.ep, {
      method: "POST",
      headers: { Authorization: await vapid(sub.ep, chiavi), TTL: String(opz.ttl || 86400), Urgency: opz.urgenza || "normal", "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream" },
      body: corpo,
    });
    if (r.status >= 300) console.log("push rifiutata", r.status, new URL(sub.ep).host, (await r.text().catch(() => "")).slice(0, 200));
    return { ok: r.status >= 200 && r.status < 300, via: r.status === 404 || r.status === 410, stato: r.status };
  } catch (e) { console.log("push errore", e && e.message); return { ok: false, via: false, stato: 0 }; }
}
