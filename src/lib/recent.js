/**
 * Ultimi libri aperti, per riprenderli dalla ricerca. Restano solo su
 * questo telefono, divisi per account, e spariscono quando si esce.
 */
const MAX = 6;
const key = (uid) => `libreria_visti_${uid}`;

export function seenBooks(uid) {
  try {
    const ids = JSON.parse(localStorage.getItem(key(uid)));
    return Array.isArray(ids) ? ids.filter((id) => typeof id === 'string').slice(0, MAX) : [];
  } catch {
    return [];
  }
}

export function rememberSeen(uid, bookId) {
  try {
    localStorage.setItem(key(uid), JSON.stringify([bookId, ...seenBooks(uid).filter((id) => id !== bookId)].slice(0, MAX)));
  } catch { /* spazio finito o navigazione privata: pazienza */ }
}

export function forgetSeen(uid) {
  try {
    localStorage.removeItem(key(uid));
  } catch { /* niente da togliere */ }
}
