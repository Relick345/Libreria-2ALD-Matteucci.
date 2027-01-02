// Chi sta entrando e qual e' il suo profilo.
//
// utenti/{uid}          quello che vedono i compagni
// utenti_privati/{uid}  email e telefono: li leggono solo lui e gli admin
//
// Finche' nel database ci sono le regole di prima, utenti_privati e'
// vietato a tutti: `privateReady` lo scopre e l'app usa il vecchio modo.
import {
  db,
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from './firebase';
import { aliasProfile, normalizeEmail, roleRank } from './utils';

export const userRef = (uid) => doc(db, 'utenti', uid);
export const privateRef = (uid) => doc(db, 'utenti_privati', uid);

export const appError = (code, message, extra) => Object.assign(new Error(message), { code, ...extra });

export const isNetworkError = (err) =>
  ['unavailable', 'deadline-exceeded', 'auth/network-request-failed'].includes(err?.code) ||
  /offline/i.test(err?.message || '');

/** Metodi di accesso collegati all'account Firebase (stesso uid). */
export function providerIdsOf(fbUser) {
  return (fbUser?.providerData || []).map((p) => p.providerId).filter(Boolean);
}

/** Email dell'account (con certe impostazioni Firebase sta solo nel provider). */
export function emailOf(fbUser) {
  return normalizeEmail(fbUser?.email || (fbUser?.providerData || []).find((p) => p.email)?.email);
}

/** Email provata: dal link, oppure perche' la garantisce Google. */
export function isConfirmed(fbUser) {
  return Boolean(fbUser?.emailVerified || (!fbUser?.email && providerIdsOf(fbUser).includes('google.com')));
}

/**
 * Le regole leggono "email confermata" dal token, che dura un'ora: chi
 * ha confermato adesso (anche da un altro telefono) ne vuole uno nuovo.
 */
export async function freshToken(fbUser) {
  const { claims } = await fbUser.getIdTokenResult();
  if (claims.email_verified !== true || normalizeEmail(claims.email) !== normalizeEmail(fbUser.email)) {
    await fbUser.getIdToken(true);
  }
}

/** True se le regole con utenti_privati sono gia' pubblicate. */
export async function privateReady(authUid) {
  try {
    await getDoc(privateRef(authUid));
    return true;
  } catch (err) {
    if (err.code === 'permission-denied') return false;
    throw err;
  }
}

/** Profili veri con questa email, il piu' "ricco" per primo. */
async function profilesByEmail(email, ready) {
  const found = new Map();
  const old = await getDocs(query(collection(db, 'utenti'), where('email', '==', email)));
  old.docs.forEach((d) => found.set(d.id, d));
  if (ready) {
    const mine = await getDocs(query(collection(db, 'utenti_privati'), where('email', '==', email)));
    const missing = mine.docs.map((d) => d.id).filter((id) => !found.has(id));
    (await Promise.all(missing.map((id) => getDoc(userRef(id))))).forEach((d) => d.exists() && found.set(d.id, d));
  }
  return [...found.values()]
    .filter((d) => !d.data().alias_di)
    .sort(
      (a, b) =>
        roleRank(b.data().ruolo) - roleRank(a.data().ruolo) ||
        (b.data().libri_letti?.length || 0) - (a.data().libri_letti?.length || 0)
    );
}

/**
 * Trova il profilo di chi accede, senza crearne: il proprio, quello a
 * cui si e' collegati, oppure quello con la stessa email nato da un
 * altro accesso (e allora li collega). Ritorna null se non ne esiste.
 * Serve sempre l'email confermata: niente account finti, e nessuno entra
 * nel profilo di un altro usando la sua email.
 */
export async function findProfile(fbUser) {
  const own = await getDoc(userRef(fbUser.uid));
  const ownData = own.exists() ? own.data() : null;
  if (!isConfirmed(fbUser)) {
    throw appError('libreria/da-verificare', 'Conferma la tua email per entrare.', {
      esistente: ownData ? { nome: ownData.nome || '' } : null,
    });
  }
  await freshToken(fbUser);
  if (ownData && !ownData.alias_di) return { uid: fbUser.uid, data: ownData, isAlias: false };

  if (ownData?.alias_di) {
    const snap = await getDoc(userRef(ownData.alias_di));
    if (snap.exists() && !snap.data().alias_di) return { uid: snap.id, data: snap.data(), isAlias: true };
  }
  const email = emailOf(fbUser);
  if (!email) return null;
  const ready = await privateReady(fbUser.uid);
  const target = (await profilesByEmail(email, ready)).find((d) => d.id !== fbUser.uid);
  if (!target) return null;
  const nome = target.data().nome || 'Lettore';
  if (ready) {
    const batch = writeBatch(db);
    batch.set(privateRef(fbUser.uid), { email });
    batch.set(userRef(fbUser.uid), aliasProfile(target.id, { nome }));
    await batch.commit();
  } else {
    await setDoc(userRef(fbUser.uid), aliasProfile(target.id, { nome, email }));
  }
  return { uid: target.id, data: target.data(), isAlias: true };
}

/** Crea il profilo di chi accede, se nel frattempo non e' nato. */
export async function createProfile(fbUser, profile, deviceId) {
  const ready = await privateReady(fbUser.uid);
  const hidden = { email: emailOf(fbUser), deviceId };
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(userRef(fbUser.uid));
    if (snap.exists() && !snap.data().alias_di) return;
    if (ready) tx.set(privateRef(fbUser.uid), hidden);
    tx.set(userRef(fbUser.uid), ready ? profile : { ...profile, ...hidden });
  });
}

const hasHidden = (data) => 'email' in data || 'deviceId' in data;
const DROP_HIDDEN = () => ({ email: deleteField(), deviceId: deleteField() });

/**
 * A ogni ingresso: email e telefono aggiornati, e via dal profilo che
 * vedono i compagni. Non tocca altro.
 */
export async function syncHidden(fbUser, profileUid, deviceId) {
  const isOwn = profileUid === fbUser.uid;
  const snap = await getDoc(userRef(profileUid));
  if (!snap.exists()) return;
  const data = snap.data();
  if (!(await privateReady(fbUser.uid))) {
    const updates = {};
    if (data.deviceId !== deviceId) updates.deviceId = deviceId;
    if (isOwn && data.email !== emailOf(fbUser)) updates.email = emailOf(fbUser);
    if (Object.keys(updates).length > 0) await updateDoc(userRef(profileUid), updates);
    return;
  }
  const now = (await getDoc(privateRef(profileUid))).data();
  // Da un accesso collegato l'email del profilo non si cambia.
  const email = isOwn ? emailOf(fbUser) : now?.email || normalizeEmail(data.email);
  if (!email) return;
  const stale = now?.email !== email || now?.deviceId !== deviceId;
  if (!stale && !hasHidden(data)) return;
  const batch = writeBatch(db);
  if (stale) batch.set(privateRef(profileUid), { email, deviceId });
  if (hasHidden(data)) batch.update(userRef(profileUid), DROP_HIDDEN());
  await batch.commit();
}

/**
 * Trasloco fatto da un admin: toglie email e telefono dai profili di chi
 * non e' ancora rientrato. Uno alla volta: se uno fallisce resta com'era
 * e gli altri vanno avanti.
 */
export async function hideOldEmails(users, hiddenByUid, { isGod }) {
  let moved = 0;
  for (const u of users) {
    if (!hasHidden(u) || (u.ruolo === 'god' && !isGod)) continue;
    const known = hiddenByUid.get(u.id);
    const email = normalizeEmail(u.email);
    if (!known && !email) continue;
    const batch = writeBatch(db);
    if (!known) batch.set(privateRef(u.id), { email, ...(u.deviceId ? { deviceId: String(u.deviceId) } : {}) });
    batch.update(userRef(u.id), DROP_HIDDEN());
    try {
      await batch.commit();
      moved += 1;
    } catch {
      // gia' spostato da un altro, o senza rete: si riprova alla prossima
    }
  }
  return moved;
}
