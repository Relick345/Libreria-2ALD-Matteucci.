import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  EmailAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signInWithCredential,
  connectAuthEmulator,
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
  applyActionCode,
  verifyPasswordResetCode,
  confirmPasswordReset,
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  collection,
  doc,
  getDoc,
  getDocFromCache,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  deleteField,
  onSnapshot,
  query,
  where,
  serverTimestamp,
  arrayUnion,
  arrayRemove,
  getDocs,
  runTransaction,
  writeBatch,
  connectFirestoreEmulator,
} from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyDZdJIgJA_3IAdG1VHJT7Q5oOrjXx5mTlA',
  authDomain: 'libreria-2ald.firebaseapp.com',
  projectId: 'libreria-2ald',
  storageBucket: 'libreria-2ald.firebasestorage.app',
  messagingSenderId: '974015964601',
  appId: '1:974015964601:web:a093dd4ccbb815c2df0268',
};

// Solo per le prove in locale (VITE_EMULATOR=1): accessi e database
// finti. Nella build normale questo ramo non esiste.
const EMULATOR = import.meta.env.VITE_EMULATOR === '1';
if (EMULATOR) firebaseConfig.projectId = 'demo-libreria';

const app = initializeApp(firebaseConfig);
export { app };
export const auth = getAuth(app);
auth.languageCode = 'it';
if (EMULATOR) connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });

// Rispetta "Ricordami su questo dispositivo": senza la spunta la
// sessione finisce alla chiusura del browser, anche dopo un ricaricamento.
let rememberSession = true;
try {
  rememberSession = localStorage.getItem('libreria_remember_me') !== 'false';
} catch {
  // storage non disponibile: resta la scelta predefinita
}
setPersistence(auth, rememberSession ? browserLocalPersistence : browserSessionPersistence).catch(() => {});

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

let dbInstance;
try {
  dbInstance = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  });
} catch {
  dbInstance = getFirestore(app);
}
export const db = dbInstance;
if (EMULATOR) connectFirestoreEmulator(db, '127.0.0.1', 8088);

// Nell'emulatore il popup di Google non c'e': si entra con un account
// finto scelto dal test in window.__googleFinto.
const popupOAccountFinto = EMULATOR
  ? () => signInWithCredential(auth, GoogleAuthProvider.credential(JSON.stringify(window.__googleFinto)))
  : signInWithPopup;
const riconfermaConGoogle = EMULATOR
  ? (user) => reauthenticateWithCredential(user, GoogleAuthProvider.credential(JSON.stringify(window.__googleFinto)))
  : reauthenticateWithPopup;

export {
  GoogleAuthProvider,
  EmailAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  popupOAccountFinto as signInWithPopup,
  linkWithPopup,
  linkWithCredential,
  updatePassword,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  signOut,
  updateProfile,
  reauthenticateWithCredential,
  riconfermaConGoogle as reauthenticateWithPopup,
  verifyBeforeUpdateEmail,
  sendPasswordResetEmail,
  sendEmailVerification,
  applyActionCode,
  verifyPasswordResetCode,
  confirmPasswordReset,
  collection,
  doc,
  getDoc,
  getDocFromCache,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  deleteField,
  onSnapshot,
  query,
  where,
  serverTimestamp,
  arrayUnion,
  arrayRemove,
  getDocs,
  runTransaction,
  writeBatch,
};
