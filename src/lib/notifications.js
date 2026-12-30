// Notifiche push GRATUITE: Web Push standard (VAPID) + Cloudflare
// Worker gratuito in worker/ come server mittente. Niente Firebase
// Cloud Functions, niente piano Blaze, niente carta: entro i limiti
// del piano Free di Cloudflare (100.000 richieste/giorno) il costo e'
// 0 euro; superati i limiti le notifiche si fermano, senza fatture.
//
// STATO ONESTO: finche' PUSH_WORKER_URL e VAPID_PUBLIC_KEY sono vuoti,
// NESSUNA notifica viene inviata e l'app lo dice in profilo (pulsante
// disabilitato). GitHub Pages e' hosting statico: da solo non puo'
// inviare push, serve il Worker (passi gratuiti in worker/README.md).
//
// Per attivare (admin, una volta sola): segui worker/README.md, poi
// incolla qui sotto URL del Worker e chiave PUBBLICA VAPID (non e' un
// segreto; la privata resta solo come secret del Worker).
export const PUSH_WORKER_URL = 'https://libreria-2ald-push.libreria2ald.workers.dev';
export const VAPID_PUBLIC_KEY = 'BKQ8LtS4vwiCyGcfbuuV6ryWky-isLgnKb06HCvtgQko_4HnrKQxl1i5bSJ1-MHx-pMcYthjmQ6fFnDP9lZ8C3E';

const LOCAL_DEVICE_KEY = 'libreria-notifiche-questo-dispositivo';

/** true se QUESTO dispositivo ha una subscription registrata. */
export function hasLocalNotificationToken() {
  try {
    return window.localStorage.getItem(LOCAL_DEVICE_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * Verifica REALE della subscription su questo dispositivo (il flag
 * locale da solo puo' mentire: permesso revocato, subscription
 * cancellata dal browser). Se la subscription non c'e' piu', ripulisce
 * anche il flag locale. Non registra il SW se non c'e' gia'.
 */
export async function hasActivePushSubscription() {
  if (!hasPushApis() || Notification.permission !== 'granted') return false;
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    const subscription = registration
      ? await registration.pushManager.getSubscription()
      : null;
    if (!subscription) {
      try {
        window.localStorage.removeItem(LOCAL_DEVICE_KEY);
      } catch {}
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function isPushConfigured() {
  return (
    typeof PUSH_WORKER_URL === 'string' &&
    PUSH_WORKER_URL.trim().startsWith('https://') &&
    typeof VAPID_PUBLIC_KEY === 'string' &&
    VAPID_PUBLIC_KEY.trim().length > 0
  );
}

function isStandalone() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    window.navigator.standalone === true
  );
}

function isAppleMobile() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua)) return true;
  // iPadOS recente si presenta come Mac ma ha il touch.
  return navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
}

function hasPushApis() {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'Notification' in window &&
    'PushManager' in window
  );
}

/**
 * Stato reale delle notifiche su questo dispositivo.
 * 'demo' | 'ios-needs-home' | 'unsupported' | 'not-configured' |
 * 'denied' | 'granted' | 'default'.
 * Su iPhone/iPad in Safari (scheda normale) le API push non esistono:
 * prima si spiega "Aggiungi a Home" (iOS 16.4+, aperta dall'icona).
 */
export function getNotificationState({ isDemo = false } = {}) {
  if (isDemo) return 'demo';
  if (isAppleMobile() && !isStandalone()) return 'ios-needs-home';
  if (!hasPushApis()) return 'unsupported';
  if (!isPushConfigured()) return 'not-configured';
  return Notification.permission;
}

async function registerServiceWorker() {
  // Percorso RELATIVO alla base dell'app: su GitHub Pages l'app vive in
  // una sottocartella (/Libreria-2ALD-Matteucci./).
  const base = import.meta.env.BASE_URL || './';
  return navigator.serviceWorker.register(`${base}sw.js`, { scope: base, updateViaCache: 'none' });
}

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = window.atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) output[i] = raw.charCodeAt(i);
  return output;
}

async function workerPost(path, body) {
  const { auth } = await import('./firebase');
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('Devi essere connesso.');
  const idToken = await currentUser.getIdToken();
  // Timeout 10s: senza, una rete appesa lasciava il pulsante "Attiva"
  // in caricamento per sempre (e le fire-and-forget appese).
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  let res;
  try {
    res = await fetch(`${PUSH_WORKER_URL.trim().replace(/\/$/, '')}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error('Server notifiche: nessuna risposta entro 10 secondi, riprova.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    const err = new Error(`Server notifiche: errore ${res.status}.`);
    err.status = res.status;
    err.code = data?.error || '';
    throw err;
  }
  return res.json().catch(() => ({}));
}

function sameApplicationServerKey(subscription, desiredKey) {
  const existing = subscription.options?.applicationServerKey;
  if (!existing) return false;
  const bytes = new Uint8Array(existing);
  if (bytes.length !== desiredKey.length) return false;
  return bytes.every((b, i) => b === desiredKey[i]);
}

/**
 * Attiva le notifiche per questo dispositivo. SOLO da un tap utente
 * (iOS lo richiede): mai in automatico all'avvio.
 */
export async function enableNotifications(uid) {
  if (!uid) throw new Error('Devi essere connesso per attivare le notifiche.');
  const state = getNotificationState();
  if (state === 'not-configured') {
    throw new Error(
      "Notifiche non ancora attivate dall'admin: manca la configurazione gratuita del server."
    );
  }
  if (state === 'ios-needs-home') {
    throw new Error(
      "Su iPhone/iPad aggiungi prima l'app alla schermata Home e aprila dall'icona (iOS 16.4 o successivo)."
    );
  }
  if (state === 'unsupported') {
    throw new Error('Questo browser non supporta le notifiche push.');
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error(
      permission === 'denied'
        ? 'Permesso negato: puoi riattivarlo dalle impostazioni del browser per questo sito.'
        : 'Permesso non concesso: riprova quando vuoi dal profilo.'
    );
  }

  const registration = await registerServiceWorker();
  await navigator.serviceWorker.ready;
  const applicationServerKey = urlBase64ToUint8Array(VAPID_PUBLIC_KEY.trim());
  let subscription = await registration.pushManager.getSubscription();
  if (subscription && !sameApplicationServerKey(subscription, applicationServerKey)) {
    // Subscription creata con una VAPID diversa (chiave ruotata): il
    // Worker non potrebbe mai inviarle push valide. Via e rifatta.
    await subscription.unsubscribe().catch(() => {});
    subscription = null;
  }
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey,
    });
  }
  // La subscription vive nel Worker (KV), non in Firestore: nessun
  // token sul profilo pubblico della classe.
  await workerPost('/subscribe', { subscription: subscription.toJSON() });

  const [{ db }, firestore] = await Promise.all([
    import('./firebase'),
    import('firebase/firestore'),
  ]);
  await firestore
    .updateDoc(firestore.doc(db, 'utenti', uid), {
      notificheAttive: true,
      notificheAggiornateIl: firestore.serverTimestamp(),
    })
    .catch(() => {});
  try {
    window.localStorage.setItem(LOCAL_DEVICE_KEY, '1');
  } catch {}
  return subscription;
}

/** Disattiva le notifiche su QUESTO dispositivo. */
export async function disableNotifications(uid) {
  if (!uid) throw new Error('Devi essere connesso per disattivare le notifiche.');
  if (hasPushApis()) {
    try {
      const registration = await registerServiceWorker();
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        if (isPushConfigured()) {
          await workerPost('/unsubscribe', {
            subscription: subscription.toJSON(),
          }).catch(() => {});
        }
        await subscription.unsubscribe().catch(() => {});
      }
    } catch {
      // Anche se il browser fa i capricci, sotto ripuliamo lo stato locale.
    }
  }
  const [{ db }, firestore] = await Promise.all([
    import('./firebase'),
    import('firebase/firestore'),
  ]);
  await firestore
    .updateDoc(firestore.doc(db, 'utenti', uid), {
      notificheAttive: false,
      notificheAggiornateIl: firestore.serverTimestamp(),
    })
    .catch(() => {});
  try {
    window.localStorage.removeItem(LOCAL_DEVICE_KEY);
  } catch {}
  return { remaining: 0 };
}

/**
 * Notifica di prova a se stessi: POST /notify/self con ID token
 * Firebase. Il Worker invia solo all'uid del token (mai a altri) con
 * rate limit stretto. Ritorna { sent, devices }: sent = push accettate
 * dai servizi push, devices = dispositivi registrati per l'utente.
 */
export async function sendTestNotification() {
  if (!isPushConfigured()) {
    throw new Error('Notifiche non ancora configurate dall’admin.');
  }
  const result = await workerPost('/notify/self', {});
  return {
    sent: Number(result?.sent) || 0,
    devices: Number(result?.devices) || 0,
  };
}

/**
 * Evento da notificare (solo azioni admin: il Worker accetta /notify
 * solo da admin/god). Fire-and-forget: mai bloccare l'azione
 * principale, nessun errore mostrato se il Worker non e' configurato.
 */
export function notifyPushEvent({ uids, title, body, tab, bookId, tag }) {
  if (!isPushConfigured() || !Array.isArray(uids) || uids.length === 0) return;
  workerPost('/notify', { uids, title, body, tab, bookId, tag }).catch(() => {});
}

/**
 * Registra nel Worker il promemoria di scadenza di un prestito
 * approvato: il Cron gratuito giornaliero invia "scade domani/oggi".
 * Fire-and-forget come sopra.
 */
export function registerLoanReminder({ uid, titolo, scadenza, bookId }) {
  if (!isPushConfigured() || !uid || !scadenza) return;
  workerPost('/reminders', { uid, titolo, scadenza, bookId }).catch(() => {});
}

/**
 * Cancella il promemoria di un libro restituito. Fire-and-forget.
 * NOTA: richiede il Worker aggiornato con POST /reminders/cancel
 * (worker/src/index.js): finche' il Worker non viene rideployato la
 * chiamata riceve 404 e viene ignorata, quindi un promemoria gia'
 * registrato potrebbe ancora arrivare una volta.
 */
export function cancelLoanReminder({ uid, bookId }) {
  if (!isPushConfigured() || !bookId) return;
  workerPost('/reminders/cancel', { uid: uid || '', bookId }).catch(() => {});
}

// Click su notifica con app aperta: il service worker manda un
// postMessage LIBRERIA_NAVIGATE e App.jsx e' l'UNICO listener.
