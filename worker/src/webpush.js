// Web Push standard, zero dipendenze, solo Web Crypto (compatibile
// Cloudflare Workers e Node 20+ per i test):
// - RFC 8292: VAPID, JWT ES256 firmato con la chiave privata del Worker
// - RFC 8291 + RFC 8188: cifratura aes128gcm del payload (ECDH P-256,
//   HKDF via HMAC, AES-128-GCM)
// La chiave privata VAPID arriva SOLO da secret del Worker
// (env.VAPID_PRIVATE_KEY), mai dal repo.

const encoder = new TextEncoder();

export function base64UrlEncode(bytes) {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binary = '';
  for (const b of arr) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function base64UrlDecode(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (str.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function concatBytes(...parts) {
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

async function hmacSha256(keyBytes, dataBytes) {
  const key = await crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, dataBytes));
}

// JWT VAPID (RFC 8292): aud = origin del push service, exp <= 24h, sub.
async function createVapidJwt(endpoint, env) {
  const aud = new URL(endpoint).origin;
  const header = { typ: 'JWT', alg: 'ES256' };
  const payload = {
    aud,
    exp: Math.floor(Date.now() / 1000) + 12 * 60 * 60,
    sub: env.VAPID_SUBJECT || 'mailto:admin@example.com',
  };
  const signingInput =
    base64UrlEncode(encoder.encode(JSON.stringify(header))) +
    '.' +
    base64UrlEncode(encoder.encode(JSON.stringify(payload)));

  // Chiave privata: scalare d (32 byte, base64url). Le coordinate x/y si
  // ricavano dalla chiave pubblica (punto non compresso 65 byte).
  const publicBytes = base64UrlDecode(env.VAPID_PUBLIC_KEY);
  if (publicBytes.length !== 65 || publicBytes[0] !== 0x04) {
    throw new Error('VAPID_PUBLIC_KEY non valida: atteso punto P-256 non compresso');
  }
  const jwk = {
    kty: 'EC',
    crv: 'P-256',
    x: base64UrlEncode(publicBytes.slice(1, 33)),
    y: base64UrlEncode(publicBytes.slice(33, 65)),
    d: env.VAPID_PRIVATE_KEY,
  };
  const privateKey = await crypto.subtle.importKey(
    'jwk',
    jwk,
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign']
  );
  // WebCrypto ECDSA restituisce firma raw r||s: e' gia' il formato JWS.
  const signature = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    privateKey,
    encoder.encode(signingInput)
  );
  return signingInput + '.' + base64UrlEncode(new Uint8Array(signature));
}

// Cifratura payload aes128gcm (RFC 8291 sezione 3 + RFC 8188).
async function encryptPayload(subscription, payloadBytes) {
  const uaPublic = base64UrlDecode(subscription.keys.p256dh);
  const authSecret = base64UrlDecode(subscription.keys.auth);
  if (uaPublic.length !== 65 || authSecret.length < 16) {
    throw new Error('Subscription non valida: chiavi p256dh/auth mancanti');
  }

  const ephemeral = await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveBits']
  );
  const asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', ephemeral.publicKey));
  const uaKey = await crypto.subtle.importKey(
    'raw',
    uaPublic,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );
  const ecdhSecret = new Uint8Array(
    await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, ephemeral.privateKey, 256)
  );

  // IKM = HKDF(auth_secret, ecdh_secret, "WebPush: info"||0x00||ua||as)
  const prkKey = await hmacSha256(authSecret, ecdhSecret);
  const keyInfo = concatBytes(encoder.encode('WebPush: info\0'), uaPublic, asPublic);
  const ikm = (await hmacSha256(prkKey, concatBytes(keyInfo, new Uint8Array([1])))).slice(0, 32);

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const prk = await hmacSha256(salt, ikm);
  const cek = (
    await hmacSha256(prk, concatBytes(encoder.encode('Content-Encoding: aes128gcm\0'), new Uint8Array([1])))
  ).slice(0, 16);
  const nonce = (
    await hmacSha256(prk, concatBytes(encoder.encode('Content-Encoding: nonce\0'), new Uint8Array([1])))
  ).slice(0, 12);

  // Record singolo: payload + delimitatore 0x02 (ultimo record, RFC 8188).
  const plaintext = concatBytes(payloadBytes, new Uint8Array([2]));
  const aesKey = await crypto.subtle.importKey('raw', cek, { name: 'AES-GCM' }, false, ['encrypt']);
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce, tagLength: 128 }, aesKey, plaintext)
  );

  // Header aes128gcm: salt(16) || rs(4, big-endian) || idlen(1) || keyid
  const header = new Uint8Array(16 + 4 + 1 + asPublic.length);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, 4096, false);
  header[20] = asPublic.length;
  header.set(asPublic, 21);
  return concatBytes(header, ciphertext);
}

/**
 * Invia una Web Push a una subscription.
 * Ritorna { ok, status, gone } — gone=true per 404/410 (endpoint morto,
 * da rimuovere da KV). Non lancia per errori HTTP del push service.
 */
export async function sendWebPush(subscription, payloadObject, env) {
  const payloadBytes = encoder.encode(JSON.stringify(payloadObject));
  if (payloadBytes.length > 3500) {
    throw new Error('Payload push troppo grande');
  }
  const [jwt, body] = await Promise.all([
    createVapidJwt(subscription.endpoint, env),
    encryptPayload(subscription, payloadBytes),
  ]);
  const response = await fetch(subscription.endpoint, {
    method: 'POST',
    headers: {
      Authorization: `vapid t=${jwt}, k=${env.VAPID_PUBLIC_KEY}`,
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: '86400',
      Urgency: 'normal',
    },
    body,
  });
  return {
    ok: response.status >= 200 && response.status < 300,
    status: response.status,
    gone: response.status === 404 || response.status === 410,
  };
}
