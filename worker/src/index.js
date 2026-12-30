// Libreria 2ALD — server notifiche GRATUITO su Cloudflare Workers (piano
// Free). Sostituisce Firebase Cloud Functions/Blaze: qui non si paga
// nulla entro i limiti free (100.000 richieste/giorno, Cron Trigger e
// Workers KV inclusi; superati i limiti il servizio si ferma, nessuna
// fattura a sorpresa sul piano Free).
//
// Endpoint:
// - POST /subscribe    (utente autenticato) salva la sua subscription
// - POST /unsubscribe  (utente autenticato) rimuove la sua subscription
// - POST /notify       (solo admin/god) invia push a uid destinatari
// - POST /notify/self  (utente autenticato) push di prova SOLO a se stesso
// - POST /reminders    (solo admin/god) registra promemoria scadenza
// - POST /reminders/cancel (solo admin/god) cancella promemoria (restituzione)
// - Cron giornaliero: "scade domani / scade oggi" + pulizia
//
// Autenticazione: Firebase ID token (JWT RS256 di Google) verificato
// contro le chiavi pubbliche securetoken. Ruolo admin letto da
// Firestore REST con il token del chiamante (le rules consentono la
// lettura del profilo agli autenticati).
// Dati in KV: subs:<uid> = [subscription...], reminders = [ {...} ].
// Scala classe: decine di utenti, volumi ridicoli rispetto ai limiti.

import { sendWebPush, base64UrlDecode } from './webpush.js';

const JWKS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
let jwksCache = { keys: null, fetchedAt: 0 };

// Rate limit basilare in-memory (per isolate): basta a fermare abusi
// grossolani; non e' un sistema anti-DDoS, quello lo fa Cloudflare.
const rateBuckets = new Map();
function rateLimited(key, limit, windowMs) {
  const now = Date.now();
  const bucket = rateBuckets.get(key) || [];
  const recent = bucket.filter((t) => now - t < windowMs);
  recent.push(now);
  rateBuckets.set(key, recent);
  if (rateBuckets.size > 5000) rateBuckets.clear();
  return recent.length > limit;
}

function corsHeaders(request, env) {
  const origin = request.headers.get('Origin') || '';
  const allowed = (env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const headers = {
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
  if (allowed.includes(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }
  return headers;
}

function json(request, env, status, data) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders(request, env) },
  });
}

async function getSigningKey(kid) {
  if (!jwksCache.keys || Date.now() - jwksCache.fetchedAt > 60 * 60 * 1000) {
    const res = await fetch(JWKS_URL);
    if (!res.ok) throw new Error('JWKS non disponibile');
    const data = await res.json();
    jwksCache = { keys: data.keys || [], fetchedAt: Date.now() };
  }
  const jwk = jwksCache.keys.find((k) => k.kid === kid);
  if (!jwk) return null;
  return crypto.subtle.importKey(
    'jwk',
    jwk,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify']
  );
}

/** Verifica un Firebase ID token. Ritorna { uid, token } o null. */
async function verifyFirebaseToken(request, env) {
  const auth = request.headers.get('Authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  let header, payload;
  try {
    header = JSON.parse(new TextDecoder().decode(base64UrlDecode(parts[0])));
    payload = JSON.parse(new TextDecoder().decode(base64UrlDecode(parts[1])));
  } catch {
    return null;
  }
  const projectId = env.FIREBASE_PROJECT_ID;
  const now = Math.floor(Date.now() / 1000);
  if (
    header.alg !== 'RS256' ||
    payload.aud !== projectId ||
    payload.iss !== `https://securetoken.google.com/${projectId}` ||
    !payload.sub ||
    payload.exp <= now ||
    payload.iat > now + 300
  ) {
    return null;
  }
  const key = await getSigningKey(header.kid).catch(() => null);
  if (!key) return null;
  const valid = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    key,
    base64UrlDecode(parts[2]),
    new TextEncoder().encode(parts[0] + '.' + parts[1])
  );
  return valid ? { uid: payload.sub, token } : null;
}

/** Ruolo dal profilo Firestore, letto col token del chiamante. */
async function isAdmin(uid, token, env) {
  const url =
    `https://firestore.googleapis.com/v1/projects/${env.FIREBASE_PROJECT_ID}` +
    `/databases/(default)/documents/utenti/${encodeURIComponent(uid)}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) return false;
  const doc = await res.json().catch(() => null);
  const ruolo = doc?.fields?.ruolo?.stringValue;
  return ruolo === 'admin' || ruolo === 'god';
}

function validSubscription(sub) {
  return (
    sub &&
    typeof sub.endpoint === 'string' &&
    sub.endpoint.startsWith('https://') &&
    sub.endpoint.length <= 2048 &&
    typeof sub.keys?.p256dh === 'string' &&
    typeof sub.keys?.auth === 'string'
  );
}

async function loadSubs(env, uid) {
  const raw = await env.PUSH_KV.get(`subs:${uid}`);
  try {
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter(validSubscription) : [];
  } catch {
    return [];
  }
}

async function saveSubs(env, uid, subs) {
  if (subs.length === 0) {
    await env.PUSH_KV.delete(`subs:${uid}`);
  } else {
    await env.PUSH_KV.put(`subs:${uid}`, JSON.stringify(subs.slice(0, 10)));
  }
}

/** Invia a tutti i dispositivi di un uid; ripulisce endpoint morti. */
async function notifyUid(env, uid, payload) {
  const subs = await loadSubs(env, uid);
  if (subs.length === 0) return { sent: 0, devices: 0 };
  let sent = 0;
  const alive = [];
  for (const sub of subs) {
    try {
      const result = await sendWebPush(sub, payload, env);
      if (result.ok) sent++;
      if (!result.gone) alive.push(sub);
    } catch {
      alive.push(sub); // errore temporaneo: non buttare la subscription
    }
  }
  if (alive.length !== subs.length) await saveSubs(env, uid, alive);
  return { sent, devices: subs.length };
}

async function loadReminders(env) {
  const raw = await env.PUSH_KV.get('reminders');
  try {
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

// Giorni di calendario (Europe/Rome) tra oggi e la scadenza.
function romeDayDiff(scadenzaMs, nowMs) {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Rome',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const toDay = (ms) => {
    const [y, m, d] = fmt.format(new Date(ms)).split('-').map(Number);
    return Date.UTC(y, m - 1, d) / 86400000;
  };
  return toDay(scadenzaMs) - toDay(nowMs);
}

async function runReminders(env) {
  const now = Date.now();
  const reminders = await loadReminders(env);
  const kept = [];
  let changed = false;
  for (const r of reminders) {
    const diff = romeDayDiff(r.scadenza, now);
    if (diff < -2) {
      changed = true; // scaduto da oltre 2 giorni: via, niente spam
      continue;
    }
    let kind = null;
    if (diff === 1 && !r.sentTomorrow) kind = 'tomorrow';
    if (diff === 0 && !r.sentToday) kind = 'today';
    if (kind) {
      await notifyUid(env, r.uid, {
        title: kind === 'today' ? 'Scade oggi' : 'Scade domani',
        body:
          kind === 'today'
            ? `"${r.titolo}" va restituito oggi.`
            : `"${r.titolo}" va restituito domani.`,
        tab: 'prestiti',
        bookId: r.bookId || '',
        tag: `scadenza-${r.bookId || r.uid}`,
      }).catch(() => {});
      if (kind === 'tomorrow') r.sentTomorrow = true;
      else r.sentToday = true;
      changed = true;
    }
    kept.push(r);
  }
  if (changed) {
    if (kept.length === 0) await env.PUSH_KV.delete('reminders');
    else await env.PUSH_KV.put('reminders', JSON.stringify(kept));
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(request, env) });
    }
    if (request.method !== 'POST') {
      return json(request, env, 405, { error: 'method_not_allowed' });
    }
    if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY || !env.PUSH_KV) {
      return json(request, env, 503, { error: 'not_configured' });
    }
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    if (rateLimited(`ip:${ip}`, 120, 60 * 1000)) {
      return json(request, env, 429, { error: 'rate_limited' });
    }

    const auth = await verifyFirebaseToken(request, env);
    if (!auth) return json(request, env, 401, { error: 'unauthorized' });

    let body;
    try {
      body = await request.json();
    } catch {
      return json(request, env, 400, { error: 'bad_json' });
    }

    if (url.pathname === '/subscribe' || url.pathname === '/unsubscribe') {
      const sub = body?.subscription;
      if (!validSubscription(sub)) {
        return json(request, env, 400, { error: 'bad_subscription' });
      }
      const subs = await loadSubs(env, auth.uid);
      if (url.pathname === '/subscribe') {
        const deduped = subs.filter((s) => s.endpoint !== sub.endpoint);
        deduped.push({
          endpoint: sub.endpoint,
          keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth },
        });
        await saveSubs(env, auth.uid, deduped);
        return json(request, env, 200, { ok: true, devices: Math.min(deduped.length, 10) });
      }
      const remaining = subs.filter((s) => s.endpoint !== sub.endpoint);
      await saveSubs(env, auth.uid, remaining);
      return json(request, env, 200, { ok: true, devices: remaining.length });
    }

    if (url.pathname === '/notify/self') {
      // Prova notifiche: autenticato, invia SOLO al proprio uid (dal
      // token, mai dal body: nessun modo di scrivere ad altri) e con
      // rate limit stretto, 3 prove al minuto per utente.
      if (rateLimited(`self:${auth.uid}`, 3, 60 * 1000)) {
        return json(request, env, 429, { error: 'rate_limited' });
      }
      const result = await notifyUid(env, auth.uid, {
        title: 'Prova notifiche · Libreria 2ALD',
        body: 'Se leggi questo avviso, le notifiche funzionano anche ad app chiusa.',
        tab: 'catalogo',
        bookId: '',
        tag: 'prova-notifiche',
      }).catch(() => ({ sent: 0, devices: 0 }));
      return json(request, env, 200, { ok: true, sent: result.sent, devices: result.devices });
    }

    if (url.pathname === '/notify' || url.pathname === '/reminders' || url.pathname === '/reminders/cancel') {
      if (rateLimited(`admin:${auth.uid}`, 60, 60 * 1000)) {
        return json(request, env, 429, { error: 'rate_limited' });
      }
      if (!(await isAdmin(auth.uid, auth.token, env))) {
        return json(request, env, 403, { error: 'admin_only' });
      }

      if (url.pathname === '/notify') {
        const uids = Array.isArray(body?.uids)
          ? [...new Set(body.uids.filter((u) => typeof u === 'string' && u))].slice(0, 60)
          : [];
        const title = String(body?.title || 'Libreria 2ALD').slice(0, 120);
        const text = String(body?.body || '').slice(0, 300);
        if (uids.length === 0) return json(request, env, 400, { error: 'no_recipients' });
        const payload = {
          title,
          body: text,
          tab: typeof body?.tab === 'string' ? body.tab : 'catalogo',
          bookId: typeof body?.bookId === 'string' ? body.bookId : '',
          tag: typeof body?.tag === 'string' ? body.tag.slice(0, 80) : undefined,
        };
        let sent = 0;
        for (const uid of uids) {
          const result = await notifyUid(env, uid, payload).catch(() => ({ sent: 0 }));
          sent += result.sent;
        }
        return json(request, env, 200, { ok: true, sent });
      }

      if (url.pathname === '/reminders/cancel') {
        // Libro restituito: via il promemoria, niente "scade domani"
        // per un prestito gia' chiuso. uid facoltativo: se manca,
        // cancella ogni promemoria di quel libro (solo admin comunque).
        const { uid, bookId } = body || {};
        if (typeof bookId !== 'string' || !bookId) {
          return json(request, env, 400, { error: 'bad_reminder_cancel' });
        }
        const reminders = await loadReminders(env);
        const kept = reminders.filter(
          (r) => !(r.bookId === bookId && (!uid || r.uid === uid))
        );
        const removed = reminders.length - kept.length;
        if (removed > 0) {
          if (kept.length === 0) await env.PUSH_KV.delete('reminders');
          else await env.PUSH_KV.put('reminders', JSON.stringify(kept));
        }
        return json(request, env, 200, { ok: true, removed });
      }

      // /reminders: registra/aggiorna il promemoria di un prestito.
      const { uid, titolo, scadenza, bookId } = body || {};
      if (
        typeof uid !== 'string' ||
        !uid ||
        typeof titolo !== 'string' ||
        !titolo ||
        typeof scadenza !== 'number' ||
        !Number.isFinite(scadenza)
      ) {
        return json(request, env, 400, { error: 'bad_reminder' });
      }
      const reminders = await loadReminders(env);
      const filtered = reminders.filter(
        (r) => !(r.uid === uid && r.bookId === (bookId || ''))
      );
      filtered.push({
        uid,
        titolo: titolo.slice(0, 160),
        scadenza,
        bookId: typeof bookId === 'string' ? bookId : '',
        sentTomorrow: false,
        sentToday: false,
      });
      await env.PUSH_KV.put('reminders', JSON.stringify(filtered.slice(-500)));
      return json(request, env, 200, { ok: true });
    }

    return json(request, env, 404, { error: 'not_found' });
  },

  async scheduled(event, env, ctx) {
    ctx.waitUntil(runReminders(env));
  },
};
