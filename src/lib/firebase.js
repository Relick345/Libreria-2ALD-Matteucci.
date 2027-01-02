import { initializeApp } from 'firebase/app';
import {
  getAuth,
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
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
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
} from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyDZdJIgJA_3IAdG1VHJT7Q5oOrjXx5mTlA',
  authDomain: 'libreria-2ald.firebaseapp.com',
  projectId: 'libreria-2ald',
  storageBucket: 'libreria-2ald.firebasestorage.app',
  messagingSenderId: '974015964601',
  appId: '1:974015964601:web:a093dd4ccbb815c2df0268',
};

const app = initializeApp(firebaseConfig);
export { app };
export const auth = getAuth(app);
auth.languageCode = 'it';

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

export {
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
};
