// Genera una coppia di chiavi VAPID (P-256) in locale, senza servizi
// esterni. Uso:  node scripts/generate-vapid.mjs
// La chiave PUBBLICA va in wrangler.toml (VAPID_PUBLIC_KEY) e in
// src/lib/notifications.js. La PRIVATA va SOLO come secret del Worker:
//   npx wrangler secret put VAPID_PRIVATE_KEY
// Non committare/incollare mai la chiave privata nel repo o in chat.
import { generateKeyPairSync } from 'node:crypto';

const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const jwk = privateKey.export({ format: 'jwk' });
const publicBytes = Buffer.concat([
  Buffer.from([0x04]),
  Buffer.from(jwk.x, 'base64url'),
  Buffer.from(jwk.y, 'base64url'),
]);

console.log('VAPID_PUBLIC_KEY (pubblica, va in wrangler.toml e in src/lib/notifications.js):');
console.log(publicBytes.toString('base64url'));
console.log('');
console.log('VAPID_PRIVATE_KEY (SEGRETISSIMA, solo: npx wrangler secret put VAPID_PRIVATE_KEY):');
console.log(jwk.d);
