import React, { createContext, useContext, useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { toast } from 'sonner';
import {
  auth,
  db,
  googleProvider,
  GoogleAuthProvider,
  EmailAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  linkWithPopup,
  linkWithCredential,
  updatePassword,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  signOut,
  updateProfile,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  verifyBeforeUpdateEmail,
  sendPasswordResetEmail,
  sendEmailVerification,
  collection,
  doc,
  getDoc,
  getDocFromCache,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  serverTimestamp,
  arrayUnion,
  arrayRemove,
  getDocs,
  runTransaction,
  writeBatch,
} from '../lib/firebase';
import {
  appError,
  createProfile,
  emailOf,
  findProfile,
  freshToken,
  hideOldEmails,
  isConfirmed,
  isNetworkError,
  privateRef,
  providerIdsOf,
  syncHidden,
} from '../lib/profile';
import { PasswordSetup } from '../components/PasswordSetup';
import {
  DAY_MS,
  cleanAuthor,
  isLink,
  normalizeText,
  normalizeEmail,
  buildDuplicateMergePlan,
  cleanDisplayName,
  roleRank,
  sortedWaitlistForBook,
  toMillis,
  compressImage,
  validateRegistrationInput,
  verifyEmailRealDomain,
  isProroga,
  isRestituzione,
  restituzioneInAttesa,
} from '../lib/utils';
import { forgetSeen } from '../lib/recent';

export const LibraryContext = createContext(null);

const PAGE_LOAD_TIME = Date.now();

function getOrCreateDeviceId() {
  let id = localStorage.getItem('libreria_device_id');
  if (!id) {
    id = Math.random().toString(36).substring(2) + Date.now().toString(36);
    localStorage.setItem('libreria_device_id', id);
  }
  return id;
}

function loadWishlist() {
  try {
    const raw = localStorage.getItem('libreria_wishlist_v1');
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Utente visto dall'app: uid e' quello del PROFILO. Di solito coincide
 * con l'uid di accesso; se due accessi hanno la stessa email, entrambi
 * puntano allo stesso profilo (campo alias_di).
 */
function sessionUserOf(fbUser, profileUid) {
  return {
    uid: profileUid,
    authUid: fbUser.uid,
    email: emailOf(fbUser),
    displayName: fbUser.displayName,
    photoURL: fbUser.photoURL,
    emailVerified: fbUser.emailVerified,
    providerData: fbUser.providerData,
  };
}

/* ---- Conferma dell'email ----
   Nessuno entra senza: chi si iscrive ora (il profilo nasce solo dopo il
   clic sul link) e chi si era iscritto quando non serviva. Qui resta
   scritto quando e' partita l'ultima email e, se si sta cambiando
   indirizzo, quello nuovo. Mai la password. */
const VERIFY_KEY = 'libreria_verifica';
export const VERIFY_RESEND_MS = 60_000;

function readVerify(uid) {
  try {
    const saved = JSON.parse(localStorage.getItem(VERIFY_KEY) || 'null');
    return saved && (!uid || saved.uid === uid) ? { at: Number(saved.at) || 0, nuova: saved.nuova || '' } : null;
  } catch {
    return null;
  }
}

function saveVerify(value) {
  try {
    if (value) localStorage.setItem(VERIFY_KEY, JSON.stringify(value));
    else localStorage.removeItem(VERIFY_KEY);
  } catch {
    // storage non disponibile: resta solo lo stato in pagina
  }
}

/** Le email riportano al sito: Firebase mostra "Continua" dopo il link. */
async function sendMailWithReturn(send, flag) {
  const url = `${window.location.origin}${window.location.pathname}?${flag}=1`;
  try {
    await send({ url });
  } catch (err) {
    if (!/continue-uri/.test(err.code || '')) throw err;
    await send();
  }
}

function mailError(err) {
  if (err.code === 'auth/too-many-requests') {
    return 'Hai chiesto troppe email in poco tempo. Aspetta qualche minuto e riprova.';
  }
  return isNetworkError(err)
    ? 'Connessione assente o lenta: l’email non è partita.'
    : 'Non siamo riusciti a mandare l’email. Riprova tra poco.';
}

/**
 * Cosa mostra la schermata di attesa. `esistente` = profilo nato quando
 * la conferma non c'era: prima di scrivergli si chiede se l'indirizzo
 * e' giusto, cosi' non si scrive a uno sconosciuto.
 */
async function pendingVerificationOf(fbUser, { send = false, esistente = null } = {}) {
  const saved = readVerify(fbUser.uid);
  const nuova = saved?.nuova || '';
  let sentAt = saved?.at || 0;
  let sendError = '';
  let serveLaPassword = false;
  if (send && Date.now() - sentAt >= VERIFY_RESEND_MS) {
    try {
      await sendMailWithReturn(
        (settings) =>
          nuova ? verifyBeforeUpdateEmail(fbUser, nuova, settings) : sendEmailVerification(fbUser, settings),
        'confermata'
      );
      sentAt = Date.now();
    } catch (err) {
      serveLaPassword = err.code === 'auth/requires-recent-login';
      sendError = serveLaPassword ? 'Per sicurezza riscrivi la password.' : mailError(err);
    }
  }
  saveVerify({ uid: fbUser.uid, at: sentAt, ...(nuova ? { nuova } : {}) });
  return {
    email: nuova || emailOf(fbUser),
    emailAttuale: emailOf(fbUser),
    nome: esistente?.nome || fbUser.displayName || '',
    esistente: Boolean(esistente),
    sentAt,
    sendError,
    serveLaPassword,
  };
}

/** Uid del profilo gia' noto su questo dispositivo: apre subito, anche offline. */
async function cachedProfileUid(fbUser) {
  try {
    const snap = await getDocFromCache(doc(db, 'utenti', fbUser.uid));
    return snap.exists() ? snap.data().alias_di || fbUser.uid : null;
  } catch {
    return null;
  }
}

const LAST_ACTIVE_EVERY_MS = 5 * 60_000;

/**
 * Da uno snapshot alla lista, riusando gli oggetti dei documenti che non
 * sono cambiati: se un compagno tocca un libro si ridisegna quello solo.
 */
function docsReader(read = (d) => ({ id: d.id, ...d.data() })) {
  let kept = new Map();
  return (snap) => {
    const changed = new Set(snap.docChanges().map((c) => c.doc.id));
    const next = new Map();
    for (const d of snap.docs) {
      next.set(d.id, (!changed.has(d.id) && kept.get(d.id)) || read(d));
    }
    kept = next;
    return [...next.values()];
  };
}

/** Nei momenti liberi, mai mentre un'animazione e' in corso. */
const whenIdle = (fn) =>
  window.requestIdleCallback ? window.requestIdleCallback(fn, { timeout: 3000 }) : setTimeout(fn, 800);

const lastTouch = { uid: null, at: 0 };
function touchLastActive(uid) {
  if (lastTouch.uid === uid && Date.now() - lastTouch.at < LAST_ACTIVE_EVERY_MS) return;
  lastTouch.uid = uid;
  lastTouch.at = Date.now();
  updateDoc(doc(db, 'utenti', uid), { lastActive: serverTimestamp() }).catch(() => {});
}

const PASSWORD_REQUIRED_KEY = (uid) => `libreria_password_required_${uid}`;
const PASSWORD_SNOOZE_KEY = (uid) => `libreria_password_snooze_${uid}`;

/** Involucri fissi che chiamano sempre l'ultima versione di ogni azione. */
function useStableActions(latest) {
  const ref = useRef(latest);
  ref.current = latest;
  const [stable] = useState(() =>
    Object.fromEntries(Object.keys(latest).map((name) => [name, (...args) => ref.current[name](...args)]))
  );
  return stable;
}

export function LibraryProvider({ children }) {
  const deviceId = useMemo(() => getOrCreateDeviceId(), []);

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState(null);
  const [userData, setUserData] = useState({
    libri_letti: [],
    badge: null,
    volte_admin: 0,
    ruolo: 'utente',
  });
  const [isLoaded, setIsLoaded] = useState(false);
  const [booksLoaded, setBooksLoaded] = useState(false);
  const [dataError, setDataError] = useState(null);
  const [myRequests, setMyRequests] = useState([]);

  const [books, setBooks] = useState([]);
  const [requests, setRequests] = useState([]);
  const [waitlist, setWaitlist] = useState([]);
  const [rawUsers, setRawUsers] = useState([]);
  const [hiddenByUid, setHiddenByUid] = useState(null); // email e telefoni: solo per gli admin
  const [reviews, setReviews] = useState([]);
  const [comments, setComments] = useState([]);
  const [allarmi, setAllarmi] = useState([]);
  const [serverState, setServerState] = useState({ attivo: true, last_force_reload: null });
  const [bannedDevices, setBannedDevices] = useState([]);
  // Account unico per email: metodi collegati allo stesso uid,
  // richiesta password post-Google, conflitto account-exists in attesa.
  const [authMethods, setAuthMethods] = useState([]);
  const [passwordSetup, setPasswordSetup] = useState(null); // { email, required }
  const [pendingGoogleLink, setPendingGoogleLink] = useState(null); // { email }
  const pendingGoogleCredRef = useRef(null);
  // Evita che lo snapshot profilo proponga la password come facoltativa
  // mentre loginWithGoogle sta ancora decidendo se e' richiesta.
  const authFlowInProgressRef = useRef(false);
  const startSessionRef = useRef(() => {});
  const openSessionRef = useRef(null);
  // Cambio email in corso: {email, password}, solo in memoria. Al clic
  // sul link Firebase chiude l'accesso vecchio: serve a riaprirlo da soli.
  const newLoginRef = useRef(null);
  const enteringRef = useRef(false);
  const [pendingVerification, setPendingVerification] = useState(null);
  const [authPrefill, setAuthPrefill] = useState(null);
  const sessionAuthUidRef = useRef(null);
  // Accessi collegati (uid accesso -> uid profilo), nascosti dagli elenchi.
  const aliasesRef = useRef(new Map());

  const [wishlist, setWishlist] = useState(loadWishlist);
  const [isOffline, setIsOffline] = useState(() => (typeof navigator !== 'undefined' ? !navigator.onLine : false));
  const [now, setNow] = useState(() => Date.now());
  const [chaosEvent, setChaosEvent] = useState(null);

  const isLoadedRef = useRef(false);
  const lastChaosTimestampRef = useRef(0);

  const isGod = userData?.ruolo === 'god';
  const isAdmin = userData?.ruolo === 'admin' || isGod;
  const hasGoogleProvider = authMethods.includes('google.com');
  const hasPasswordProvider = authMethods.includes('password');

  /**
   * Dopo un accesso Google senza provider password: nuovi account =
   * password richiesta; esistenti = proposta discreta (rinviabile,
   * poi silenzio per un giorno su questo dispositivo).
   */
  const maybePromptPasswordSetup = useCallback((fbUser, { isNewUser = false, lost = false } = {}) => {
    if (!fbUser) return;
    const methods = providerIdsOf(fbUser);
    if (!methods.includes('google.com') || methods.includes('password')) {
      setPasswordSetup(null);
      return;
    }
    let required = isNewUser;
    try {
      if (isNewUser) localStorage.setItem(PASSWORD_REQUIRED_KEY(fbUser.uid), '1');
      if (localStorage.getItem(PASSWORD_REQUIRED_KEY(fbUser.uid)) === '1') required = true;
      if (!required && !lost) {
        const snoozeUntil = Number(localStorage.getItem(PASSWORD_SNOOZE_KEY(fbUser.uid)) || 0);
        if (snoozeUntil > Date.now()) return;
      }
    } catch {
      // storage non disponibile: si propone comunque
    }
    const email = normalizeEmail(fbUser.email);
    // Lo snapshot del profilo arriva dopo: non deve perdere il motivo.
    setPasswordSetup((prev) => ({ email, required, lost: lost || (prev?.email === email && prev.lost === true) }));
  }, []);

  // Live clock every 60s for loan countdowns (la granularita' mostrata
  // e' in giorni/ore: 15s svegliava solo render inutili)
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  // Online / offline detection
  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Persist wishlist
  const toggleWishlist = useCallback((bookId) => {
    setWishlist((prev) => {
      const exists = prev.includes(bookId);
      const next = exists ? prev.filter((id) => id !== bookId) : [...prev, bookId];
      try {
        localStorage.setItem('libreria_wishlist_v1', JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      toast.success(exists ? 'Rimosso dalla lista Da leggere' : 'Salvato nella lista Da leggere');
      return next;
    });
  }, []);

  // Auth & Firestore subscriptions
  useEffect(() => {
    let unsubs = [];
    let cleanupLifecycle = null;

    const clearSubs = () => {
      unsubs.forEach((fn) => {
        try {
          fn();
        } catch {
          // ignore
        }
      });
      unsubs = [];
      if (cleanupLifecycle) {
        cleanupLifecycle();
        cleanupLifecycle = null;
      }
    };

    let authRun = 0;

    const endSession = () => {
      clearSubs();
      sessionAuthUidRef.current = null;
      isLoadedRef.current = false;
      setUser(null);
      setPendingVerification(null);
      setAuthMethods([]);
      setPasswordSetup(null);
      setIsLoaded(false);
      setBooksLoaded(false);
      setDataError(null);
      setMyRequests([]);
      setUserData({ libri_letti: [], badge: null, volte_admin: 0, ruolo: 'utente' });
      setBooks([]);
      setRequests([]);
      setWaitlist([]);
      setRawUsers([]);
      setHiddenByUid(null);
      setReviews([]);
      setComments([]);
      setAllarmi([]);
      setServerState({ attivo: true, last_force_reload: null });
      setBannedDevices([]);
      setAuthReady(true);
    };

    // Il profilo aperto non c'e' piu': unito a un altro (si passa a
    // quello, senza uscire) oppure eliminato da un admin.
    const reopenProfile = async (fbUser) => {
      try {
        const found = await findProfile(fbUser);
        if (sessionAuthUidRef.current !== fbUser.uid) return;
        if (found) {
          startSession(fbUser, found.uid);
          return;
        }
        toast.error("Il tuo account è stato rimosso dall'amministratore.");
      } catch (err) {
        if (isNetworkError(err)) return;
        toast.error(
          err.code === 'libreria/da-verificare'
            ? "Il tuo account è stato rimosso dall'amministratore."
            : err.message
        );
      }
      signOut(auth).catch(() => {});
    };

    const unsubAuth = onAuthStateChanged(auth, async (fbUser) => {
      authRun += 1;
      const run = authRun;
      if (!fbUser) {
        // Email appena cambiata: Firebase ha chiuso l'accesso vecchio, la
        // schermata di attesa riapre quello nuovo.
        if (newLoginRef.current) return;
        const nuova = readVerify()?.nuova;
        if (nuova) {
          saveVerify(null);
          setAuthPrefill({ mode: 'login', email: nuova });
        }
        endSession();
        return;
      }
      // Durante un accesso decide la funzione di accesso: l'app si apre
      // solo a profilo trovato, mai "dentro e poi fuori".
      if (authFlowInProgressRef.current || enteringRef.current || sessionAuthUidRef.current === fbUser.uid) return;
      const eraInAttesa = readVerify(fbUser.uid) !== null;
      let profileUid = null;
      let attesa = null;
      try {
        if (isConfirmed(fbUser)) {
          profileUid = await cachedProfileUid(fbUser);
          // Token fresco prima di aprire: le regole guardano quello.
          if (profileUid) await freshToken(fbUser).catch(() => {});
        }
        if (!profileUid) profileUid = (await findProfile(fbUser))?.uid || null;
      } catch (err) {
        if (!isConfirmed(fbUser)) {
          // Senza rete non si sa se il profilo c'e' gia': lo dice la cache.
          const esistente = err.esistente || ((await cachedProfileUid(fbUser)) ? {} : null);
          attesa = await pendingVerificationOf(fbUser, { esistente });
        } else if (isNetworkError(err)) profileUid = fbUser.uid;
      }
      if (run !== authRun || authFlowInProgressRef.current) return;
      if (attesa) {
        endSession();
        setPendingVerification(attesa);
        return;
      }
      if (!profileUid && eraInAttesa) {
        // Email confermata mentre il sito era chiuso (o dal link, che
        // riapre qui): si crea il profilo e si entra.
        endSession();
        openSessionRef.current?.(fbUser);
        return;
      }
      if (profileUid) startSession(fbUser, profileUid);
      else endSession(); // nessun profilo: schermata di accesso, senza disconnettere le altre schede
    });

    function startSession(fbUser, profileUid) {
      clearSubs();
      sessionAuthUidRef.current = fbUser.uid;
      isLoadedRef.current = false;
      setUser(sessionUserOf(fbUser, profileUid));
      setPendingVerification(null);
      setAuthPrefill(null);
      saveVerify(null);
      newLoginRef.current = null;
      setAuthMethods(providerIdsOf(fbUser));
      setIsLoaded(false);
      setBooksLoaded(false);
      setDataError(null);
      setMyRequests([]);
      setAuthReady(true);

      const userRef = doc(db, 'utenti', profileUid);
      syncHidden(fbUser, profileUid, deviceId).catch(() => {});

      // "Visto di recente": al massimo una scrittura ogni 5 minuti. Ogni
      // scrittura qui viene riletta da tutti i collegati.
      const handleVisibility = () => {
        if (document.visibilityState === 'visible') touchLastActive(profileUid);
      };
      handleVisibility();
      document.addEventListener('visibilitychange', handleVisibility);
      cleanupLifecycle = () => document.removeEventListener('visibilitychange', handleVisibility);

      unsubs.push(
        onSnapshot(userRef, (snap) => {
          if (snap.exists()) {
            const data = snap.data();
            if (data.alias_di && data.alias_di !== profileUid && profileUid === fbUser.uid) {
              startSession(fbUser, data.alias_di);
              return;
            }
            setUserData({
              ...data,
              libri_letti: Array.isArray(data.libri_letti) ? data.libri_letti : [],
            });
            setIsLoaded(true);
            isLoadedRef.current = true;
            // Sessione ripristinata: se e' un account Google senza
            // password, proponi/richiedi di impostarla (stesso uid,
            // niente secondo account). Durante un login in corso decide
            // la funzione di login, che sa se l'account e' nuovo.
            if (!authFlowInProgressRef.current && profileUid === fbUser.uid) maybePromptPasswordSetup(fbUser);
          } else if (!snap.metadata.fromCache) {
            reopenProfile(fbUser);
          }
        },
        () => {})
      );

      unsubs.push(
        onSnapshot(
          doc(db, 'sistema', 'stato_server'),
          (snap) => {
            if (snap.exists()) {
              setServerState(snap.data());
            } else {
              setServerState({ attivo: true, last_force_reload: null });
            }
          },
          (err) => {
            if (err.code === 'permission-denied') {
              setServerState((prev) => ({ ...prev, attivo: false }));
            }
          }
        )
      );

      unsubs.push(
        onSnapshot(
          doc(db, 'sistema', 'blacklist'),
          (snap) => {
            if (snap.exists()) {
              setBannedDevices(snap.data().devices || []);
            }
          },
          () => {}
        )
      );

      const readBooks = docsReader((d) => {
        const data = d.data();
        return { id: d.id, ...data, autore: cleanAuthor(data.autore) };
      });
      const readReviews = docsReader();
      const readComments = docsReader();
      const readUsers = docsReader();
      const readRequests = docsReader();
      const readMine = docsReader();

      unsubs.push(
        onSnapshot(
          collection(db, 'libri'),
          (snap) => {
            setBooks(readBooks(snap));
            setBooksLoaded(true);
            setDataError(null);
          },
          (err) => {
            setDataError(err?.message || 'Impossibile caricare il catalogo.');
          }
        )
      );

      unsubs.push(
        onSnapshot(
          collection(db, 'recensioni'),
          (snap) => {
            setReviews(readReviews(snap).sort((a, b) => toMillis(b.data) - toMillis(a.data)));
          },
          () => {}
        )
      );

      unsubs.push(
        onSnapshot(
          collection(db, 'commenti'),
          (snap) => {
            setComments(readComments(snap).sort((a, b) => toMillis(a.data) - toMillis(b.data)));
          },
          () => {}
        )
      );

      unsubs.push(
        onSnapshot(
          collection(db, 'utenti'),
          (snap) => {
            const all = readUsers(snap);
            aliasesRef.current = new Map(all.filter((u) => u.alias_di).map((u) => [u.id, u.alias_di]));
            setRawUsers(all);
          },
          () => {}
        )
      );

      // Richieste da approvare e coda: un solo ascolto per entrambe.
      unsubs.push(
        onSnapshot(
          query(collection(db, 'richieste'), where('stato', 'in', ['in_attesa', 'in_coda'])),
          (snap) => {
            const all = readRequests(snap);
            setRequests(all.filter((r) => r.stato === 'in_attesa'));
            setWaitlist(all.filter((r) => r.stato === 'in_coda'));
          },
          () => {}
        )
      );

      // Tutte le richieste dell'utente (in attesa, in coda, approvate,
      // rifiutate) per la sezione "Esiti recenti": equality singola su
      // richiedente_uid, nessun indice composto richiesto.
      unsubs.push(
        onSnapshot(
          query(collection(db, 'richieste'), where('richiedente_uid', '==', profileUid)),
          (snap) => {
            setMyRequests(readMine(snap).sort((a, b) => toMillis(b.data) - toMillis(a.data)));
          },
          () => {}
        )
      );

      unsubs.push(
        onSnapshot(
          doc(db, 'sistema', 'caos'),
          (snap) => {
            if (!snap.exists()) return;
            const data = snap.data();
            const tsMs = toMillis(data.timestamp);
            if (!tsMs) return;
            const age = Date.now() - tsMs;
            if (age < 15_000 && tsMs !== lastChaosTimestampRef.current) {
              const targets = data.targets || ['all'];
              if (targets.includes('all') || targets.includes(profileUid)) {
                lastChaosTimestampRef.current = tsMs;
                setChaosEvent({
                  id: tsMs,
                  evento: data.evento,
                  messaggio: data.messaggio || '',
                });
              }
            }
          },
          () => {}
        )
      );
    }
    startSessionRef.current = startSession;

    return () => {
      clearSubs();
      unsubAuth();
    };
  }, []);

  // Email e telefoni: li riceve solo un admin. Se le regole nuove non
  // sono ancora pubblicate la lettura e' vietata e resta tutto com'era.
  useEffect(() => {
    if (!user?.uid || !isAdmin) return undefined;
    return onSnapshot(
      collection(db, 'utenti_privati'),
      (snap) => setHiddenByUid(new Map(snap.docs.map((d) => [d.id, d.data()]))),
      () => setHiddenByUid(null)
    );
  }, [user?.uid, isAdmin]);

  // Trasloco delle email ancora nei profili pubblici, una volta sola.
  const movingRef = useRef(false);
  useEffect(() => {
    if (!isAdmin || !hiddenByUid || movingRef.current) return;
    if (!rawUsers.some((u) => 'email' in u || 'deviceId' in u)) return;
    movingRef.current = true;
    hideOldEmails(rawUsers, hiddenByUid, { isGod }).catch(() => {});
  }, [isAdmin, isGod, hiddenByUid, rawUsers]);

  // Elenco dei compagni: senza rimandi, e senza email per chi non e' admin.
  const users = useMemo(
    () =>
      rawUsers
        .filter((u) => !u.alias_di)
        .map(({ email, deviceId: telefono, ...u }) =>
          isAdmin
            ? {
                ...u,
                email: hiddenByUid?.get(u.id)?.email || email || '',
                deviceId: hiddenByUid?.get(u.id)?.deviceId || telefono || '',
              }
            : u
        ),
    [rawUsers, hiddenByUid, isAdmin]
  );

  // Registro di sicurezza: lo legge solo chi lo vede (admin).
  useEffect(() => {
    if (!user?.uid || !isAdmin) return undefined;
    return onSnapshot(
      doc(db, 'sistema', 'sicurezza'),
      (snap) => setAllarmi(snap.exists() ? snap.data().log || [] : []),
      () => {}
    );
  }, [user?.uid, isAdmin]);

  const usersMap = useMemo(() => {
    const map = new Map();
    for (const u of users) {
      map.set(u.id, u);
    }
    return map;
  }, [users]);

  const touchActive = useCallback(() => {
    if (user) whenIdle(() => auth.currentUser && touchLastActive(user.uid));
  }, [user]);

  // --- AUTH ACTIONS ---
  // Un profilo solo per email. Firebase tiene un accesso per email
  // (Authentication > Settings > User account linking: "Link accounts
  // that use the same email"); se comunque esistono due accessi con la
  // stessa email, findProfile li porta allo stesso profilo.
  const applyAuthPersistence = async (rememberMe = true) => {
    try {
      localStorage.setItem('libreria_remember_me', rememberMe ? 'true' : 'false');
    } catch {
      // ignore storage errors
    }
    await setPersistence(
      auth,
      rememberMe ? browserLocalPersistence : browserSessionPersistence
    ).catch(() => {});
  };

  /** Un accesso alla volta: finche' dura, la sessione la apre solo lui. */
  const withAuthFlow = async (fn) => {
    authFlowInProgressRef.current = true;
    try {
      return await fn();
    } finally {
      authFlowInProgressRef.current = false;
    }
  };

  /** Nome libero: con un omonimo diventa "Anna 2", "Anna 3"… */
  const freeDisplayName = async (fbUser, nome) => {
    const base =
      cleanDisplayName(nome || fbUser.displayName) ||
      cleanDisplayName((emailOf(fbUser).split('@')[0] || '').replace(/[._-]+/g, ' ')) ||
      'Lettore';
    try {
      for (let n = 1; n < 10; n += 1) {
        const name = n === 1 ? base : cleanDisplayName(`${base.slice(0, 36)} ${n}`);
        const clash = await getDocs(query(collection(db, 'utenti'), where('nome', '==', name)));
        if (!clash.docs.some((d) => d.id !== fbUser.uid && !d.data().alias_di)) return name;
      }
    } catch {
      // controllo facoltativo: un omonimo non blocca l'accesso
    }
    return base;
  };

  /**
   * Ultimo passo di ogni accesso: trova (o crea) il profilo e SOLO
   * allora apre l'app. Non elimina mai l'accesso Firebase e non azzera
   * mai un profilo esistente. Se fallisce si torna alla schermata di
   * accesso, che mostra il motivo.
   */
  const openSession = async (fbUser, { nome = '' } = {}) => {
    try {
      const metodi = providerIdsOf(fbUser);
      let found = await findProfile(fbUser);
      const created = !found;
      if (!found) {
        const profile = {
          nome: await freeDisplayName(fbUser, nome),
          ruolo: 'utente',
          volte_admin: 0,
          libri_letti: [],
          badge: null,
          avatar: fbUser.photoURL || null,
          metodi_accesso: metodi,
          lastActive: serverTimestamp(),
        };
        await createProfile(fbUser, profile, deviceId);
        found = { uid: fbUser.uid, data: profile, isAlias: false };
      } else {
        const old = found.data;
        const known = Array.isArray(old.metodi_accesso) ? old.metodi_accesso : [];
        const merged = found.isAlias ? [...new Set([...known, ...metodi])] : metodi;
        const updates = {};
        if (known.slice().sort().join() !== merged.slice().sort().join()) updates.metodi_accesso = merged;
        if (!old.avatar && fbUser.photoURL) updates.avatar = fbUser.photoURL;
        if (Object.keys(updates).length > 0) {
          updateDoc(doc(db, 'utenti', found.uid), updates).catch(() => {});
        }
      }
      // Google toglie la password a un'email mai confermata: va detto.
      const passwordLost =
        !created &&
        !found.isAlias &&
        !metodi.includes('password') &&
        (found.data.metodi_accesso || []).includes('password');
      startSessionRef.current(fbUser, found.uid);
      return { ...found, created, passwordLost };
    } catch (err) {
      if (err.code === 'libreria/da-verificare') {
        // A chi era gia' iscritto si chiede prima se l'email e' giusta.
        setPendingVerification(await pendingVerificationOf(fbUser, { send: !err.esistente, esistente: err.esistente }));
        return { pending: true };
      }
      // In attesa di conferma senza rete: si resta dove si e'.
      if (!isNetworkError(err) || readVerify(fbUser.uid) === null) await signOut(auth).catch(() => {});
      if (err.code === 'permission-denied' && !fbUser.email) {
        throw new Error(
          'Google non ci dice la tua email confermata, quindi non possiamo aprire il tuo profilo. Entra con email e password e avvisa chi gestisce la libreria.'
        );
      }
      if (err.code === 'permission-denied') {
        throw new Error('Accesso riuscito, ma il database ha rifiutato il profilo. Avvisa chi gestisce la libreria.');
      }
      if (isNetworkError(err)) throw new Error('Connessione assente o lenta: riprova tra poco.');
      throw err;
    }
  };

  openSessionRef.current = (fbUser) =>
    withAuthFlow(async () => {
      try {
        const { created } = await openSession(fbUser, { nome: fbUser.displayName });
        toast.success(created ? 'Email confermata! Benvenuto in Libreria 2ALD.' : 'Email confermata! Tutto a posto.');
      } catch (err) {
        toast.error(err.message);
      }
    });

  /** Dopo il cambio di email l'accesso vecchio non vale piu': si apre il nuovo. */
  const loginWithNewEmail = async () => {
    const next = newLoginRef.current;
    if (!next) return false;
    enteringRef.current = true;
    try {
      const cred = await signInWithEmailAndPassword(auth, next.email, next.password);
      return cred.user.emailVerified;
    } catch (err) {
      enteringRef.current = false;
      if (isNetworkError(err)) throw new Error('Connessione assente o lenta: riprova tra poco.');
      return false;
    }
  };

  /** Accesso finito: si torna alla schermata iniziale, con l'email gia' scritta. */
  const backToLogin = async (email) => {
    newLoginRef.current = null;
    enteringRef.current = false;
    saveVerify(null);
    setAuthPrefill(email ? { mode: 'login', email } : null);
    setPendingVerification(null);
    await signOut(auth).catch(() => {});
  };

  /** True se il link e' stato aperto, da qualunque dispositivo. */
  const checkEmailVerified = async () => {
    const fbUser = auth.currentUser;
    try {
      if (fbUser) {
        if (!fbUser.emailVerified) await fbUser.reload();
        if (auth.currentUser) return auth.currentUser.emailVerified === true;
      }
    } catch (err) {
      if (isNetworkError(err)) throw new Error('Connessione assente o lenta: riprova tra poco.');
      if (!['auth/user-token-expired', 'auth/user-not-found', 'auth/user-disabled', 'auth/invalid-user-token'].includes(err.code)) {
        throw new Error('Controllo non riuscito: riprova tra poco.');
      }
    }
    if (await loginWithNewEmail()) return true;
    await backToLogin(pendingVerification?.email);
    throw new Error('Accesso scaduto: entra di nuovo con email e password.');
  };

  const enterVerified = async () => {
    try {
      if (auth.currentUser && !authFlowInProgressRef.current) await openSessionRef.current(auth.currentUser);
    } finally {
      enteringRef.current = false;
    }
  };

  const resendPendingVerification = async () => {
    if (!auth.currentUser) return;
    const esistente = pendingVerification?.esistente ? { nome: pendingVerification.nome } : null;
    setPendingVerification(await pendingVerificationOf(auth.currentUser, { send: true, esistente }));
  };

  /** Email sbagliata: si torna all'iscrizione con il nome gia' scritto. */
  const changePendingEmail = async () => {
    // Prima di uscire: la schermata di accesso lo legge quando si apre.
    setAuthPrefill({ mode: 'register', nome: pendingVerification?.nome || '', email: pendingVerification?.email || '' });
    await logout();
  };

  /**
   * Chi aveva gia' un account con un'email sbagliata: la cambia da qui.
   * Resta lo stesso account (profilo, prestiti, recensioni). Firebase
   * scrive alla NUOVA email e la cambia solo dopo il clic sul link:
   * un indirizzo di altri non si puo' prendere.
   */
  const changeAccountEmail = async (password, newEmail) => {
    const fbUser = auth.currentUser;
    if (!fbUser) throw new Error('Accesso scaduto: esci e rientra.');
    const email = normalizeEmail(await verifyEmailRealDomain(newEmail));
    if (email === emailOf(fbUser)) {
      throw new Error('È la stessa email di adesso. Se è giusta, torna indietro e fatti mandare il link.');
    }
    try {
      await reauthenticateWithCredential(fbUser, EmailAuthProvider.credential(fbUser.email, password));
    } catch (err) {
      if (WRONG_LOGIN.includes(err.code)) throw new Error('Password non corretta: è quella con cui entri di solito.');
      if (err.code === 'auth/too-many-requests') throw new Error('Troppi tentativi. Riprova tra qualche minuto.');
      if (isNetworkError(err)) throw new Error('Connessione assente o lenta: riprova tra poco.');
      throw new Error('Non riusciamo a controllare la password. Esci, rientra e riprova.');
    }
    try {
      await sendMailWithReturn((settings) => verifyBeforeUpdateEmail(fbUser, email, settings), 'confermata');
    } catch (err) {
      if (err.code === 'auth/email-already-in-use') {
        throw new Error('Questa email ha già un altro account. Esci ed entra con quella, oppure scegline un’altra.');
      }
      if (err.code === 'auth/invalid-email' || err.code === 'auth/invalid-new-email') {
        throw new Error("Il formato dell'email non è valido.");
      }
      throw new Error(mailError(err));
    }
    newLoginRef.current = { email, password };
    saveVerify({ uid: fbUser.uid, at: Date.now(), nuova: email });
    setPendingVerification(
      await pendingVerificationOf(fbUser, { esistente: { nome: pendingVerification?.nome || '' } })
    );
  };

  const syncAuthMethods = async (fbUser) => {
    try {
      await fbUser.reload();
    } catch {
      // providerData locale resta comunque aggiornato dal link
    }
    const metodi = providerIdsOf(auth.currentUser || fbUser);
    setAuthMethods(metodi);
    if (auth.currentUser && user) {
      setUser(sessionUserOf(auth.currentUser, user.uid));
      await updateDoc(doc(db, 'utenti', user.uid), {
        metodi_accesso: metodi,
      }).catch(() => {});
    }
    return metodi;
  };

  const WRONG_LOGIN = ['auth/invalid-credential', 'auth/invalid-login-credentials', 'auth/user-not-found', 'auth/wrong-password'];

  const login = (email, password, rememberMe = true) =>
    withAuthFlow(async () => {
      await applyAuthPersistence(rememberMe);
      let cred;
      try {
        cred = await signInWithEmailAndPassword(auth, normalizeEmail(email), password);
      } catch (error) {
        if (WRONG_LOGIN.includes(error.code)) {
          throw new Error(
            'Email o password non corretti. Se ti sei iscritto con Google, usa "Continua con Google": da lì puoi impostare anche una password.'
          );
        }
        if (error.code === 'auth/invalid-email') throw new Error("Il formato dell'email non è valido.");
        if (error.code === 'auth/too-many-requests') {
          throw new Error('Troppi tentativi falliti. Riprova tra qualche minuto.');
        }
        if (error.code === 'auth/user-disabled') throw new Error('Questo account è stato disattivato.');
        if (isNetworkError(error)) throw new Error('Connessione assente o lenta: riprova tra poco.');
        throw error;
      }
      await openSession(cred.user);
    });

  const register = async (nome, email, password, rememberMe = true) => {
    validateRegistrationInput(nome, email);
    const cleanEmail = normalizeEmail(await verifyEmailRealDomain(email));
    const cleanNome = cleanDisplayName(nome);

    return withAuthFlow(async () => {
      await applyAuthPersistence(rememberMe);
      let cred;
      let isNew = true;
      try {
        cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      } catch (error) {
        if (error.code === 'auth/email-already-in-use') {
          // Gia' iscritto: se la password e' giusta lo si fa entrare.
          try {
            cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
            isNew = false;
          } catch {
            throw new Error(
              'Questa email è già registrata. Passa ad "Accedi", entra con Google, oppure usa "Password dimenticata?".'
            );
          }
        } else if (error.code === 'auth/weak-password') {
          throw new Error('La password deve avere almeno 6 caratteri.');
        } else if (error.code === 'auth/invalid-email') {
          throw new Error("Il formato dell'email non è valido.");
        } else if (isNetworkError(error)) {
          throw new Error('Connessione assente o lenta: riprova tra poco.');
        } else {
          throw error;
        }
      }
      if (isNew || !cred.user.emailVerified) await updateProfile(cred.user, { displayName: cleanNome }).catch(() => {});
      const { pending } = await openSession(cred.user, { nome: cleanNome });
      if (!pending) toast.success('Avevi già un account: sei entrato in quello.');
    });
  };

  const loginWithGoogle = (rememberMe = true) =>
    withAuthFlow(async () => {
      await applyAuthPersistence(rememberMe);
      let cred;
      try {
        cred = await signInWithPopup(auth, googleProvider);
      } catch (error) {
        if (error.code === 'auth/cancelled-popup-request') return;
        if (error.code === 'auth/popup-closed-by-user') {
          throw new Error('Accesso con Google annullato.');
        }
        if (error.code === 'auth/popup-blocked') {
          throw new Error('Il browser ha bloccato il popup di Google. Consenti i popup e riprova.');
        }
        if (error.code === 'auth/account-exists-with-different-credential') {
          // Firebase chiede una prova sola volta: la password
          // dell'account esistente, poi Google resta collegato per sempre.
          const pendingCred = GoogleAuthProvider.credentialFromError(error);
          const email = normalizeEmail(error.customData?.email || error.email);
          if (pendingCred && email) {
            pendingGoogleCredRef.current = pendingCred;
            setPendingGoogleLink({ email });
            throw new Error(
              `Hai già un account con ${email}. Scrivi la sua password qui sotto, solo per questa volta: poi entrerai sempre con Google.`
            );
          }
          throw new Error(
            'Esiste già un account con questa email. Accedi con email e password, poi collega Google dal tuo profilo.'
          );
        }
        if (error.code === 'auth/unauthorized-domain') {
          throw new Error(
            'Dominio non ancora autorizzato in Firebase Authentication (Impostazioni → Domini autorizzati).'
          );
        }
        if (error.code === 'auth/operation-not-allowed') {
          throw new Error(
            'Attiva l’accesso con Google nella Console Firebase (Authentication → Sign-in method → Google).'
          );
        }
        if (isNetworkError(error)) throw new Error('Errore di rete: controlla la connessione e riprova.');
        throw new Error(error.message || "Impossibile completare l'accesso con Google.");
      }
      const session = await openSession(cred.user);
      if (session.pending) return;
      toast.success(
        session.created
          ? 'Accesso con Google completato! Benvenuto in Libreria 2ALD.'
          : `Bentornato, ${(session.data.nome || 'Lettore').split(' ')[0]}!`
      );
      // Account nuovo: la password si sceglie ora, una volta sola.
      if (!session.isAlias) {
        maybePromptPasswordSetup(cred.user, { isNewUser: session.created, lost: session.passwordLost });
      }
    });

  /** Google su un account email+password: prova la password, poi collega. */
  const completePendingGoogleLink = (password, rememberMe = true) =>
    withAuthFlow(async () => {
      const pendingCred = pendingGoogleCredRef.current;
      const email = pendingGoogleLink?.email;
      if (!pendingCred || !email) {
        throw new Error('Collegamento scaduto: riprova con "Continua con Google".');
      }
      await applyAuthPersistence(rememberMe);
      let cred;
      try {
        cred = await signInWithEmailAndPassword(auth, email, password);
      } catch (err) {
        if (WRONG_LOGIN.includes(err.code)) {
          throw new Error('Password non corretta per questo account. Riprova o usa "Password dimenticata?".');
        }
        if (isNetworkError(err)) throw new Error('Connessione assente o lenta: riprova tra poco.');
        throw new Error(err.message || 'Accesso non riuscito.');
      }
      let linked = true;
      try {
        await linkWithCredential(cred.user, pendingCred);
      } catch (err) {
        linked = err.code === 'auth/provider-already-linked';
      }
      pendingGoogleCredRef.current = null;
      setPendingGoogleLink(null);
      const { pending } = await openSession(cred.user);
      if (pending) return;
      if (linked) {
        toast.success('Google collegato! Ora entri nello stesso account con Google o con la password.');
      } else {
        toast.info('Sei entrato con la password. Google non si è collegato: riprova dal profilo.');
      }
    });

  const cancelPendingGoogleLink = () => {
    pendingGoogleCredRef.current = null;
    setPendingGoogleLink(null);
  };

  /**
   * Imposta la password su un account nato con Google, collegandola
   * allo stesso uid: da quel momento login Google OPPURE email+password
   * portano allo stesso profilo. La password non viene mai salvata.
   */
  const clearPasswordFlags = (authUid) => {
    try {
      localStorage.removeItem(PASSWORD_REQUIRED_KEY(authUid));
      localStorage.removeItem(PASSWORD_SNOOZE_KEY(authUid));
    } catch {
      // storage non disponibile
    }
  };

  const setPasswordForCurrentAccount = async (password) => {
    const fbUser = auth.currentUser;
    if (!fbUser) throw new Error('Devi prima accedere al tuo account.');
    const email = normalizeEmail(fbUser.email);
    if (!email) throw new Error('Questo account non ha un’email: impossibile impostare una password.');
    if (!password || password.length < 6) {
      throw new Error('La password deve avere almeno 6 caratteri.');
    }
    if (providerIdsOf(fbUser).includes('password')) {
      setPasswordSetup(null);
      toast.info('Hai già una password collegata a questo account.');
      return;
    }
    try {
      await linkWithCredential(fbUser, EmailAuthProvider.credential(email, password));
    } catch (err) {
      if (err.code === 'auth/provider-already-linked') {
        // gia' collegata (es. altro dispositivo): ok
      } else if (err.code === 'auth/weak-password') {
        throw new Error('La password deve avere almeno 6 caratteri.');
      } else if (err.code === 'auth/credential-already-in-use' || err.code === 'auth/email-already-in-use') {
        // Seconda strada: password messa direttamente su questo accesso.
        // Se fallisce anche questa, la password sta su un altro accesso
        // con la stessa email, che porta gia' a questo profilo.
        try {
          await updatePassword(fbUser, password);
        } catch (err2) {
          if (err2.code === 'auth/requires-recent-login') {
            throw appError('libreria/serve-google', 'Per sicurezza conferma che sei tu: un tocco con Google e la password è salva.');
          }
          if (isNetworkError(err2)) throw new Error('Connessione assente o lenta: riprova tra poco.');
          clearPasswordFlags(fbUser.uid);
          setPasswordSetup(null);
          toast.info('Questa email risulta già con una password: usa quella, oppure "Password dimenticata?".');
          return;
        }
      } else if (err.code === 'auth/requires-recent-login') {
        throw appError('libreria/serve-google', 'Per sicurezza conferma che sei tu: un tocco con Google e la password è salva.');
      } else if (isNetworkError(err)) {
        throw new Error('Connessione assente o lenta: riprova tra poco.');
      } else if (err.code === 'auth/invalid-email') {
        throw new Error("Il formato dell'email non è valido.");
      } else {
        throw new Error(err.message || 'Impossibile impostare la password ora.');
      }
    }
    clearPasswordFlags(fbUser.uid);
    setPasswordSetup(null);
    await syncAuthMethods(fbUser);
    toast.success('Password impostata! Ora puoi accedere anche con email e password, stesso account.');
  };

  /** Accesso Google di qualche ora fa: Firebase vuole rivederlo. */
  const confirmWithGoogle = async () => {
    try {
      await reauthenticateWithPopup(auth.currentUser, googleProvider);
    } catch (err) {
      if (err.code === 'auth/user-mismatch') throw new Error('Hai scelto un altro account Google: usa quello di questo profilo.');
      if (err.code === 'auth/popup-blocked') throw new Error('Il browser ha bloccato la finestra di Google. Consentila e riprova.');
      if (isNetworkError(err)) throw new Error('Connessione assente o lenta: riprova tra poco.');
      throw new Error('Conferma con Google annullata.');
    }
  };

  /** Dal profilo: aggiunge la password quando si vuole. */
  const openPasswordSetup = () => {
    if (auth.currentUser) setPasswordSetup({ email: emailOf(auth.currentUser), required: false, lost: false, chiesta: true });
  };

  const snoozePasswordSetup = () => {
    if (auth.currentUser) {
      try {
        localStorage.setItem(
          PASSWORD_SNOOZE_KEY(auth.currentUser.uid),
          String(Date.now() + DAY_MS)
        );
      } catch {}
    }
    setPasswordSetup(null);
  };

  const linkGoogleAccount = async () => {
    if (!auth.currentUser) throw new Error('Devi prima accedere al tuo account.');
    try {
      const res = await linkWithPopup(auth.currentUser, googleProvider);
      if (!userData.avatar && res.user?.photoURL) {
        await updateDoc(doc(db, 'utenti', user.uid), { avatar: res.user.photoURL }).catch(() => {});
      }
      await syncAuthMethods(res.user);
      toast.success('Account Google collegato! Ora puoi accedere anche con Google.');
    } catch (error) {
      if (error.code === 'auth/cancelled-popup-request') return;
      if (error.code === 'auth/popup-closed-by-user') {
        throw new Error('Collegamento con Google annullato.');
      }
      if (error.code === 'auth/provider-already-linked') {
        toast.info('Il tuo account Google è già collegato.');
        return;
      }
      if (error.code === 'auth/credential-already-in-use') {
        throw new Error('Questo account Google è già associato a un altro profilo.');
      }
      if (error.code === 'auth/popup-blocked') {
        throw new Error('Popup bloccato dal browser. Consenti i popup e riprova.');
      }
      throw new Error(error.message || "Impossibile collegare l'account Google.");
    }
  };

  const resetPassword = async (email) => {
    const cleanEmail = normalizeEmail(await verifyEmailRealDomain(email));
    try {
      await sendMailWithReturn((settings) => sendPasswordResetEmail(auth, cleanEmail, settings), 'reimpostata');
      toast.success(`Email di recupero inviata a ${cleanEmail}. Controlla anche lo spam.`);
      return cleanEmail;
    } catch (error) {
      if (error.code === 'auth/invalid-email') {
        throw new Error("Il formato dell'email non è valido.");
      }
      if (error.code === 'auth/user-not-found') {
        throw new Error('Nessun account registrato con questa email.');
      }
      if (error.code === 'auth/too-many-requests') {
        throw new Error('Troppe richieste ravvicinate. Riprova tra qualche minuto.');
      }
      if (error.code === 'auth/network-request-failed') {
        throw new Error('Errore di rete: controlla la connessione e riprova.');
      }
      throw new Error(error.message || "Impossibile inviare l'email di recupero.");
    }
  };

  const logout = async () => {
    if (user) {
      // Senza rete la scrittura non risponde mai: si esce comunque.
      await Promise.race([
        updateDoc(doc(db, 'utenti', user.uid), { lastActive: null }).catch(() => {}),
        new Promise((done) => setTimeout(done, 1500)),
      ]);
      forgetSeen(user.uid);
    }
    lastTouch.uid = null;
    setPasswordSetup(null);
    cancelPendingGoogleLink();
    newLoginRef.current = null;
    enteringRef.current = false;
    saveVerify(null);
    sessionStorage.clear();
    await signOut(auth);
  };

  // --- PROFILE ---
  const saveProfile = async ({ nome, file }) => {
    const cleanNome = cleanDisplayName(nome);
    if (!cleanNome) throw new Error('Il nome non può essere vuoto.');

    const oldNome = userData.nome;
    const oldAvatar = userData.avatar;

    if (cleanNome !== oldNome) {
      const nameSnap = await getDocs(query(collection(db, 'utenti'), where('nome', '==', cleanNome)));
      let nameTaken = false;
      nameSnap.forEach((d) => {
        if (d.id !== user.uid) nameTaken = true;
      });
      if (nameTaken) throw new Error('Questo nome è già in uso da un altro utente.');
      await updateProfile(auth.currentUser, { displayName: cleanNome });
    }

    let avatarUrl = oldAvatar ?? null;
    if (file) {
      avatarUrl = await compressImage(file, 128, 128, 0.55, true, 14_000);
    }

    await updateDoc(doc(db, 'utenti', user.uid), {
      nome: cleanNome,
      avatar: avatarUrl,
    });

    if (cleanNome !== oldNome || avatarUrl !== oldAvatar) {
      const tasks = [];
      for (const r of reviews.filter((x) => x.uid === user.uid)) {
        tasks.push(updateDoc(doc(db, 'recensioni', r.id), { nomeUtente: cleanNome, avatar: avatarUrl }));
      }
      for (const c of comments.filter((x) => x.uid === user.uid)) {
        tasks.push(updateDoc(doc(db, 'commenti', c.id), { nomeUtente: cleanNome, avatar: avatarUrl }));
      }
      if (isAdmin) {
        for (const b of books.filter((x) => x.noleggiato_da_uid === user.uid)) {
          tasks.push(updateDoc(doc(db, 'libri', b.id), { noleggiato_da: cleanNome }));
        }
        for (const b of books.filter((x) => x.caricato_da_uid === user.uid)) {
          tasks.push(updateDoc(doc(db, 'libri', b.id), { caricato_da: cleanNome }));
        }
      }
      await Promise.allSettled(tasks);
    }
    toast.success('Profilo aggiornato');
  };

  // --- BOOKS & LOANS ---
  // ID deterministici per le richieste: stesso utente+libro = stesso
  // documento su ogni dispositivo, niente doppioni da doppio tap/multi-device.
  // Una richiesta precedente rifiutata/approvata viene sovrascritta (ricreata).
  const richiediPrestito = async (libroId) => {
    if (!user) throw new Error('Devi accedere per richiedere un prestito.');
    if (
      requests.some(
        (r) =>
          r.tipo === 'prestito' &&
          r.libroId === libroId &&
          r.richiedente_uid === user.uid &&
          r.stato === 'in_attesa' &&
          r.id !== `prestito_${user.uid}_${libroId}`
      )
    ) {
      toast.info('Hai già una richiesta in attesa per questo libro.');
      return;
    }
    const reqRef = doc(db, 'richieste', `prestito_${user.uid}_${libroId}`);
    const bookRef = doc(db, 'libri', libroId);
    let titolo = '';
    let giaInAttesa = false;
    await runTransaction(db, async (tx) => {
      const [bookSnap, reqSnap] = await Promise.all([tx.get(bookRef), tx.get(reqRef)]);
      if (!bookSnap.exists()) throw new Error('Questo libro non esiste più nel catalogo.');
      const book = bookSnap.data();
      titolo = book.titolo || '';
      if (book.noleggiato_da_uid === user.uid) {
        throw new Error('Questo libro è già in prestito a te.');
      }
      const disponibile =
        (book.stato === 'disponibile' || book.stato == null) && !book.noleggiato_da_uid;
      if (!disponibile) {
        throw new Error(
          `"${titolo}" è in prestito${book.noleggiato_da ? ` a ${book.noleggiato_da}` : ''}: mettiti in coda, così quando torna tocca a te.`
        );
      }
      if (reqSnap.exists() && reqSnap.data().stato === 'in_attesa') {
        giaInAttesa = true;
        return;
      }
      tx.set(reqRef, {
        tipo: 'prestito',
        stato: 'in_attesa',
        libroId,
        titolo,
        richiedente: userData.nome || user.displayName || 'Utente',
        richiedente_uid: user.uid,
        data: serverTimestamp(),
      });
    });
    if (giaInAttesa) {
      toast.info('Hai già una richiesta in attesa per questo libro.');
      return;
    }
    toast.success(`Richiesta inviata per "${titolo}"`);
  };

  const toggleWaitlist = async (libroId) => {
    const book = books.find((b) => b.id === libroId);
    if (!book || !user) return;
    if (book.noleggiato_da_uid === user.uid) {
      toast.info('Questo libro è già in prestito a te: non serve la coda.');
      return;
    }
    // Uscita: rimuove sia l'ID deterministico sia eventuali vecchie
    // iscrizioni con ID casuale dello stesso utente per questo libro.
    const mine = waitlist.filter(
      (w) => w.tipo === 'coda' && w.libroId === libroId && w.richiedente_uid === user.uid
    );
    try {
      if (mine.length > 0) {
        await Promise.all(mine.map((w) => deleteDoc(doc(db, 'richieste', w.id))));
        toast.info(`Rimosso dalla coda per "${book.titolo}"`);
        return;
      }
      const codaRef = doc(db, 'richieste', `coda_${user.uid}_${libroId}`);
      let giaInCoda = false;
      await runTransaction(db, async (tx) => {
        const [bookSnap, codaSnap] = await Promise.all([tx.get(doc(db, 'libri', libroId)), tx.get(codaRef)]);
        if (!bookSnap.exists()) throw new Error('Questo libro non esiste più nel catalogo.');
        if (codaSnap.exists() && codaSnap.data().stato === 'in_coda') {
          giaInCoda = true;
          return;
        }
        tx.set(codaRef, {
          tipo: 'coda',
          stato: 'in_coda',
          libroId,
          titolo: bookSnap.data().titolo || book.titolo,
          richiedente: userData.nome || user.displayName || 'Utente',
          richiedente_uid: user.uid,
          data: serverTimestamp(),
        });
      });
      if (giaInCoda) {
        toast.info(`Sei già in coda per "${book.titolo}"`);
        return;
      }
      const posizione = sortedWaitlistForBook(waitlist, libroId).length + 1;
      toast.success(
        `Sei in coda per "${book.titolo}" (posizione ${posizione}): quando tocca a te lo vedi in cima al catalogo.`
      );
    } catch (err) {
      toast.error(err.message || 'Errore con la coda. Riprova.');
    }
  };

  const richiediProroga = async (libroId, giorni = 14) => {
    if (!user) throw new Error('Devi accedere per chiedere una proroga.');
    if (
      requests.some(
        (r) =>
          isProroga(r) &&
          r.libroId === libroId &&
          r.richiedente_uid === user.uid &&
          r.stato === 'in_attesa' &&
          r.id !== `proroga_${user.uid}_${libroId}`
      )
    ) {
      toast.info('Hai già una proroga in attesa per questo libro.');
      return;
    }
    const g = Math.max(1, Math.min(60, parseInt(giorni, 10) || 14));
    const reqRef = doc(db, 'richieste', `proroga_${user.uid}_${libroId}`);
    let titolo = '';
    let giaInAttesa = false;
    await runTransaction(db, async (tx) => {
      const [bookSnap, reqSnap] = await Promise.all([tx.get(doc(db, 'libri', libroId)), tx.get(reqRef)]);
      if (!bookSnap.exists()) throw new Error('Questo libro non esiste più nel catalogo.');
      const book = bookSnap.data();
      titolo = book.titolo || '';
      if (book.noleggiato_da_uid !== user.uid) {
        throw new Error('Puoi chiedere la proroga solo per un libro in prestito a te.');
      }
      if (reqSnap.exists() && reqSnap.data().stato === 'in_attesa') {
        giaInAttesa = true;
        return;
      }
      tx.set(reqRef, {
        tipo: 'proroga',
        stato: 'in_attesa',
        libroId,
        titolo,
        richiedente: userData.nome || user.displayName || 'Utente',
        richiedente_uid: user.uid,
        scadenza_attuale: toMillis(book.scadenza) || null,
        giorni_richiesti: g,
        data: serverTimestamp(),
      });
    });
    if (giaInAttesa) {
      toast.info('Hai già una proroga in attesa per questo libro.');
      return;
    }
    toast.success(`Proroga richiesta per «${titolo}»: decide l'amministratore`);
  };

  // "L'ho restituito": chi ha il libro lo dichiara, l'admin conferma.
  const richiediRestituzione = async (libroId) => {
    if (!user) throw new Error('Devi accedere per segnalare la restituzione.');
    const reqRef = doc(db, 'richieste', `restituzione_${user.uid}_${libroId}`);
    await runTransaction(db, async (tx) => {
      const [bookSnap, reqSnap] = await Promise.all([tx.get(doc(db, 'libri', libroId)), tx.get(reqRef)]);
      if (!bookSnap.exists()) throw new Error('Questo libro non esiste più nel catalogo.');
      const book = bookSnap.data();
      if (book.noleggiato_da_uid !== user.uid) {
        throw new Error('Questo libro non risulta più in prestito a te.');
      }
      if (reqSnap.exists() && reqSnap.data().stato === 'in_attesa') return;
      tx.set(reqRef, {
        tipo: 'proroga',
        restituzione: true,
        stato: 'in_attesa',
        libroId,
        titolo: book.titolo || '',
        richiedente: userData.nome || user.displayName || 'Utente',
        richiedente_uid: user.uid,
        data: serverTimestamp(),
      });
    });
    // Chi ha reso il libro non ha più bisogno della proroga in attesa.
    const proroga = requests.find(
      (r) => isProroga(r) && r.libroId === libroId && r.richiedente_uid === user.uid && r.stato === 'in_attesa'
    );
    if (proroga) await deleteDoc(doc(db, 'richieste', proroga.id)).catch(() => {});
    toast.success("Segnato: appena l'admin conferma, il libro torna libero");
  };

  // Annulla una propria richiesta in attesa / esce dalla coda.
  const annullaRichiesta = async (reqId) => {
    const req =
      myRequests.find((r) => r.id === reqId) ||
      requests.find((r) => r.id === reqId) ||
      waitlist.find((r) => r.id === reqId);
    if (req && req.richiedente_uid !== user?.uid) {
      throw new Error('Puoi annullare solo le tue richieste.');
    }
    if (req && req.stato !== 'in_attesa' && req.stato !== 'in_coda') {
      throw new Error('Questa richiesta è già stata decisa: non si può annullare.');
    }
    await deleteDoc(doc(db, 'richieste', reqId));
    toast.info(req?.stato === 'in_coda' ? 'Sei uscito dalla coda.' : 'Richiesta annullata.');
  };

  /** Il link della copertina finito per sbaglio in titolo o autore. */
  const refuseLinks = (titolo, autore) => {
    const campo = isLink(titolo) ? 'titolo' : isLink(autore) ? 'autore' : '';
    if (campo) throw new Error(`Nel campo ${campo} c’è un link. Il link dell’immagine va nel campo della copertina.`);
  };

  const inviaProposta = async ({ titolo, autore, data_pubblicazione, trama, genere, file, url_copertina }) => {
    const cleanTitolo = (titolo || '').trim();
    const cleanAutore = (autore || '').trim();
    if (!cleanTitolo || !cleanAutore) throw new Error('Titolo e autore sono obbligatori.');
    refuseLinks(cleanTitolo, cleanAutore);
    const duplicato = books.find(
      (b) =>
        normalizeText(b.titolo) === normalizeText(cleanTitolo) &&
        normalizeText(b.autore) === normalizeText(cleanAutore)
    );
    if (duplicato) {
      throw new Error(`"${duplicato.titolo}" di ${duplicato.autore} è già in catalogo: non serve proporlo di nuovo.`);
    }
    let copUrl = (url_copertina || '').trim();
    if (file) {
      copUrl = await compressImage(file, 260, 390, 0.58, false, 32_000);
    }
    await addDoc(collection(db, 'richieste'), {
      tipo: 'nuovo_libro',
      stato: 'in_attesa',
      richiedente: userData.nome || user.displayName || 'Utente',
      richiedente_uid: user.uid,
      data: serverTimestamp(),
      dati: {
        titolo: cleanTitolo,
        autore: cleanAutore,
        trama: (trama || '').trim(),
        genere: (genere || '').trim(),
        data_pubblicazione: (data_pubblicazione || '').trim(),
        copertina: copUrl,
      },
    });
    toast.success('Proposta inviata agli amministratori');
  };

  const inviaRecensione = async ({ libroId, voto, commento, file, gifUrl }) => {
    const votoNum = Number(voto);
    if (!Number.isInteger(votoNum) || votoNum < 1 || votoNum > 5) {
      throw new Error('Seleziona una valutazione da 1 a 5 stelle.');
    }
    if (reviews.some((r) => r.libroId === libroId && r.uid === user.uid)) {
      throw new Error('Hai già recensito questo libro: una recensione a testa, così la media resta onesta.');
    }
    // Controllo fresco anche per recensioni vecchie con ID casuale.
    const dupSnap = await getDocs(
      query(collection(db, 'recensioni'), where('libroId', '==', libroId), where('uid', '==', user.uid))
    );
    if (!dupSnap.empty) {
      throw new Error('Hai già recensito questo libro: una recensione a testa, così la media resta onesta.');
    }
    let fotoUrl = '';
    if (file) {
      fotoUrl = await compressImage(file, 420, 420, 0.55, false, 42_000);
    }
    const libro = books.find((b) => b.id === libroId);
    const existing = reviews.filter((r) => r.libroId === libroId && Number(r.voto) >= 1);
    const nextCount = existing.length + 1;
    const sum = existing.reduce((acc, r) => acc + Number(r.voto), 0) + votoNum;
    const nextAvg = sum / nextCount;

    // ID deterministico: doppio tap / multi-device non crea doppioni.
    const recRef = doc(db, 'recensioni', `recensione_${user.uid}_${libroId}`);
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(recRef);
      if (snap.exists()) {
        throw new Error('Hai già recensito questo libro: una recensione a testa, così la media resta onesta.');
      }
      tx.set(recRef, {
        libroId,
        libroTitolo: libro?.titolo || '',
        uid: user.uid,
        nomeUtente: userData.nome || user.displayName || 'Utente',
        avatar: userData.avatar || null,
        badgeUtente: userData.badge || '',
        voto: votoNum,
        commento: (commento || '').trim(),
        gifUrl: gifUrl || '',
        fotoUrl,
        data: serverTimestamp(),
        upvotes: [],
        downvotes: [],
      });
    });

    if (isAdmin && libro) {
      await updateDoc(doc(db, 'libri', libroId), {
        rating_media: nextAvg,
        numero_recensioni: nextCount,
      }).catch(() => {});
    }
    toast.success('Recensione pubblicata');
  };

  const eliminaRecensione = async (recId, libroId) => {
    await deleteDoc(doc(db, 'recensioni', recId));
    if (isAdmin && libroId) {
      const remaining = reviews.filter((r) => r.id !== recId && r.libroId === libroId && Number(r.voto) >= 1);
      const count = remaining.length;
      const avg = count === 0 ? 0 : remaining.reduce((acc, r) => acc + Number(r.voto), 0) / count;
      await updateDoc(doc(db, 'libri', libroId), {
        rating_media: avg,
        numero_recensioni: count,
      }).catch(() => {});
    }
    toast.success('Recensione eliminata');
  };

  const inviaCommento = async ({ recensioneId, parentId, testo, gifUrl, file }) => {
    const cleanTesto = (testo || '').trim();
    if (!cleanTesto && !gifUrl && !file) {
      throw new Error('Scrivi un testo, allega una foto o scegli una GIF.');
    }
    let fotoUrl = '';
    if (file) {
      fotoUrl = await compressImage(file, 420, 420, 0.55, false, 42_000);
    }
    await addDoc(collection(db, 'commenti'), {
      recensioneId,
      parentId: parentId || null,
      uid: user.uid,
      nomeUtente: userData.nome || user.displayName || 'Utente',
      avatar: userData.avatar || null,
      badgeUtente: userData.badge || '',
      testo: cleanTesto,
      gifUrl: gifUrl || '',
      fotoUrl,
      data: serverTimestamp(),
      upvotes: [],
      downvotes: [],
    });
    toast.success('Risposta pubblicata');
  };

  const eliminaCommento = async (commentoId) => {
    await deleteDoc(doc(db, 'commenti', commentoId));
    toast.success('Commento eliminato');
  };

  const vota = async (id, tipo, collectionName) => {
    const items = collectionName === 'recensioni' ? reviews : comments;
    const item = items.find((x) => x.id === id);
    if (!item || !user) return;

    const mine = tipo === 'up' ? 'upvotes' : 'downvotes';
    const other = tipo === 'up' ? 'downvotes' : 'upvotes';
    const already = (item[mine] || []).includes(user.uid);
    // Solo il proprio uid, aggiunto o tolto: due voti insieme non si cancellano.
    await updateDoc(doc(db, collectionName, id), {
      [mine]: already ? arrayRemove(user.uid) : arrayUnion(user.uid),
      [other]: arrayRemove(user.uid),
    });
  };

  // --- ADMIN ACTIONS ---
  const approvaProposta = async (reqId) => {
    // Transazione con rilettura fresca + ID libro deterministico
    // (proposta_<reqId>): doppio tap o due admin insieme non duplicano.
    const reqRef = doc(db, 'richieste', reqId);
    const bookRef = doc(db, 'libri', `proposta_${reqId}`);
    let approved = null;
    await runTransaction(db, async (tx) => {
      const [reqSnap, bookSnap] = await Promise.all([tx.get(reqRef), tx.get(bookRef)]);
      if (!reqSnap.exists()) throw new Error('Richiesta non trovata: forse è già stata gestita.');
      const req = reqSnap.data();
      if (req.tipo !== 'nuovo_libro') throw new Error('Questa non è una proposta di nuovo libro.');
      if (req.stato !== 'in_attesa') {
        throw new Error(`Richiesta già ${req.stato === 'approvato' ? 'approvata' : 'rifiutata'}: niente da fare.`);
      }
      if (bookSnap.exists()) throw new Error('Questo libro è già stato aggiunto al catalogo.');
      const testo = (campo) => String(req.dati?.[campo] || '').trim();
      tx.set(bookRef, {
        titolo: testo('titolo'),
        autore: testo('autore'),
        trama: testo('trama'),
        copertina: testo('copertina'),
        data_pubblicazione: testo('data_pubblicazione'),
        genere: testo('genere'),
        stato: 'disponibile',
        noleggiato_da: null,
        noleggiato_da_uid: null,
        scadenza: null,
        rating_media: 0,
        numero_recensioni: 0,
        caricato_da: req.richiedente,
        caricato_da_uid: req.richiedente_uid,
        data_aggiunta: serverTimestamp(),
      });
      tx.update(reqRef, { stato: 'approvato' });
      approved = req;
    });
    toast.success(`"${approved.dati?.titolo}" aggiunto al catalogo`);
  };

  const approvaPrestito = async (reqId, giorni = 30) => {
    // Transazione atomica libro+richiesta con rilettura fresca: se nel
    // frattempo il libro è stato prestato a un altro (o la richiesta già
    // decisa) l'approvazione fallisce con errore chiaro, senza sovrascrivere.
    const reqRef = doc(db, 'richieste', reqId);
    let approved = null;
    await runTransaction(db, async (tx) => {
      const reqSnap = await tx.get(reqRef);
      if (!reqSnap.exists()) throw new Error('Richiesta non trovata: forse è già stata gestita.');
      const req = reqSnap.data();
      if ((req.tipo !== 'prestito' && req.tipo !== 'proroga') || req.restituzione) {
        throw new Error('Questa richiesta non è un prestito né una proroga.');
      }
      if (req.stato !== 'in_attesa') {
        throw new Error(`Richiesta già ${req.stato === 'approvato' ? 'approvata' : 'rifiutata'}: niente da fare.`);
      }
      if (!req.libroId) throw new Error('Richiesta senza libro collegato.');
      const bookRef = doc(db, 'libri', req.libroId);
      const bookSnap = await tx.get(bookRef);
      if (!bookSnap.exists()) throw new Error('Il libro di questa richiesta non esiste più nel catalogo.');
      const book = bookSnap.data();
      const isProroga = req.tipo === 'proroga';
      if (isProroga) {
        if (book.noleggiato_da_uid !== req.richiedente_uid) {
          throw new Error(
            `Proroga impossibile: "${book.titolo}" non è più in prestito a ${req.richiedente}.`
          );
        }
      } else {
        const disponibile =
          (book.stato === 'disponibile' || book.stato == null) && !book.noleggiato_da_uid;
        if (!disponibile) {
          throw new Error(
            `Impossibile approvare: "${book.titolo}" è già in prestito${book.noleggiato_da ? ` a ${book.noleggiato_da}` : ''}. Rifiuta la richiesta o aspetta la restituzione.`
          );
        }
      }
      const g = Math.max(
        1,
        Math.min(365, parseInt(isProroga ? (req.giorni_richiesti ?? giorni) : giorni, 10) || 30)
      );
      const base = isProroga
        ? Math.max(Date.now(), toMillis(book.scadenza) || Number(req.scadenza_attuale) || 0)
        : Date.now();
      const scadenza = base + g * DAY_MS;
      tx.update(bookRef, {
        stato: 'noleggiato',
        noleggiato_da: req.richiedente,
        noleggiato_da_uid: req.richiedente_uid,
        scadenza,
      });
      tx.update(reqRef, { stato: 'approvato' });
      // Chi ottiene il prestito esce dalla coda per quel libro
      // (ID deterministico + eventuali vecchie iscrizioni casuali note).
      if (!isProroga) {
        const codaDeterministica = `coda_${req.richiedente_uid}_${req.libroId}`;
        tx.delete(doc(db, 'richieste', codaDeterministica));
        for (const w of waitlist) {
          if (
            w.libroId === req.libroId &&
            w.richiedente_uid === req.richiedente_uid &&
            w.id !== codaDeterministica
          ) {
            tx.delete(doc(db, 'richieste', w.id));
          }
        }
      }
      approved = { isProroga, g };
    });
    const { isProroga, g } = approved;
    toast.success(isProroga ? `Proroga approvata (+${g} giorni)` : `Prestito approvato (${g} giorni)`);
  };

  const rifiutaRichiesta = async (reqId) => {
    const reqRef = doc(db, 'richieste', reqId);
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(reqRef);
      if (!snap.exists()) throw new Error('Richiesta non trovata: forse è già stata gestita.');
      const req = snap.data();
      if (req.stato !== 'in_attesa') {
        throw new Error(`Richiesta già ${req.stato === 'approvato' ? 'approvata' : 'rifiutata'}: niente da fare.`);
      }
      tx.update(reqRef, { stato: 'rifiutato' });
    });
    toast.info('Richiesta rifiutata');
  };

  // L'admin ha il libro in mano: chiude il prestito e la segnalazione.
  const confermaRestituzione = async (reqId) => {
    const reqRef = doc(db, 'richieste', reqId);
    let esito = null;
    await runTransaction(db, async (tx) => {
      const reqSnap = await tx.get(reqRef);
      if (!reqSnap.exists()) throw new Error('Segnalazione non trovata: forse è già stata gestita.');
      const req = reqSnap.data();
      if (!isRestituzione(req)) throw new Error('Questa non è una restituzione.');
      if (req.stato !== 'in_attesa') throw new Error('Restituzione già gestita: niente da fare.');
      const bookRef = doc(db, 'libri', req.libroId);
      const bookSnap = await tx.get(bookRef);
      const ancoraSuo = bookSnap.exists() && bookSnap.data().noleggiato_da_uid === req.richiedente_uid;
      // Se nel frattempo il libro e' passato ad altri, non si tocca.
      if (ancoraSuo) {
        tx.update(bookRef, { stato: 'disponibile', noleggiato_da: null, noleggiato_da_uid: null, scadenza: null });
      }
      tx.update(reqRef, { stato: 'approvato' });
      esito = { ...req, ancoraSuo };
    });
    if (esito.ancoraSuo) {
      await updateDoc(doc(db, 'utenti', esito.richiedente_uid), {
        libri_letti: arrayUnion(esito.libroId),
      }).catch(() => {});
      toast.success('Libro restituito e tornato disponibile');
    } else {
      toast.info('Il prestito era già chiuso: segnalazione archiviata');
    }
  };

  const restituisciLibro = async (libroId) => {
    const b = books.find((x) => x.id === libroId);
    if (b?.noleggiato_da_uid) {
      await updateDoc(doc(db, 'utenti', b.noleggiato_da_uid), {
        libri_letti: arrayUnion(libroId),
      }).catch(() => {});
    }
    await updateDoc(doc(db, 'libri', libroId), {
      stato: 'disponibile',
      noleggiato_da: null,
      noleggiato_da_uid: null,
      scadenza: null,
    });
    const segnalata = restituzioneInAttesa(requests, b);
    if (segnalata) await updateDoc(doc(db, 'richieste', segnalata.id), { stato: 'approvato' }).catch(() => {});
    toast.success('Libro restituito e tornato disponibile');
  };

  const prolungaPrestito = async (libroId, giorni) => {
    const b = books.find((x) => x.id === libroId);
    const g = parseInt(giorni, 10);
    if (!b || Number.isNaN(g) || g === 0) return;
    const baseTime = b.scadenza || Date.now();
    const nuovaScadenza = baseTime + g * DAY_MS;
    await updateDoc(doc(db, 'libri', libroId), {
      scadenza: nuovaScadenza,
    });
    toast.success(g > 0 ? `Prestito esteso di ${g} giorni` : `Prestito ridotto di ${Math.abs(g)} giorni`);
  };

  const salvaModificaLibro = async (libroId, { titolo, autore, data_pubblicazione, trama, genere, file, url_copertina }) => {
    const libro = books.find((x) => x.id === libroId);
    if (!libro) throw new Error('Libro non trovato.');
    if (!isAdmin) {
      throw new Error('Le regole di sicurezza consentono solo agli amministratori di modificare direttamente il catalogo.');
    }

    refuseLinks(titolo, autore);

    let copUrl = libro.copertina || '';
    if (file) {
      copUrl = await compressImage(file, 260, 390, 0.58, false, 32_000);
    } else if (url_copertina !== undefined && url_copertina.trim() !== '') {
      copUrl = url_copertina.trim();
    }

    await updateDoc(doc(db, 'libri', libroId), {
      titolo: titolo.trim(),
      autore: autore.trim(),
      trama: (trama || '').trim(),
      genere: genere !== undefined ? (genere || '').trim() : libro.genere || '',
      data_pubblicazione: (data_pubblicazione || '').trim(),
      copertina: copUrl,
    });
    toast.success('Scheda libro aggiornata');
  };

  const eliminaLibro = async (libroId) => {
    await deleteDoc(doc(db, 'libri', libroId));
    const recToDel = reviews.filter((r) => r.libroId === libroId);
    for (const rec of recToDel) {
      await deleteDoc(doc(db, 'recensioni', rec.id)).catch(() => {});
      for (const c of comments.filter((x) => x.recensioneId === rec.id)) {
        await deleteDoc(doc(db, 'commenti', c.id)).catch(() => {});
      }
    }
    // Tutte le richieste collegate: prestiti, proroghe e coda
    // (query fresca, non solo quelle in attesa già caricate in locale).
    const reqIds = new Set(
      [...requests, ...waitlist].filter((r) => r.libroId === libroId).map((r) => r.id)
    );
    try {
      const snap = await getDocs(query(collection(db, 'richieste'), where('libroId', '==', libroId)));
      snap.forEach((d) => reqIds.add(d.id));
    } catch {
      // se la query fallisce restano almeno quelle note in locale
    }
    for (const reqId of reqIds) {
      await deleteDoc(doc(db, 'richieste', reqId)).catch(() => {});
    }
    toast.success('Libro, discussioni e richieste collegate eliminati');
  };

  const modificaUtente = async (uid, nuovoNome) => {
    const clean = cleanDisplayName(nuovoNome);
    if (!clean) return;
    const snap = await getDocs(query(collection(db, 'utenti'), where('nome', '==', clean)));
    let clash = false;
    snap.forEach((d) => {
      if (d.id !== uid) clash = true;
    });
    if (clash) throw new Error('Nome già utilizzato da un altro utente.');

    await updateDoc(doc(db, 'utenti', uid), { nome: clean });
    const tasks = [
      ...books.filter((b) => b.noleggiato_da_uid === uid).map((b) => updateDoc(doc(db, 'libri', b.id), { noleggiato_da: clean })),
      ...books.filter((b) => b.caricato_da_uid === uid).map((b) => updateDoc(doc(db, 'libri', b.id), { caricato_da: clean })),
      ...reviews.filter((r) => r.uid === uid).map((r) => updateDoc(doc(db, 'recensioni', r.id), { nomeUtente: clean })),
      ...comments.filter((c) => c.uid === uid).map((c) => updateDoc(doc(db, 'commenti', c.id), { nomeUtente: clean })),
    ];
    await Promise.allSettled(tasks);
    toast.success('Nome utente aggiornato');
  };

  const eliminaUtente = async (uid) => {
    if (uid === user?.uid) throw new Error('Non puoi eliminare il tuo stesso account.');
    if (!isGod && roleRank(users.find((x) => x.id === uid)?.ruolo) > 0) {
      throw new Error('Un admin lo può eliminare solo il proprietario.');
    }
    for (const b of books.filter((x) => x.noleggiato_da_uid === uid)) {
      await updateDoc(doc(db, 'libri', b.id), {
        stato: 'disponibile',
        noleggiato_da: null,
        noleggiato_da_uid: null,
        scadenza: null,
      });
    }
    for (const r of reviews.filter((x) => x.uid === uid)) {
      await updateDoc(doc(db, 'recensioni', r.id), { nomeUtente: 'Utente eliminato' });
    }
    for (const q of [...requests, ...waitlist].filter((x) => x.richiedente_uid === uid)) {
      await deleteDoc(doc(db, 'richieste', q.id)).catch(() => {});
    }
    const ids = [uid, ...[...aliasesRef.current].filter(([, profileUid]) => profileUid === uid).map(([id]) => id)];
    for (const id of ids.reverse()) {
      const batch = writeBatch(db);
      if (hiddenByUid?.has(id)) batch.delete(privateRef(id));
      batch.delete(doc(db, 'utenti', id));
      await batch.commit();
    }
    toast.success('Account eliminato definitivamente');
  };

  const cambiaRuoloUtente = async (uid, nuovoRuolo) => {
    if (!isGod) return;
    const u = users.find((x) => x.id === uid);
    if (!u || u.ruolo === 'god') return;
    const nextVolte = nuovoRuolo === 'admin' ? (u.volte_admin || 0) + 1 : u.volte_admin || 0;
    await updateDoc(doc(db, 'utenti', uid), { ruolo: nuovoRuolo, volte_admin: nextVolte });
    toast.success(`${u.nome} è ora ${nuovoRuolo}`);
  };

  const assegnaBadge = async (uid, badge) => {
    const val = (badge || '').trim();
    await updateDoc(doc(db, 'utenti', uid), { badge: val || null });
    const tasks = [
      ...reviews.filter((r) => r.uid === uid).map((r) => updateDoc(doc(db, 'recensioni', r.id), { badgeUtente: val })),
      ...comments.filter((c) => c.uid === uid).map((c) => updateDoc(doc(db, 'commenti', c.id), { badgeUtente: val })),
    ];
    await Promise.allSettled(tasks);
    toast.success(val ? `Badge "${val}" assegnato` : 'Badge rimosso');
  };

  /**
   * Salva sul libro una trama recuperata da fonte esterna, se le regole
   * lo consentono (admin sempre; altri solo se la trama era vuota, vedi
   * firestore.rules). Permission-denied = nessun errore bloccante: la
   * trama resta comunque visibile in scheda.
   */
  const salvaTramaLibro = async (libroId, trama, fonte) => {
    const clean = String(trama || '').trim();
    if (!isAdmin || !libroId || !clean) return false;
    const book = books.find((b) => b.id === libroId);
    if (book?.trama) return false;
    try {
      await updateDoc(doc(db, 'libri', libroId), {
        trama: clean,
        trama_fonte: fonte || 'fonte esterna',
      });
      return true;
    } catch {
      return false;
    }
  };

  /**
   * Unione profili duplicati stessa email (solo admin, conferma in UI).
   * Rilegge freschi profili e documenti collegati, costruisce il piano
   * puro (buildDuplicateMergePlan) e lo applica in batch da max 450
   * operazioni. Il profilo duplicato non viene cancellato ma diventa
   * un rimando al principale (alias_di): chi entra con quell'accesso
   * arriva allo stesso profilo invece di restare fuori.
   */
  const unisciProfiliDuplicati = async ({ email, primaryUid }) => {
    if (!isAdmin) throw new Error('Solo un amministratore può unire i profili duplicati.');
    const cleanEmail = normalizeEmail(email);
    if (!cleanEmail || !primaryUid) throw new Error('Gruppo duplicati non valido.');

    if (!hiddenByUid) {
      throw new Error('Prima vanno pubblicate le regole nuove del database, poi i profili si uniscono.');
    }
    await hideOldEmails(rawUsers, hiddenByUid, { isGod });

    // Profili del gruppo, riletti freschi. L'email sta a parte.
    const sameEmail = [];
    for (const u of users.filter((x) => normalizeEmail(x.email) === cleanEmail)) {
      const snap = await getDoc(doc(db, 'utenti', u.id));
      if (snap.exists()) sameEmail.push({ id: u.id, ...snap.data(), email: cleanEmail });
    }
    const groupUsers = sameEmail.filter((u) => !u.alias_di);
    if (groupUsers.length < 2) {
      throw new Error('Non ci sono più profili duplicati per questa email: ricarica la pagina.');
    }
    if (!groupUsers.some((u) => u.id === primaryUid)) {
      throw new Error('Il profilo principale scelto non fa parte del gruppo.');
    }
    // I ruoli li cambia solo il proprietario: meglio dirlo prima di
    // cominciare che fermarsi a meta'.
    if (!isGod && groupUsers.some((u) => u.id !== primaryUid && roleRank(u.ruolo) > 0)) {
      throw new Error('Uno dei doppioni è un admin: scegli lui come principale, oppure fai unire al proprietario.');
    }
    const uids = groupUsers.map((u) => u.id);
    const duplicateUids = uids.filter((id) => id !== primaryUid);

    const fetchByField = async (collectionName, field, values) => {
      const byId = new Map();
      for (let i = 0; i < values.length; i += 10) {
        const chunk = values.slice(i, i + 10);
        const snap = await getDocs(
          query(collection(db, collectionName), where(field, 'in', chunk))
        );
        snap.forEach((d) => byId.set(d.id, { id: d.id, ...d.data() }));
      }
      return byId;
    };
    const mergeMaps = (...maps) => {
      const out = new Map();
      for (const m of maps) for (const [k, v] of m) out.set(k, v);
      return [...out.values()];
    };

    const [libriPrestito, libriCaricati, richiesteMap, recensioniMap, commentiMap] =
      await Promise.all([
        fetchByField('libri', 'noleggiato_da_uid', uids),
        fetchByField('libri', 'caricato_da_uid', uids),
        fetchByField('richieste', 'richiedente_uid', uids),
        fetchByField('recensioni', 'uid', uids),
        fetchByField('commenti', 'uid', uids),
      ]);

    // Voti dei duplicati su recensioni/commenti di altri + commenti
    // sotto le recensioni coinvolte (da spostare se la recensione
    // viene ricreata/eliminata per collisione).
    const extraMaps = [];
    for (const dupUid of duplicateUids) {
      for (const coll of ['recensioni', 'commenti']) {
        for (const field of ['upvotes', 'downvotes']) {
          const snap = await getDocs(
            query(collection(db, coll), where(field, 'array-contains', dupUid))
          ).catch(() => null);
          const map = new Map();
          snap?.forEach((d) => map.set(d.id, { id: d.id, ...d.data() }));
          extraMaps.push({ coll, map });
        }
      }
    }
    const recensioni = mergeMaps(
      recensioniMap,
      ...extraMaps.filter((x) => x.coll === 'recensioni').map((x) => x.map)
    );
    let commenti = mergeMaps(
      commentiMap,
      ...extraMaps.filter((x) => x.coll === 'commenti').map((x) => x.map)
    );
    const reviewIds = recensioni.map((r) => r.id);
    if (reviewIds.length > 0) {
      const byReview = await fetchByField('commenti', 'recensioneId', reviewIds);
      commenti = mergeMaps(new Map(commenti.map((c) => [c.id, c])), byReview);
    }

    const plan = buildDuplicateMergePlan({
      users: groupUsers,
      books: mergeMaps(libriPrestito, libriCaricati),
      requests: [...richiesteMap.values()],
      reviews: recensioni,
      comments: commenti,
      primaryUid,
      aliases: rawUsers.filter((u) => duplicateUids.includes(u.alias_di)),
    });

    for (let i = 0; i < plan.operations.length; i += 450) {
      const batch = writeBatch(db);
      for (const op of plan.operations.slice(i, i + 450)) {
        const ref = doc(db, op.collection, op.id);
        if (op.type === 'delete') batch.delete(ref);
        else if (op.type === 'set') batch.set(ref, op.data);
        else batch.update(ref, op.data);
      }
      await batch.commit();
    }

    toast.success(
      `Profili uniti in ${plan.primary.nome || cleanEmail}: duplicati rimossi, dati spostati sul profilo principale.`
    );
    return { ...plan.summary, email: cleanEmail, primaryUid, duplicateUids };
  };

  /**
   * Compagno con email sbagliata e password persa: il proprietario scrive
   * quella giusta, lui si iscrive di nuovo con quella e ritrova qui il
   * suo profilo (findProfile lo cerca per email confermata).
   */
  const correggiEmailProfilo = async (uid, nuova) => {
    if (!isGod) throw new Error('Solo il proprietario può correggere un’email.');
    if (!hiddenByUid) throw new Error('Prima vanno pubblicate le regole nuove del database.');
    const email = normalizeEmail(await verifyEmailRealDomain(nuova));
    const other = users.find((u) => u.id !== uid && normalizeEmail(u.email) === email);
    if (other) throw new Error(`Questa email è già di ${other.nome}.`);
    await hideOldEmails(rawUsers.filter((u) => u.id === uid), hiddenByUid, { isGod });
    await setDoc(privateRef(uid), { email }, { merge: true });
    toast.success('Email corretta. Ora può iscriversi con quella e ritrova il suo profilo.');
  };

  const banDispositivo = async (uid) => {
    const u = users.find((x) => x.id === uid);
    if (!u) throw new Error('Utente non trovato.');
    // Il blocco vero e' sul profilo (lo fanno rispettare le regole);
    // quello del dispositivo ferma anche un secondo account.
    const isBanned = u.bloccato === true || bannedDevices.includes(u.deviceId);
    await updateDoc(doc(db, 'utenti', uid), { bloccato: !isBanned });
    if (!u.deviceId) {
      toast.success(`${u.nome} ${isBanned ? 'sbloccato' : 'bannato'}`);
      return;
    }
    if (isBanned) {
      await setDoc(doc(db, 'sistema', 'blacklist'), {
        devices: bannedDevices.filter((id) => id !== u.deviceId),
      });
      toast.success(`${u.nome} sbloccato`);
    } else {
      await setDoc(doc(db, 'sistema', 'blacklist'), { devices: arrayUnion(u.deviceId) }, { merge: true });
      toast.success(`${u.nome} bannato`);
    }
  };

  const pulisciAllarmi = async () => {
    if (!isGod) return;
    await setDoc(doc(db, 'sistema', 'sicurezza'), { log: [] }, { merge: true });
    toast.success('Registro di sicurezza ripulito');
  };

  // --- GOD ACTIONS ---
  const toggleServer = async () => {
    if (!isGod) return;
    const nextState = !serverState.attivo;
    await setDoc(doc(db, 'sistema', 'stato_server'), { attivo: nextState }, { merge: true });
    toast.success(nextState ? 'Server riattivato per tutti' : 'Server spento per gli utenti');
  };

  const chiudiAltreVersioni = async () => {
    if (!isGod) return;
    await setDoc(doc(db, 'sistema', 'stato_server'), { last_force_reload: Date.now() }, { merge: true });
    toast.success('Sessioni precedenti isolate');
  };

  const invocaPotere = async (evento, targets) => {
    if (!isGod) return;
    if (!targets || targets.length === 0) throw new Error('Seleziona almeno un bersaglio.');
    await setDoc(doc(db, 'sistema', 'caos'), {
      evento,
      timestamp: serverTimestamp(),
      emessoDa: userData.nome || user?.displayName || 'Olimpo',
      targets: targets.includes('all') ? ['all'] : targets,
    });
    toast.success(`Effetto "${evento}" inviato`);
  };

  const voceDiDio = async (messaggio, targets) => {
    if (!isGod || !messaggio?.trim()) return;
    await setDoc(doc(db, 'sistema', 'caos'), {
      evento: 'messaggio',
      messaggio: messaggio.trim(),
      timestamp: serverTimestamp(),
      emessoDa: userData.nome || user?.displayName || 'Olimpo',
      targets: targets.includes('all') ? ['all'] : targets,
    });
    toast.success('Messaggio globale inviato');
  };

  const miracoloApprovazione = async () => {
    if (!isGod) return;
    // Passa dalle approvazioni normali (guardie + transazioni): le
    // richieste non più approvabili vengono saltate, non forzate.
    let ok = 0;
    let saltate = 0;
    for (const r of [...requests]) {
      try {
        if (r.tipo === 'nuovo_libro') await approvaProposta(r.id);
        else if (isRestituzione(r)) await confermaRestituzione(r.id);
        else await approvaPrestito(r.id, r.tipo === 'proroga' ? r.giorni_richiesti : 30);
        ok += 1;
      } catch {
        saltate += 1;
      }
    }
    toast.success(
      saltate > 0
        ? `Approvate ${ok} richieste, ${saltate} saltate perché non più valide`
        : `Tutte le richieste approvate (${ok})`
    );
  };

  const amnistiaGenerale = async () => {
    if (!isGod) return;
    for (const b of books.filter((x) => x.stato === 'noleggiato')) {
      if (b.noleggiato_da_uid) {
        await updateDoc(doc(db, 'utenti', b.noleggiato_da_uid), {
          libri_letti: arrayUnion(b.id),
        }).catch(() => {});
      }
      await updateDoc(doc(db, 'libri', b.id), {
        stato: 'disponibile',
        noleggiato_da: null,
        noleggiato_da_uid: null,
        scadenza: null,
      });
    }
    toast.success('Tutti i libri sono tornati disponibili');
  };

  const apocalisse = async () => {
    if (!isGod) return;
    for (const r of requests) {
      await updateDoc(doc(db, 'richieste', r.id), { stato: 'rifiutato' });
    }
    for (const r of reviews) {
      await deleteDoc(doc(db, 'recensioni', r.id));
    }
    for (const c of comments) {
      await deleteDoc(doc(db, 'commenti', c.id));
    }
    for (const b of books) {
      await updateDoc(doc(db, 'libri', b.id), { rating_media: 0, numero_recensioni: 0 });
    }
    toast.success('Reset completo di richieste e recensioni eseguito');
  };

  const serverBlockReason = useMemo(() => {
    if (isGod) return null;
    if (serverState.attivo === false) return 'offline';
    if (serverState.last_force_reload && PAGE_LOAD_TIME < serverState.last_force_reload) {
      return 'outdated';
    }
    return null;
  }, [isGod, serverState]);

  const isDeviceBanned = !isGod && (userData.bloccato === true || bannedDevices.includes(deviceId));

  // Le azioni restano sempre gli stessi oggetti: chi le usa non si
  // ridisegna solo perche' e' cambiato un dato che non mostra.
  const actions = useStableActions({
    toggleWishlist,
    setChaosEvent,
    touchActive,
    login,
    register,
    loginWithGoogle,
    completePendingGoogleLink,
    cancelPendingGoogleLink,
    setPasswordForCurrentAccount,
    snoozePasswordSetup,
    linkGoogleAccount,
    resetPassword,
    changeAccountEmail,
    openPasswordSetup,
    correggiEmailProfilo,
    checkEmailVerified,
    enterVerified,
    resendPendingVerification,
    changePendingEmail,
    logout,
    saveProfile,
    richiediPrestito,
    richiediProroga,
    richiediRestituzione,
    confermaRestituzione,
    annullaRichiesta,
    toggleWaitlist,
    inviaProposta,
    inviaRecensione,
    eliminaRecensione,
    inviaCommento,
    eliminaCommento,
    vota,
    approvaProposta,
    approvaPrestito,
    rifiutaRichiesta,
    restituisciLibro,
    prolungaPrestito,
    salvaModificaLibro,
    eliminaLibro,
    modificaUtente,
    eliminaUtente,
    unisciProfiliDuplicati,
    salvaTramaLibro,
    cambiaRuoloUtente,
    assegnaBadge,
    banDispositivo,
    pulisciAllarmi,
    toggleServer,
    chiudiAltreVersioni,
    invocaPotere,
    voceDiDio,
    miracoloApprovazione,
    amnistiaGenerale,
    apocalisse,
  });

  const value = useMemo(
    () => ({
      authReady,
      user,
      userData,
      isLoaded: isLoaded && booksLoaded,
      dataError,
      myRequests,
      isAdmin,
      isGod,
      books,
      requests,
      waitlist,
      users,
      usersMap,
      serverBlockReason,
      reviews,
      comments,
      allarmi,
      serverState,
      bannedDevices,
      isDeviceBanned,
      wishlist,
      isOffline,
      now,
      chaosEvent,
      authMethods,
      hasGoogleProvider,
      hasPasswordProvider,
      pendingGoogleLink,
      passwordSetup,
      pendingVerification,
      authPrefill,
      ...actions,
    }),
    [
      authReady,
      user,
      userData,
      isLoaded,
      dataError,
      myRequests,
      isAdmin,
      isGod,
      books,
      requests,
      waitlist,
      users,
      usersMap,
      serverBlockReason,
      reviews,
      comments,
      allarmi,
      serverState,
      bannedDevices,
      isDeviceBanned,
      wishlist,
      isOffline,
      now,
      chaosEvent,
      authMethods,
      hasGoogleProvider,
      hasPasswordProvider,
      pendingGoogleLink,
      passwordSetup,
      pendingVerification,
      authPrefill,
      booksLoaded,
      actions,
    ]
  );

  return (
    <LibraryContext.Provider value={value}>
      {children}
      {user && passwordSetup && (
        <PasswordSetup
          {...passwordSetup}
          onSubmit={setPasswordForCurrentAccount}
          onGoogle={confirmWithGoogle}
          onLater={snoozePasswordSetup}
          onLogout={() => logout().catch(() => {})}
        />
      )}
    </LibraryContext.Provider>
  );
}

export function useLibrary() {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error('useLibrary deve essere usato dentro LibraryProvider');
  return ctx;
}
