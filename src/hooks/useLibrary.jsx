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
  getAdditionalUserInfo,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  signOut,
  updateProfile,
  sendPasswordResetEmail,
  sendEmailVerification,
  collection,
  doc,
  getDoc,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  serverTimestamp,
  arrayUnion,
  getDocs,
  runTransaction,
  writeBatch,
} from '../lib/firebase';
import {
  DAY_MS,
  normalizeText,
  normalizeEmail,
  buildDuplicateMergePlan,
  sortedWaitlistForBook,
  toMillis,
  compressImage,
  validateRegistrationInput,
  verifyEmailRealDomain,
  isProroga,
  isRestituzione,
  restituzioneInAttesa,
} from '../lib/utils';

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

/** Metodi di accesso collegati all'account Firebase (stesso uid). */
function providerIdsOf(fbUser) {
  return (fbUser?.providerData || []).map((p) => p.providerId).filter(Boolean);
}

const PASSWORD_REQUIRED_KEY = (uid) => `libreria_password_required_${uid}`;
const PASSWORD_SNOOZE_KEY = (uid) => `libreria_password_snooze_${uid}`;

/**
 * Overlay "imposta una password" dopo l'accesso con Google.
 * Vive nel Provider (non in AuthScreen, che si smonta appena l'utente
 * e' loggato): cosi' compare sopra l'app senza toccare App.jsx.
 * Nuovi account Google: richiesta (solo "Esci" come via d'uscita).
 * Account esistenti senza password: proposta con "Più tardi".
 * La password non viene mai salvata ne' registrata: va solo a
 * linkWithCredential e il campo viene svuotato.
 */
function PasswordSetupOverlay({ email, required, onSubmit, onLater, onLogout }) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (password.length < 6) {
      setError('La password deve avere almeno 6 caratteri.');
      return;
    }
    if (password !== confirm) {
      setError('Le due password non coincidono: ricontrollale.');
      return;
    }
    setBusy(true);
    try {
      await onSubmit(password);
      setPassword('');
      setConfirm('');
    } catch (err) {
      setError(err.message || 'Impossibile impostare la password ora.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[130] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/55 backdrop-blur-[3px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="password-setup-title"
        className="bg-[var(--bg-card-solid)] text-[var(--ink-primary)] rounded-t-[22px] sm:rounded-3xl w-full max-w-md p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] sm:pb-6 shadow-[var(--shadow-modal)]"
      >
        <h2 id="password-setup-title" className="font-display text-lg font-bold">
          Imposta una password
        </h2>
        <p className="text-sm text-[var(--ink-secondary)] mt-1.5 leading-relaxed">
          Sei entrato con Google come <strong className="text-[var(--ink-primary)]">{email}</strong>.
          {required
            ? ' Per completare l’iscrizione scegli anche una password: così potrai accedere allo stesso account sia con Google sia con email e password, senza creare doppioni.'
            : ' Aggiungi una password per poter accedere allo stesso account anche con email e password, non solo con Google.'}
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5 text-caption font-bold">
          <span className="px-2.5 py-1 rounded-full bg-[var(--ok-soft)] text-[var(--ok-text)]">
            Google collegato
          </span>
          <span className="px-2.5 py-1 rounded-full bg-[var(--warn-soft)] text-[var(--warn-text)]">
            Password da impostare
          </span>
        </div>
        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div>
            <label htmlFor="setup-password" className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
              Nuova password
            </label>
            <div className="relative">
              <input
                id="setup-password"
                type={show ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Minimo 6 caratteri"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full rounded-xl field-input pl-4 pr-16 min-h-[52px] py-3 text-sm font-medium"
              />
              <button
                type="button"
                onClick={() => setShow((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 px-2 py-1 text-xs font-semibold text-[var(--brand-soft-text)]"
              >
                {show ? 'Nascondi' : 'Mostra'}
              </button>
            </div>
          </div>
          <div>
            <label htmlFor="setup-password-confirm" className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
              Ripeti la password
            </label>
            <input
              id="setup-password-confirm"
              type={show ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Ripetila uguale"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
              className="w-full rounded-xl field-input px-4 min-h-[52px] py-3 text-sm font-medium"
            />
          </div>
          {error && (
            <p role="alert" className="rounded-xl bg-[var(--danger-soft)] text-[var(--danger-text)] px-3 py-2 text-xs font-semibold leading-relaxed">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={busy}
            className="w-full min-h-[52px] py-3 rounded-2xl btn-brand font-semibold text-sm disabled:opacity-60"
          >
            {busy ? 'Collegamento in corso…' : 'Imposta password e continua'}
          </button>
          {!required && (
            <button
              type="button"
              disabled={busy}
              onClick={onLater}
              className="w-full py-2 text-sm font-semibold text-[var(--ink-secondary)]"
            >
              Più tardi
            </button>
          )}
          {required && (
            <button
              type="button"
              disabled={busy}
              onClick={onLogout}
              className="w-full py-2 text-xs font-semibold text-[var(--ink-muted)]"
            >
              Esci senza completare
            </button>
          )}
        </form>
      </div>
    </div>
  );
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
  const [users, setUsers] = useState([]);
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
   * poi silenzio per 7 giorni su questo dispositivo).
   */
  const maybePromptPasswordSetup = useCallback((fbUser, { isNewUser = false } = {}) => {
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
      if (!required) {
        const snoozeUntil = Number(localStorage.getItem(PASSWORD_SNOOZE_KEY(fbUser.uid)) || 0);
        if (snoozeUntil > Date.now()) return;
      }
    } catch {
      // storage non disponibile: si propone comunque
    }
    setPasswordSetup({ email: normalizeEmail(fbUser.email), required });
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

    const unsubAuth = onAuthStateChanged(auth, (fbUser) => {
      clearSubs();
      setUser(fbUser);
      setAuthMethods(providerIdsOf(fbUser));
      if (!fbUser) setPasswordSetup(null);
      setIsLoaded(false);
      setBooksLoaded(false);
      setDataError(null);
      setMyRequests([]);
      isLoadedRef.current = false;

      if (!fbUser) {
        setUserData({ libri_letti: [], badge: null, volte_admin: 0, ruolo: 'utente' });
        setBooks([]);
        setRequests([]);
        setWaitlist([]);
        setUsers([]);
        setReviews([]);
        setComments([]);
        setAllarmi([]);
        setServerState({ attivo: true, last_force_reload: null });
        setBannedDevices([]);
        setAuthReady(true);
        return;
      }

      setAuthReady(true);

      const userRef = doc(db, 'utenti', fbUser.uid);
      updateDoc(userRef, { lastActive: serverTimestamp() }).catch(() => {});

      const handleVisibility = () => {
        if (document.visibilityState === 'visible') {
          updateDoc(userRef, { lastActive: serverTimestamp() }).catch(() => {});
        }
      };
      const handlePageHide = () => {
        updateDoc(userRef, { lastActive: null }).catch(() => {});
      };
      document.addEventListener('visibilitychange', handleVisibility);
      window.addEventListener('pagehide', handlePageHide);
      cleanupLifecycle = () => {
        document.removeEventListener('visibilitychange', handleVisibility);
        window.removeEventListener('pagehide', handlePageHide);
      };

      unsubs.push(
        onSnapshot(userRef, (snap) => {
          if (snap.exists()) {
            const data = snap.data();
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
            if (!authFlowInProgressRef.current) maybePromptPasswordSetup(fbUser);
          } else if (isLoadedRef.current) {
            signOut(auth).catch(() => {});
            toast.error("Il tuo account è stato rimosso dall'amministratore.");
          }
        })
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

      unsubs.push(
        onSnapshot(
          collection(db, 'libri'),
          (snap) => {
            setBooks(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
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
            const list = snap.docs
              .map((d) => ({ id: d.id, ...d.data() }))
              .sort((a, b) => toMillis(b.data) - toMillis(a.data));
            setReviews(list);
          },
          () => {}
        )
      );

      unsubs.push(
        onSnapshot(
          collection(db, 'commenti'),
          (snap) => {
            const list = snap.docs
              .map((d) => ({ id: d.id, ...d.data() }))
              .sort((a, b) => toMillis(a.data) - toMillis(b.data));
            setComments(list);
          },
          () => {}
        )
      );

      unsubs.push(
        onSnapshot(
          collection(db, 'utenti'),
          (snap) => {
            setUsers(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
          },
          () => {}
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'richieste'), where('stato', '==', 'in_attesa')),
          (snap) => {
            setRequests(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
          },
          () => {}
        )
      );

      // Coda per i libri in prestito: documenti separati dalle richieste
      // di prestito (tipo 'coda', stato 'in_coda'), cosi' l'admin non li vede
      // tra le richieste da approvare e i dati esistenti non cambiano.
      unsubs.push(
        onSnapshot(
          query(collection(db, 'richieste'), where('stato', '==', 'in_coda')),
          (snap) => {
            setWaitlist(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
          },
          () => {}
        )
      );

      // Tutte le richieste dell'utente (in attesa, in coda, approvate,
      // rifiutate) per la sezione "Esiti recenti": equality singola su
      // richiedente_uid, nessun indice composto richiesto.
      unsubs.push(
        onSnapshot(
          query(collection(db, 'richieste'), where('richiedente_uid', '==', fbUser.uid)),
          (snap) => {
            setMyRequests(
              snap.docs
                .map((d) => ({ id: d.id, ...d.data() }))
                .sort((a, b) => toMillis(b.data) - toMillis(a.data))
            );
          },
          () => {}
        )
      );

      unsubs.push(
        onSnapshot(
          doc(db, 'sistema', 'sicurezza'),
          (snap) => {
            if (snap.exists()) {
              setAllarmi(snap.data().log || []);
            }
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
              if (targets.includes('all') || targets.includes(fbUser.uid)) {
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
    });

    return () => {
      clearSubs();
      unsubAuth();
    };
  }, []);

  const usersMap = useMemo(() => {
    const map = new Map();
    for (const u of users) {
      map.set(u.id, u);
    }
    return map;
  }, [users]);

  // lastActive serve a sapere "visto di recente": una scrittura ogni
  // cambio tab era spreco Firestore. Massimo 1 scrittura ogni 5 minuti
  // per utente (il ref si azzera al cambio account).
  const lastTouchRef = useRef({ uid: null, at: 0 });
  const touchActive = useCallback(() => {
    if (!user) return;
    const nowMs = Date.now();
    if (lastTouchRef.current.uid === user.uid && nowMs - lastTouchRef.current.at < 5 * 60_000) {
      return;
    }
    lastTouchRef.current = { uid: user.uid, at: nowMs };
    updateDoc(doc(db, 'utenti', user.uid), { lastActive: serverTimestamp() }).catch(() => {});
  }, [user]);

  // --- AUTH ACTIONS ---
  // Account UNICO per email: Google e email+password devono stare sullo
  // stesso uid Firebase (provider collegati), cosi' esiste un solo
  // profilo utenti/{uid}. Prerequisito lato console (azione admin):
  // Firebase Console > Authentication > Settings > User account linking
  // = "Link accounts that use the same email" (un account per email).
  // Senza, Firebase puo' creare due uid diversi per la stessa email
  // (uno Google, uno password) e nascono i profili duplicati.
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

  /**
   * Profilo utenti/{uid} idempotente: se esiste, aggiorna solo campi
   * "di sessione" (deviceId, lastActive, avatar mancante, metodi) senza
   * MAI azzerare ruolo/libri_letti/badge esistenti; se non esiste lo
   * crea in transazione (login ripetuti o concorrenti non duplicano).
   * Se un ALTRO uid ha gia' un profilo con la stessa email normalizzata
   * lancia { code: 'libreria/email-duplicata' }: meglio fermarsi e
   * usare il metodo di accesso esistente (o unire da Admin) che creare
   * il secondo profilo.
   */
  const ensureUserProfile = async (fbUser, { nome = '', avatar = null } = {}) => {
    const email = normalizeEmail(fbUser.email);
    const docRef = doc(db, 'utenti', fbUser.uid);
    const existingSnap = await getDoc(docRef);
    const metodi = providerIdsOf(fbUser);

    if (existingSnap.exists()) {
      const existing = existingSnap.data();
      const updates = { deviceId, lastActive: serverTimestamp(), metodi_accesso: metodi };
      if (!existing.avatar && (avatar || fbUser.photoURL)) {
        updates.avatar = avatar || fbUser.photoURL;
      }
      await updateDoc(docRef, updates).catch(() => {});
      if (email && existing.email !== email) {
        // Normalizza l'email salvata (scrittura separata: se le regole
        // la negano, il resto dell'accesso non si blocca).
        await updateDoc(docRef, { email }).catch(() => {});
      }
      return { created: false, profile: existing };
    }

    if (email) {
      const dupSnap = await getDocs(
        query(collection(db, 'utenti'), where('email', '==', email))
      ).catch(() => null);
      let otherUid = null;
      dupSnap?.forEach((d) => {
        if (d.id !== fbUser.uid) otherUid = d.id;
      });
      if (otherUid) {
        const err = new Error(
          'Esiste già un profilo con questa email, creato con un altro metodo di accesso. ' +
            'Accedi con quel metodo (Google oppure email e password): è lo stesso account, ' +
            'non serve crearne un secondo. Se non riesci, chiedi a un admin di unire i profili.'
        );
        err.code = 'libreria/email-duplicata';
        throw err;
      }
    }

    const cleanNome =
      (nome || fbUser.displayName || '').trim() ||
      (email.split('@')[0] || 'Lettore').replace(/[._-]+/g, ' ').trim() ||
      'Lettore';
    let created = false;
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(docRef);
      if (snap.exists()) return; // creato nel frattempo: idempotente
      created = true;
      tx.set(docRef, {
        nome: cleanNome,
        email,
        ruolo: 'utente',
        volte_admin: 0,
        libri_letti: [],
        badge: null,
        avatar: avatar || fbUser.photoURL || null,
        metodi_accesso: metodi,
        lastActive: serverTimestamp(),
        deviceId,
      });
    });
    return { created, profile: null };
  };

  const syncAuthMethods = async (fbUser) => {
    try {
      await fbUser.reload();
    } catch {
      // providerData locale resta comunque aggiornato dal link
    }
    const metodi = providerIdsOf(auth.currentUser || fbUser);
    setAuthMethods(metodi);
    if (auth.currentUser) {
      await updateDoc(doc(db, 'utenti', auth.currentUser.uid), {
        metodi_accesso: metodi,
      }).catch(() => {});
    }
    return metodi;
  };

  const login = async (email, password, rememberMe = true) => {
    const cleanEmail = normalizeEmail(email);
    try {
      await applyAuthPersistence(rememberMe);
      const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
      const docRef = doc(db, 'utenti', cred.user.uid);
      const docSnap = await getDoc(docRef);
      if (!docSnap.exists()) {
        await cred.user.delete();
        throw new Error("Il tuo account era stato rimosso. L'email è ora sbloccata: puoi registrarti di nuovo.");
      }
      await ensureUserProfile(cred.user);
    } catch (error) {
      if (['auth/invalid-credential', 'auth/user-not-found', 'auth/wrong-password'].includes(error.code)) {
        throw new Error(
          'Email o password non corretti. Se ti sei iscritto con Google, usa "Continua con Google": da lì potrai impostare anche una password per questo stesso account.'
        );
      }
      if (error.code === 'auth/invalid-email') {
        throw new Error("Il formato dell'email non è valido.");
      }
      if (error.code === 'auth/too-many-requests') {
        throw new Error('Troppi tentativi falliti. Riprova tra qualche minuto.');
      }
      throw error;
    }
  };

  const register = async (nome, email, password, rememberMe = true) => {
    validateRegistrationInput(nome, email);
    const cleanEmail = normalizeEmail(await verifyEmailRealDomain(email));
    const cleanNome = nome.trim();

    await applyAuthPersistence(rememberMe);

    let cred;
    try {
      cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
    } catch (createErr) {
      if (createErr.code === 'auth/email-already-in-use') {
        // L'email esiste gia' in Firebase Auth: puo' essere un account
        // email+password (profilo rimosso da admin: sbloccabile) oppure
        // un account Google con la stessa email (in quel caso la
        // password qui non e' quella giusta: si entra con Google e si
        // imposta la password sullo stesso uid).
        let tempCred = null;
        try {
          tempCred = await signInWithEmailAndPassword(auth, cleanEmail, password);
        } catch {
          throw new Error(
            'Questa email è già registrata. Se ti sei iscritto con Google, accedi con "Continua con Google" e imposta una password da lì; altrimenti passa ad "Accedi" o usa "Password dimenticata?".'
          );
        }
        const checkDoc = await getDoc(doc(db, 'utenti', tempCred.user.uid));
        if (!checkDoc.exists()) {
          await tempCred.user.delete();
          cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        } else {
          await signOut(auth).catch(() => {});
          throw new Error("Questa email è già registrata ed attiva. Passa ad 'Accedi'.");
        }
      } else if (createErr.code === 'auth/weak-password') {
        throw new Error('La password deve avere almeno 6 caratteri.');
      } else if (createErr.code === 'auth/invalid-email') {
        throw new Error("Il formato dell'email non è valido.");
      } else {
        throw createErr;
      }
    }

    try {
      await updateProfile(cred.user, { displayName: cleanNome });
      await ensureUserProfile(cred.user, { nome: cleanNome });
    } catch (err) {
      if (err.code === 'libreria/email-duplicata') {
        // Account Auth appena creato ma profilo gia' esistente con un
        // altro uid: rimuovi il doppione Auth appena nato.
        await cred.user.delete().catch(() => {});
      }
      throw err;
    }
    sendEmailVerification(cred.user).catch(() => {});
    toast.success("Account creato! Ti abbiamo inviato un'email di conferma.");
  };

  const loginWithGoogle = async (rememberMe = true) => {
    authFlowInProgressRef.current = true;
    try {
      await applyAuthPersistence(rememberMe);
      const cred = await signInWithPopup(auth, googleProvider);
      const fbUser = cred.user;
      const isNewUser = getAdditionalUserInfo(cred)?.isNewUser === true;
      const email = normalizeEmail(fbUser.email);

      // Nome senza collisioni con un compagno omonimo (solo alla
      // creazione del profilo; ensureUserProfile non rinomina mai).
      const docSnap = await getDoc(doc(db, 'utenti', fbUser.uid));
      let cleanNome = (fbUser.displayName || '').trim();
      if (!docSnap.exists()) {
        if (!cleanNome) {
          const emailPrefix = (email || 'lettore').split('@')[0].replace(/[._-]+/g, ' ').trim();
          cleanNome = emailPrefix
            ? emailPrefix.replace(/\b\w/g, (ch) => ch.toUpperCase())
            : 'Lettore';
        }
        try {
          const clashSnap = await getDocs(query(collection(db, 'utenti'), where('nome', '==', cleanNome)));
          let taken = false;
          clashSnap.forEach((d) => {
            if (d.id !== fbUser.uid) taken = true;
          });
          if (taken) cleanNome = `${cleanNome} (${(email || fbUser.uid).slice(0, 4)})`;
        } catch {
          // ignore uniqueness check failure
        }
        if (!fbUser.displayName) {
          await updateProfile(fbUser, { displayName: cleanNome }).catch(() => {});
        }
      }

      let result;
      try {
        result = await ensureUserProfile(fbUser, { nome: cleanNome });
      } catch (err) {
        if (err.code === 'libreria/email-duplicata') {
          await signOut(auth).catch(() => {});
        }
        throw err;
      }
      setAuthMethods(providerIdsOf(fbUser));
      if (result.created || isNewUser) {
        toast.success('Accesso con Google completato! Benvenuto in Libreria 2ALD.');
      } else {
        const firstName = (result.profile?.nome || cleanNome || 'Lettore').split(' ')[0];
        toast.success(`Bentornato, ${firstName}!`);
      }
      // Account Google senza password: impostala sullo stesso uid.
      maybePromptPasswordSetup(fbUser, { isNewUser: isNewUser || result.created });
    } catch (error) {
      if (error.code === 'auth/cancelled-popup-request') return;
      if (error.code === 'auth/popup-closed-by-user') {
        throw new Error('Accesso con Google annullato.');
      }
      if (error.code === 'auth/popup-blocked') {
        throw new Error('Il browser ha bloccato il popup di Google. Consenti i popup e riprova.');
      }
      if (error.code === 'auth/account-exists-with-different-credential') {
        // Esiste gia' un account email+password con questa email:
        // recupera email + credenziale Google in attesa; AuthScreen
        // chiede la password dell'account esistente e poi colleghiamo
        // Google a QUELL'uid (completePendingGoogleLink).
        const pendingCred = GoogleAuthProvider.credentialFromError(error);
        const email = normalizeEmail(error.customData?.email || error.email);
        if (pendingCred && email) {
          pendingGoogleCredRef.current = pendingCred;
          setPendingGoogleLink({ email });
          throw new Error(
            `Esiste già un account con ${email}. Inserisci la sua password qui sotto per collegare anche Google allo stesso account.`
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
      if (error.code === 'auth/network-request-failed') {
        throw new Error('Errore di rete: controlla la connessione e riprova.');
      }
      throw new Error(error.message || "Impossibile completare l'accesso con Google.");
    } finally {
      authFlowInProgressRef.current = false;
    }
  };

  /** Completa il collegamento Google dopo account-exists: password dell'account esistente, poi link. */
  const completePendingGoogleLink = async (password, rememberMe = true) => {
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
      if (['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found'].includes(err.code)) {
        throw new Error('Password non corretta per questo account. Riprova o usa "Password dimenticata?".');
      }
      throw new Error(err.message || 'Accesso non riuscito.');
    }
    try {
      await ensureUserProfile(cred.user);
    } catch (err) {
      if (err.code === 'libreria/email-duplicata') {
        await signOut(auth).catch(() => {});
        cancelPendingGoogleLink();
      }
      throw err;
    }
    try {
      await linkWithCredential(cred.user, pendingCred);
    } catch (err) {
      if (err.code !== 'auth/provider-already-linked') {
        // L'accesso email e' comunque riuscito: non bloccare l'utente.
        toast.info('Sei entrato con email e password. Il collegamento con Google non è riuscito: riprova dal profilo.');
        pendingGoogleCredRef.current = null;
        setPendingGoogleLink(null);
        await syncAuthMethods(cred.user);
        return;
      }
    }
    pendingGoogleCredRef.current = null;
    setPendingGoogleLink(null);
    await syncAuthMethods(cred.user);
    toast.success('Google collegato! Ora puoi accedere allo stesso account con Google o con email e password.');
  };

  const cancelPendingGoogleLink = () => {
    pendingGoogleCredRef.current = null;
    setPendingGoogleLink(null);
  };

  /**
   * Imposta la password su un account nato con Google, collegandola
   * allo stesso uid: da quel momento login Google OPPURE email+password
   * portano allo stesso profilo. La password non viene mai salvata.
   */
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
        throw new Error(
          'Esiste un altro account con questa email e password (profilo duplicato). Chiedi a un admin di unire i profili da Pannello Admin, poi riprova.'
        );
      } else if (err.code === 'auth/requires-recent-login') {
        throw new Error('Per sicurezza esci, rientra con Google e riprova subito a impostare la password.');
      } else if (err.code === 'auth/invalid-email') {
        throw new Error("Il formato dell'email non è valido.");
      } else {
        throw new Error(err.message || 'Impossibile impostare la password ora.');
      }
    }
    try {
      localStorage.removeItem(PASSWORD_REQUIRED_KEY(fbUser.uid));
      localStorage.removeItem(PASSWORD_SNOOZE_KEY(fbUser.uid));
    } catch {}
    setPasswordSetup(null);
    await syncAuthMethods(fbUser);
    toast.success('Password impostata! Ora puoi accedere anche con email e password, stesso account.');
  };

  const snoozePasswordSetup = () => {
    if (auth.currentUser) {
      try {
        localStorage.setItem(
          PASSWORD_SNOOZE_KEY(auth.currentUser.uid),
          String(Date.now() + 7 * DAY_MS)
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
        await updateDoc(doc(db, 'utenti', res.user.uid), { avatar: res.user.photoURL }).catch(() => {});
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
      await sendPasswordResetEmail(auth, cleanEmail);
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

  const resendVerificationEmail = async () => {
    if (!auth.currentUser) throw new Error('Devi accedere prima.');
    try {
      await sendEmailVerification(auth.currentUser);
      toast.success('Email di verifica inviata! Controlla la tua casella e lo spam.');
    } catch (error) {
      if (error.code === 'auth/too-many-requests') {
        throw new Error('Hai già richiesto una verifica poco fa. Attendi qualche minuto.');
      }
      throw new Error("Impossibile inviare l'email di verifica ora.");
    }
  };

  const logout = async () => {
    if (user) {
      await updateDoc(doc(db, 'utenti', user.uid), { lastActive: null }).catch(() => {});
    }
    setPasswordSetup(null);
    cancelPendingGoogleLink();
    sessionStorage.clear();
    await signOut(auth);
  };

  // --- PROFILE ---
  const saveProfile = async ({ nome, file }) => {
    const cleanNome = (nome || '').trim();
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

  const inviaProposta = async ({ titolo, autore, data_pubblicazione, trama, genere, file, url_copertina }) => {
    const cleanTitolo = (titolo || '').trim();
    const cleanAutore = (autore || '').trim();
    if (!cleanTitolo || !cleanAutore) throw new Error('Titolo e autore sono obbligatori.');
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

    let newUp = [...(item.upvotes || [])];
    let newDown = [...(item.downvotes || [])];

    if (tipo === 'up') {
      if (newUp.includes(user.uid)) {
        newUp = newUp.filter((x) => x !== user.uid);
      } else {
        newUp.push(user.uid);
        newDown = newDown.filter((x) => x !== user.uid);
      }
    } else {
      if (newDown.includes(user.uid)) {
        newDown = newDown.filter((x) => x !== user.uid);
      } else {
        newDown.push(user.uid);
        newUp = newUp.filter((x) => x !== user.uid);
      }
    }
    await updateDoc(doc(db, collectionName, id), { upvotes: newUp, downvotes: newDown });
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
      tx.set(bookRef, {
        ...req.dati,
        genere: (req.dati?.genere || '').trim(),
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
    const clean = (nuovoNome || '').trim();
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
    await deleteDoc(doc(db, 'utenti', uid));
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
    if (!libroId || !clean) return false;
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
   * operazioni. NON elimina l'account Firebase Auth duplicato (dal
   * client non si puo'): va rimosso a mano in Firebase Console >
   * Authentication, altrimenti quel metodo di accesso potrebbe
   * ricreare un profilo (l'app ora blocca la ricreazione se esiste gia'
   * un profilo con la stessa email, ma la pulizia va fatta).
   */
  const unisciProfiliDuplicati = async ({ email, primaryUid }) => {
    if (!isAdmin) throw new Error('Solo un amministratore può unire i profili duplicati.');
    const cleanEmail = normalizeEmail(email);
    if (!cleanEmail || !primaryUid) throw new Error('Gruppo duplicati non valido.');

    // Profili del gruppo: query per email normalizzata + quelli gia'
    // noti in locale con varianti di maiuscole/spazi (email vecchie).
    const profileById = new Map();
    const byEmailSnap = await getDocs(
      query(collection(db, 'utenti'), where('email', '==', cleanEmail))
    );
    byEmailSnap.forEach((d) => profileById.set(d.id, { id: d.id, ...d.data() }));
    for (const u of users) {
      if (normalizeEmail(u.email) === cleanEmail && !profileById.has(u.id)) {
        const snap = await getDoc(doc(db, 'utenti', u.id));
        if (snap.exists()) profileById.set(u.id, { id: u.id, ...snap.data() });
      }
    }
    const groupUsers = [...profileById.values()].filter(
      (u) => normalizeEmail(u.email) === cleanEmail
    );
    if (groupUsers.length < 2) {
      throw new Error('Non ci sono più profili duplicati per questa email: ricarica la pagina.');
    }
    if (!groupUsers.some((u) => u.id === primaryUid)) {
      throw new Error('Il profilo principale scelto non fa parte del gruppo.');
    }
    if (groupUsers.some((u) => u.id === user?.uid) && primaryUid !== user?.uid) {
      throw new Error(
        'Non puoi eliminare il profilo con cui sei connesso: scegli il tuo come profilo principale.'
      );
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

  const banDispositivo = async (uid) => {
    const u = users.find((x) => x.id === uid);
    if (!u?.deviceId) throw new Error('ID dispositivo non disponibile per questo utente.');
    const isBanned = bannedDevices.includes(u.deviceId);
    if (isBanned) {
      await setDoc(doc(db, 'sistema', 'blacklist'), {
        devices: bannedDevices.filter((id) => id !== u.deviceId),
      });
      toast.success(`Dispositivo di ${u.nome} sbloccato`);
    } else {
      await setDoc(doc(db, 'sistema', 'blacklist'), { devices: arrayUnion(u.deviceId) }, { merge: true });
      toast.success(`Dispositivo di ${u.nome} bannato`);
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

  const isDeviceBanned = !isGod && bannedDevices.includes(deviceId);

  const value = {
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
    reviews,
    comments,
    allarmi,
    serverState,
    bannedDevices,
    serverBlockReason,
    isDeviceBanned,
    wishlist,
    toggleWishlist,
    isOffline,
    now,
    chaosEvent,
    setChaosEvent,
    touchActive,
    // account unico per email: metodi collegati allo stesso uid
    authMethods,
    hasGoogleProvider,
    hasPasswordProvider,
    pendingGoogleLink,
    passwordSetup,
    // actions
    login,
    register,
    loginWithGoogle,
    completePendingGoogleLink,
    cancelPendingGoogleLink,
    setPasswordForCurrentAccount,
    snoozePasswordSetup,
    linkGoogleAccount,
    resetPassword,
    resendVerificationEmail,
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
  };

  return (
    <LibraryContext.Provider value={value}>
      {children}
      {user && passwordSetup && (
        <PasswordSetupOverlay
          email={passwordSetup.email}
          required={passwordSetup.required}
          onSubmit={setPasswordForCurrentAccount}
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
