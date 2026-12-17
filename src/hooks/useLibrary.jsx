import React, { createContext, useContext, useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { toast } from 'sonner';
import {
  auth,
  db,
  googleProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  linkWithPopup,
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
} from '../lib/firebase';
import {
  DAY_MS,
  toMillis,
  compressImage,
  validateRegistrationInput,
  verifyEmailRealDomain,
} from '../lib/utils';

const LibraryContext = createContext(null);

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

  const [books, setBooks] = useState([]);
  const [requests, setRequests] = useState([]);
  const [users, setUsers] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [comments, setComments] = useState([]);
  const [allarmi, setAllarmi] = useState([]);
  const [serverState, setServerState] = useState({ attivo: true, last_force_reload: null });
  const [bannedDevices, setBannedDevices] = useState([]);

  const [wishlist, setWishlist] = useState(loadWishlist);
  const [isOffline, setIsOffline] = useState(() => (typeof navigator !== 'undefined' ? !navigator.onLine : false));
  const [now, setNow] = useState(() => Date.now());
  const [chaosEvent, setChaosEvent] = useState(null);

  const isLoadedRef = useRef(false);
  const lastChaosTimestampRef = useRef(0);

  const isGod = userData?.ruolo === 'god';
  const isAdmin = userData?.ruolo === 'admin' || isGod;

  // Live clock every 15s for loan countdowns
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 15_000);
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
      setIsLoaded(false);
      isLoadedRef.current = false;

      if (!fbUser) {
        setUserData({ libri_letti: [], badge: null, volte_admin: 0, ruolo: 'utente' });
        setBooks([]);
        setRequests([]);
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
          },
          () => {}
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

  const touchActive = useCallback(() => {
    if (user) {
      updateDoc(doc(db, 'utenti', user.uid), { lastActive: serverTimestamp() }).catch(() => {});
    }
  }, [user]);

  // --- AUTH ACTIONS ---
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

  const login = async (email, password, rememberMe = true) => {
    const cleanEmail = email.trim();
    try {
      await applyAuthPersistence(rememberMe);
      const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
      const docRef = doc(db, 'utenti', cred.user.uid);
      const docSnap = await getDoc(docRef);
      if (!docSnap.exists()) {
        await cred.user.delete();
        throw new Error("Il tuo account era stato rimosso. L'email è ora sbloccata: puoi registrarti di nuovo.");
      }
      await updateDoc(docRef, { deviceId, lastActive: serverTimestamp() });
    } catch (error) {
      if (['auth/invalid-credential', 'auth/user-not-found', 'auth/wrong-password'].includes(error.code)) {
        throw new Error('Email o password non corretti.');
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
    const cleanEmail = await verifyEmailRealDomain(email);
    const cleanNome = nome.trim();

    await applyAuthPersistence(rememberMe);

    let cred;
    try {
      cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
    } catch (createErr) {
      if (createErr.code === 'auth/email-already-in-use') {
        try {
          const tempCred = await signInWithEmailAndPassword(auth, cleanEmail, password);
          const checkDoc = await getDoc(doc(db, 'utenti', tempCred.user.uid));
          if (!checkDoc.exists()) {
            await tempCred.user.delete();
            cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
          } else {
            throw new Error("Questa email è già registrata ed attiva. Passa ad 'Accedi'.");
          }
        } catch (loginErr) {
          if (loginErr.message?.includes('attiva')) throw loginErr;
          throw new Error(
            'Account precedente rimosso ma credenziali ancora presenti. Accedi con la tua vecchia password per sbloccare questa email.'
          );
        }
      } else if (createErr.code === 'auth/weak-password') {
        throw new Error('La password deve avere almeno 6 caratteri.');
      } else if (createErr.code === 'auth/invalid-email') {
        throw new Error("Il formato dell'email non è valido.");
      } else {
        throw createErr;
      }
    }

    await updateProfile(cred.user, { displayName: cleanNome });
    await setDoc(doc(db, 'utenti', cred.user.uid), {
      nome: cleanNome,
      email: cleanEmail,
      ruolo: 'utente',
      volte_admin: 0,
      libri_letti: [],
      badge: null,
      avatar: null,
      lastActive: serverTimestamp(),
      deviceId,
    });
    sendEmailVerification(cred.user).catch(() => {});
    toast.success("Account creato! Ti abbiamo inviato un'email di conferma.");
  };

  const loginWithGoogle = async (rememberMe = true) => {
    try {
      await applyAuthPersistence(rememberMe);
      const cred = await signInWithPopup(auth, googleProvider);
      const fbUser = cred.user;
      const docRef = doc(db, 'utenti', fbUser.uid);
      const docSnap = await getDoc(docRef);

      if (docSnap.exists()) {
        const existing = docSnap.data();
        const updates = {
          deviceId,
          lastActive: serverTimestamp(),
        };
        if (!existing.avatar && fbUser.photoURL) {
          updates.avatar = fbUser.photoURL;
        }
        await updateDoc(docRef, updates).catch(() => {});
        const firstName = (existing.nome || fbUser.displayName || 'Lettore').split(' ')[0];
        toast.success(`Bentornato, ${firstName}!`);
      } else {
        const emailPrefix = (fbUser.email || 'Lettore').split('@')[0].replace(/[._-]+/g, ' ').trim();
        const fallbackName = emailPrefix
          ? emailPrefix.replace(/\b\w/g, (ch) => ch.toUpperCase())
          : 'Lettore';
        let cleanNome = (fbUser.displayName || '').trim() || fallbackName;

        // Avoid name collision if another classmate already uses the exact same display name
        try {
          const clashSnap = await getDocs(query(collection(db, 'utenti'), where('nome', '==', cleanNome)));
          let taken = false;
          clashSnap.forEach((d) => {
            if (d.id !== fbUser.uid) taken = true;
          });
          if (taken) {
            const suffix = (fbUser.email || fbUser.uid).slice(0, 4);
            cleanNome = `${cleanNome} (${suffix})`;
          }
        } catch {
          // ignore uniqueness check failure
        }

        if (!fbUser.displayName) {
          await updateProfile(fbUser, { displayName: cleanNome }).catch(() => {});
        }

        await setDoc(docRef, {
          nome: cleanNome,
          email: fbUser.email || '',
          ruolo: 'utente',
          volte_admin: 0,
          libri_letti: [],
          badge: null,
          avatar: fbUser.photoURL || null,
          lastActive: serverTimestamp(),
          deviceId,
        });
        toast.success('Accesso con Google completato! Benvenuto in Libreria 2ALD.');
      }
    } catch (error) {
      if (error.code === 'auth/cancelled-popup-request') return;
      if (error.code === 'auth/popup-closed-by-user') {
        throw new Error('Accesso con Google annullato.');
      }
      if (error.code === 'auth/popup-blocked') {
        throw new Error('Il browser ha bloccato il popup di Google. Consenti i popup e riprova.');
      }
      if (error.code === 'auth/account-exists-with-different-credential') {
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
    }
  };

  const linkGoogleAccount = async () => {
    if (!auth.currentUser) throw new Error('Devi prima accedere al tuo account.');
    try {
      const res = await linkWithPopup(auth.currentUser, googleProvider);
      if (!userData.avatar && res.user?.photoURL) {
        await updateDoc(doc(db, 'utenti', res.user.uid), { avatar: res.user.photoURL }).catch(() => {});
      }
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
    const cleanEmail = await verifyEmailRealDomain(email);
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
  const richiediPrestito = async (libroId) => {
    const book = books.find((b) => b.id === libroId);
    if (!book) return;
    const giaRichiesto = requests.some(
      (r) =>
        r.tipo === 'prestito' &&
        r.libroId === libroId &&
        r.richiedente_uid === user.uid &&
        r.stato === 'in_attesa'
    );
    if (giaRichiesto) {
      toast.info('Hai già una richiesta in attesa per questo libro.');
      return;
    }
    await addDoc(collection(db, 'richieste'), {
      tipo: 'prestito',
      stato: 'in_attesa',
      libroId,
      titolo: book.titolo,
      richiedente: userData.nome || user.displayName || 'Utente',
      richiedente_uid: user.uid,
      data: serverTimestamp(),
    });
    toast.success(`Richiesta inviata per "${book.titolo}"`);
  };

  const inviaProposta = async ({ titolo, autore, data_pubblicazione, trama, file, url_copertina }) => {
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
        titolo: titolo.trim(),
        autore: autore.trim(),
        trama: (trama || '').trim(),
        data_pubblicazione: (data_pubblicazione || '').trim(),
        copertina: copUrl,
      },
    });
    toast.success('Proposta inviata agli amministratori');
  };

  const inviaRecensione = async ({ libroId, voto, commento, file, gifUrl }) => {
    if (!voto) throw new Error('Seleziona una valutazione da 1 a 5 stelle.');
    let fotoUrl = '';
    if (file) {
      fotoUrl = await compressImage(file, 420, 420, 0.55, false, 42_000);
    }
    const libro = books.find((b) => b.id === libroId);
    const existing = reviews.filter((r) => r.libroId === libroId && Number(r.voto) >= 1);
    const nextCount = existing.length + 1;
    const sum = existing.reduce((acc, r) => acc + Number(r.voto), 0) + Number(voto);
    const nextAvg = sum / nextCount;

    await addDoc(collection(db, 'recensioni'), {
      libroId,
      libroTitolo: libro?.titolo || '',
      uid: user.uid,
      nomeUtente: userData.nome || user.displayName || 'Utente',
      avatar: userData.avatar || null,
      badgeUtente: userData.badge || '',
      voto: Number(voto),
      commento: (commento || '').trim(),
      gifUrl: gifUrl || '',
      fotoUrl,
      data: serverTimestamp(),
      upvotes: [],
      downvotes: [],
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
    const req = requests.find((x) => x.id === reqId);
    if (!req) return;
    await addDoc(collection(db, 'libri'), {
      ...req.dati,
      stato: 'disponibile',
      rating_media: 0,
      numero_recensioni: 0,
      caricato_da: req.richiedente,
      caricato_da_uid: req.richiedente_uid,
      data_aggiunta: serverTimestamp(),
    });
    await updateDoc(doc(db, 'richieste', reqId), { stato: 'approvato' });
    toast.success(`"${req.dati?.titolo}" aggiunto al catalogo`);
  };

  const approvaPrestito = async (reqId, giorni = 30) => {
    const req = requests.find((x) => x.id === reqId);
    if (!req) return;
    const g = Math.max(1, parseInt(giorni, 10) || 30);
    await updateDoc(doc(db, 'libri', req.libroId), {
      stato: 'noleggiato',
      noleggiato_da: req.richiedente,
      noleggiato_da_uid: req.richiedente_uid,
      scadenza: Date.now() + g * DAY_MS,
    });
    await updateDoc(doc(db, 'richieste', reqId), { stato: 'approvato' });
    toast.success(`Prestito approvato (${g} giorni)`);
  };

  const rifiutaRichiesta = async (reqId) => {
    await updateDoc(doc(db, 'richieste', reqId), { stato: 'rifiutato' });
    toast.info('Richiesta rifiutata');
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
    toast.success('Libro restituito e tornato disponibile');
  };

  const prolungaPrestito = async (libroId, giorni) => {
    const b = books.find((x) => x.id === libroId);
    const g = parseInt(giorni, 10);
    if (!b || Number.isNaN(g) || g === 0) return;
    const baseTime = b.scadenza || Date.now();
    await updateDoc(doc(db, 'libri', libroId), {
      scadenza: baseTime + g * DAY_MS,
    });
    toast.success(g > 0 ? `Prestito esteso di ${g} giorni` : `Prestito ridotto di ${Math.abs(g)} giorni`);
  };

  const salvaModificaLibro = async (libroId, { titolo, autore, data_pubblicazione, trama, file, url_copertina }) => {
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
    for (const req of requests.filter((r) => r.libroId === libroId)) {
      await deleteDoc(doc(db, 'richieste', req.id)).catch(() => {});
    }
    toast.success('Libro e discussioni collegate eliminati');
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
    for (const r of requests) {
      if (r.tipo === 'nuovo_libro') {
        await addDoc(collection(db, 'libri'), {
          ...r.dati,
          stato: 'disponibile',
          rating_media: 0,
          numero_recensioni: 0,
          caricato_da: r.richiedente,
          caricato_da_uid: r.richiedente_uid,
          data_aggiunta: serverTimestamp(),
        });
      } else if (r.tipo === 'prestito') {
        await updateDoc(doc(db, 'libri', r.libroId), {
          stato: 'noleggiato',
          noleggiato_da: r.richiedente,
          noleggiato_da_uid: r.richiedente_uid,
          scadenza: Date.now() + 30 * DAY_MS,
        });
      }
      await updateDoc(doc(db, 'richieste', r.id), { stato: 'approvato' });
    }
    toast.success('Tutte le richieste approvate');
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
    isLoaded,
    isAdmin,
    isGod,
    books,
    requests,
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
    // actions
    login,
    register,
    loginWithGoogle,
    linkGoogleAccount,
    resetPassword,
    resendVerificationEmail,
    logout,
    saveProfile,
    richiediPrestito,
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

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}

export function useLibrary() {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error('useLibrary deve essere usato dentro LibraryProvider');
  return ctx;
}
