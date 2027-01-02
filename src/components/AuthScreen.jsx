import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Download,
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
  Sun,
  Moon,
  MailCheck,
  BookOpen,
  Clock,
  MessageSquareHeart,
  Check,
} from 'lucide-react';
import { useLibrary } from '../hooks/useLibrary';
import { useTheme } from '../hooks/useTheme';

function GoogleLogo({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.86z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.87-3c-1.08.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.96H1.29v3.09A12 12 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.28V6.63H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.37l3.99-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.45-3.45C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.63l3.99 3.09c.95-2.85 3.6-4.97 6.72-4.97z"
      />
    </svg>
  );
}


/* Scaffale decorativo: dorsi colorati con titoli veri, pura CSS.
   Sostituisce il vecchio banner viola vuoto su mobile (e riempie
   l'aside desktop). Puramente decorativo: aria-hidden. */
const SHELF_BOOKS = [
  { title: '1984', bg: '#B91C1C', fg: '#FEF2F2', w: 30, h: 78 },
  { title: 'Dune', bg: '#B45309', fg: '#FFFBEB', w: 34, h: 88 },
  { title: 'Lo Hobbit', bg: '#166534', fg: '#F0FDF4', w: 32, h: 82 },
  { title: 'It', bg: '#1E293B', fg: '#F8FAFC', w: 26, h: 72 },
  { title: 'Emma', bg: '#9D174D', fg: '#FDF2F8', w: 36, h: 92 },
  { title: 'Cuore', bg: '#3730A3', fg: '#EEF2FF', w: 34, h: 86 },
  { title: 'Harry Potter', bg: '#6D28D9', fg: '#F5F3FF', w: 32, h: 90 },
  { title: 'Moby Dick', bg: '#0F766E', fg: '#F0FDFA', w: 30, h: 76 },
];

function ShelfBooks({ className = '' }) {
  return (
    <div aria-hidden="true" className={`auth-shelf shelf-hero ${className}`}>
      <span className="absolute inset-y-0 left-0 z-[5] w-48 bg-gradient-to-r from-[#171233]/90 via-[#171233]/55 to-transparent pointer-events-none" />
      <p className="auth-shelf-label absolute left-4 sm:left-5 top-1/2 -translate-y-1/2 z-10 font-display text-white font-bold text-[15px] leading-tight">
        Lo scaffale
        <br />
        della tua
        <br />
        classe
      </p>
      <div className="absolute right-3 sm:right-4 bottom-[7px] z-[1]">
        <div className="auth-shelf-books">
          {SHELF_BOOKS.map((book, i) => (
            <span
              key={book.title}
              style={{
                backgroundColor: book.bg,
                color: book.fg,
                width: book.w,
                height: book.h,
                '--lean': i === 5 ? '-3deg' : '0deg',
                '--i': i,
              }}
              className="shelf-book auth-shelf-book"
            >
              <span className="shelf-book-title text-micro">{book.title}</span>
            </span>
          ))}
        </div>
      </div>
      <span className="auth-shelf-plank" />
    </div>
  );
}

function getInitialRememberMe() {
  try {
    return localStorage.getItem('libreria_remember_me') !== 'false';
  } catch {
    return true;
  }
}

export function AuthScreen({ pwa, returned }) {
  const {
    login,
    register,
    loginWithGoogle,
    resetPassword,
    pendingGoogleLink,
    completePendingGoogleLink,
    cancelPendingGoogleLink,
    authPrefill,
  } = useLibrary();
  const { resolvedTheme, toggleQuickTheme } = useTheme();
  const [mode, setMode] = useState(authPrefill?.mode || 'login'); // 'login' | 'register' | 'reset'
  const [nome, setNome] = useState(authPrefill?.nome || '');
  const [email, setEmail] = useState(authPrefill?.email || '');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(getInitialRememberMe);
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState('');
  const [resetSentTo, setResetSentTo] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [linkPassword, setLinkPassword] = useState('');
  const [linkLoading, setLinkLoading] = useState(false);

  const isBusy = loading || googleLoading || linkLoading;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'reset') {
        const sentTo = await resetPassword(email);
        setResetSentTo(sentTo || email.trim());
      } else if (mode === 'register') {
        await register(nome, email, password, rememberMe);
      } else {
        await login(email, password, rememberMe);
      }
    } catch (err) {
      setError(err.message || 'Controlla i dati inseriti e riprova.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleAuth = async () => {
    setError('');
    setGoogleLoading(true);
    try {
      await loginWithGoogle(rememberMe);
    } catch (err) {
      setError(err.message || "Impossibile completare l'accesso con Google.");
    } finally {
      setGoogleLoading(false);
    }
  };

  // Conflitto account-exists: Google ha trovato un account email+password
  // con la stessa email. Chiediamo quella password e colleghiamo Google
  // allo stesso account (niente secondo profilo).
  const handleCompleteGoogleLink = async (e) => {
    e.preventDefault();
    setError('');
    setLinkLoading(true);
    try {
      await completePendingGoogleLink(linkPassword, rememberMe);
      setLinkPassword('');
    } catch (err) {
      setError(err.message || 'Collegamento non riuscito.');
    } finally {
      setLinkLoading(false);
    }
  };

  const openResetMode = () => {
    setError('');
    setResetSentTo('');
    setMode('reset');
  };

  return (
    <div className="relative min-h-[100dvh] flex flex-col items-center justify-center px-3.5 sm:px-4 py-4 sm:py-8 pt-safe pb-safe overflow-hidden">
      <div className="ambient-bg-canvas" aria-hidden="true" />

      {/* Soft atmospheric background orbs */}
      <div
        aria-hidden="true"
        style={{ backgroundColor: 'var(--aura-orb-1)' }}
        className="auth-aura-orb absolute -top-28 -left-24 w-[380px] h-[380px] rounded-full blur-[85px] pointer-events-none"
      />
      <div
        aria-hidden="true"
        style={{ animationDelay: '-5s', backgroundColor: 'var(--aura-orb-2)' }}
        className="auth-aura-orb absolute -bottom-24 -right-20 w-[360px] h-[360px] rounded-full blur-[85px] pointer-events-none"
      />

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.23, 1, 0.32, 1] }}
        className="relative z-10 w-full max-w-[400px] sm:max-w-[430px] lg:max-w-[880px]"
      >
        {/* Tema: dentro il riquadro, cosi' non ne copre mai il bordo */}
        <button
          type="button"
          onClick={toggleQuickTheme}
          aria-label={resolvedTheme === 'dark' ? 'Passa al tema chiaro' : 'Passa al tema scuro'}
          className="absolute top-3 right-3 z-20 w-11 h-11 rounded-full surface-card flex items-center justify-center text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] btn-press overflow-hidden"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={resolvedTheme}
              initial={{ rotate: -40, scale: 0.6, opacity: 0 }}
              animate={{ rotate: 0, scale: 1, opacity: 1 }}
              exit={{ rotate: 40, scale: 0.6, opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="flex items-center justify-center"
            >
              {resolvedTheme === 'dark' ? <Sun size={18} strokeWidth={1.85} /> : <Moon size={18} strokeWidth={1.85} />}
            </motion.span>
          </AnimatePresence>
        </button>
        <div className="surface-card overflow-hidden backdrop-blur-md lg:grid lg:grid-cols-12">
          {/* Desktop Editorial Showcase Panel */}
          <aside
            style={{
              backgroundImage: 'linear-gradient(155deg, var(--brand-soft) 0%, var(--bg-subtle) 100%)',
            }}
            className="hidden lg:flex lg:col-span-5 flex-col justify-between p-8 border-r border-[var(--border-subtle)]"
          >
            <div className="space-y-6">
              <div className="flex items-center gap-3.5">
                <div className="relative shrink-0">
                  <div
                    aria-hidden="true"
                    style={{ backgroundColor: 'var(--brand-glow)' }}
                    className="absolute -inset-2 rounded-2xl blur-lg"
                  />
                  <img
                    src="./icons/icon-192.png"
                    alt="Libreria 2ALD"
                    className="relative w-14 h-14 rounded-2xl img-outline shadow-sm"
                  />
                </div>
                <div>
                  <h1 className="font-display text-[26px] font-bold tracking-tight text-[var(--ink-primary)] leading-tight">
                    Libreria <span className="text-[var(--brand)]">2ALD</span>
                  </h1>
                  <p className="text-xs font-semibold text-[var(--brand-soft-text)] mt-0.5">
                    Biblioteca di classe
                  </p>
                </div>
              </div>

              <p className="text-sm text-[var(--ink-secondary)] leading-relaxed text-pretty">
                La libreria condivisa della classe, sempre con te: scopri i libri portati dai compagni, richiedi un prestito e lascia la tua opinione.
              </p>

              <div className="space-y-3.5 pt-1">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-xl bg-[var(--bg-card-solid)] text-[var(--brand-soft-text)] flex items-center justify-center shrink-0 shadow-xs">
                    <BookOpen size={16} strokeWidth={1.85} />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[var(--ink-primary)]">Catalogo aggiornato in tempo reale</p>
                    <p className="text-caption text-[var(--ink-secondary)] leading-relaxed">
                      Vedi subito chi ha portato ogni libro e quali titoli sono disponibili.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-xl bg-[var(--bg-card-solid)] text-[var(--brand-soft-text)] flex items-center justify-center shrink-0 shadow-xs">
                    <Clock size={16} strokeWidth={1.85} />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[var(--ink-primary)]">Prestiti sotto controllo</p>
                    <p className="text-caption text-[var(--ink-secondary)] leading-relaxed">
                      Conteggio dei giorni rimanenti e lista personale Da leggere.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-xl bg-[var(--bg-card-solid)] text-[var(--brand-soft-text)] flex items-center justify-center shrink-0 shadow-xs">
                    <MessageSquareHeart size={16} strokeWidth={1.85} />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[var(--ink-primary)]">Recensioni, GIF e classifiche</p>
                    <p className="text-caption text-[var(--ink-secondary)] leading-relaxed">
                      Commenta i libri letti insieme ai compagni e vota i migliori.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-6">
              <ShelfBooks className="h-[118px] rounded-2xl" />
              <p className="text-caption font-medium text-[var(--ink-muted)] pt-4">
                Accesso rapido con Google o con la tua email verificata.
              </p>
            </div>
          </aside>

          {/* Form Panel */}
          <div className="lg:col-span-7 p-5 sm:p-8 flex flex-col justify-center">
            <ShelfBooks className="lg:hidden -mx-5 -mt-5 mb-4 h-[104px] rounded-none" />
            {/* Compact Header (shown on mobile/tablet; crisp section title on PC) */}
            <div className="flex items-center gap-3 sm:gap-4 mb-3.5 sm:mb-6 lg:hidden">
              <div className="relative shrink-0">
                <div
                  aria-hidden="true"
                  style={{ backgroundColor: 'var(--brand-glow)' }}
                  className="absolute -inset-1.5 rounded-2xl blur-md"
                />
                <img
                  src="./icons/icon-192.png"
                  alt="Libreria 2ALD"
                  className="relative w-11 h-11 sm:w-13 sm:h-13 rounded-xl sm:rounded-2xl img-outline shadow-sm"
                />
              </div>
              <div>
                <h1 className="font-display text-xl sm:text-[26px] font-bold tracking-tight text-[var(--ink-primary)] leading-tight">
                  Libreria 2ALD
                </h1>
                <p className="text-xs sm:text-sm text-[var(--ink-secondary)] mt-0.5">
                  {mode === 'reset'
                    ? 'Recupera l’accesso al tuo account'
                    : mode === 'login'
                    ? 'Bentornato nella libreria di classe'
                    : 'Crea il tuo profilo lettore'}
                </p>
              </div>
            </div>

            <div className="hidden lg:block mb-5">
              <h2 className="font-display text-2xl font-bold tracking-tight text-[var(--ink-primary)]">
                {mode === 'reset'
                  ? 'Recupera password'
                  : mode === 'login'
                  ? 'Accedi al tuo account'
                  : 'Crea il tuo profilo lettore'}
              </h2>
              <p className="text-sm text-[var(--ink-secondary)] mt-0.5">
                {mode === 'reset'
                  ? 'Inserisci l’email con cui ti sei registrato in classe'
                  : mode === 'login'
                  ? 'Bentornato nella libreria 2ALD'
                  : 'Iscriviti con Google o con la tua email in pochi secondi'}
              </p>
            </div>

            {mode !== 'reset' ? (
              <div className="grid grid-cols-2 p-1 rounded-xl sm:rounded-2xl bg-[var(--bg-subtle)] mb-4 sm:mb-5 relative">
                {['login', 'register'].map((item) => {
                  const active = mode === item;
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => {
                        setMode(item);
                        setError('');
                        setResetSentTo('');
                      }}
                      className={`relative z-10 min-h-[44px] py-2.5 sm:py-2.5 rounded-lg sm:rounded-xl text-[13px] sm:text-sm font-semibold transition-colors btn-press ${
                        active ? 'text-[var(--ink-primary)]' : 'text-[var(--ink-secondary)]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="auth-mode-pill"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 bg-[var(--bg-card-solid)] rounded-lg sm:rounded-xl shadow-xs -z-10"
                        />
                      )}
                      {item === 'login' ? 'Accedi' : 'Iscriviti'}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="mb-4 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError('');
                    setResetSentTo('');
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--brand-soft-text)] hover:underline"
                >
                  <ArrowLeft size={14} strokeWidth={2} />
                  <span>Torna ad Accedi</span>
                </button>
              </div>
            )}

            {returned && mode === 'login' && (
              <p
                role="status"
                className="mb-4 rounded-xl bg-[var(--ok-soft)] text-[var(--ok-text)] px-3 py-2.5 text-xs font-semibold leading-relaxed flex items-start gap-2"
              >
                <MailCheck size={16} strokeWidth={2} className="shrink-0 mt-0.5" aria-hidden="true" />
                {returned === 'confermata' && authPrefill?.email
                  ? 'Email nuova confermata. Accedi con quella e la tua password di sempre.'
                  : returned === 'confermata'
                  ? 'Email confermata. Accedi qui, oppure torna dove ti stavi iscrivendo: lì entri da solo.'
                  : 'Password cambiata. Accedi con quella nuova.'}
              </p>
            )}

            {/* Collegamento Google a un account email+password esistente */}
            {pendingGoogleLink && (
              <form
                onSubmit={handleCompleteGoogleLink}
                className="mb-4 rounded-2xl bg-[var(--brand-soft)] p-4 space-y-3"
              >
                <div>
                  <p className="text-sm font-bold text-[var(--ink-primary)]">
                    Collega Google al tuo account
                  </p>
                  <p className="text-xs text-[var(--ink-secondary)] leading-relaxed mt-1">
                    Esiste già un account con{' '}
                    <strong className="text-[var(--ink-primary)]">{pendingGoogleLink.email}</strong>{' '}
                    e una password. Inseriscila per collegare anche Google allo stesso account:
                    poi potrai accedere in entrambi i modi, con un unico profilo.
                  </p>
                </div>
                <div>
                  <label htmlFor="link-password" className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
                    Password del tuo account
                  </label>
                  <input
                    id="link-password"
                    type="password"
                    autoComplete="current-password"
                    placeholder="La password che usi già"
                    value={linkPassword}
                    onChange={(e) => setLinkPassword(e.target.value)}
                    required
                    className="w-full rounded-xl field-input px-4 min-h-[52px] py-3 text-sm font-medium"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={linkLoading}
                    className="flex-1 min-h-[48px] py-2.5 rounded-xl btn-brand font-semibold text-sm disabled:opacity-60"
                  >
                    {linkLoading ? 'Collegamento…' : 'Collega e accedi'}
                  </button>
                  <button
                    type="button"
                    disabled={linkLoading}
                    onClick={() => {
                      cancelPendingGoogleLink?.();
                      setLinkPassword('');
                      setError('');
                    }}
                    className="px-4 py-2.5 rounded-xl font-semibold text-sm text-[var(--ink-secondary)] bg-[var(--bg-card-solid)] border border-[var(--border-subtle)]"
                  >
                    Annulla
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEmail(pendingGoogleLink.email);
                    cancelPendingGoogleLink?.();
                    setLinkPassword('');
                    openResetMode();
                  }}
                  className="text-xs font-semibold text-[var(--brand-soft-text)] hover:underline"
                >
                  Non ricordo la password: invia email di recupero
                </button>
              </form>
            )}

            {/* Google Sign-In / Sign-Up CTA (available on both Accedi and Iscriviti) */}
            {mode !== 'reset' && (
              <div className="mb-4">
                <motion.button
                  type="button"
                  disabled={isBusy}
                  whileTap={{ scale: 0.98 }}
                  onClick={handleGoogleAuth}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-2.5 py-2.5 sm:py-3 px-4 rounded-xl sm:rounded-2xl bg-[var(--bg-card-solid)] hover:bg-[var(--bg-subtle)] text-[var(--ink-primary)] border border-[var(--border-input)] shadow-xs disabled:opacity-60 font-semibold text-sm sm:text-[15px] transition-colors"
                >
                  <GoogleLogo size={18} />
                  <span>
                    {googleLoading
                      ? 'Connessione con Google...'
                      : mode === 'register'
                      ? 'Iscriviti con Google'
                      : 'Continua con Google'}
                  </span>
                </motion.button>

                <div className="relative my-3.5 sm:my-4 flex items-center">
                  <div className="flex-1 border-t border-[var(--border-subtle)]" />
                  <span className="px-3 text-caption font-semibold text-[var(--ink-muted)]">
                    oppure con email
                  </span>
                  <div className="flex-1 border-t border-[var(--border-subtle)]" />
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3 sm:space-y-3.5">
              <AnimatePresence initial={false}>
                {mode === 'register' && (
                  <motion.div
                    key="nome-field"
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
                  >
                    <label htmlFor="auth-nome" className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
                      Nome e Cognome
                    </label>
                    <input
                      id="auth-nome"
                      type="text"
                      autoComplete="name"
                      placeholder="Es. Giulia Rossi"
                      value={nome}
                      onChange={(e) => setNome(e.target.value)}
                      required
                      className="w-full rounded-xl sm:rounded-2xl field-input px-4 min-h-[52px] py-3 sm:py-2.5 rounded-2xl text-sm sm:text-base font-medium"
                    />
                  </motion.div>
                )}
              </AnimatePresence>

              {mode === 'reset' && (
                <p className="text-xs text-[var(--ink-secondary)] leading-relaxed bg-[var(--bg-subtle)] rounded-xl p-3">
                  Inserisci la tua email reale registrata: ti manderemo subito il link per scegliere una nuova password.
                </p>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
                  Email
                </label>
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  autoCorrect="off"
                  placeholder="nome@gmail.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (resetSentTo) setResetSentTo('');
                  }}
                  onBlur={(e) => setEmail(e.target.value.trim().toLowerCase())}
                  required
                  className="w-full rounded-xl sm:rounded-2xl field-input px-4 min-h-[52px] py-3 sm:py-2.5 rounded-2xl text-sm sm:text-base font-medium"
                />
              </div>

              {mode !== 'reset' && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label htmlFor="auth-password" className="text-xs font-semibold text-[var(--ink-secondary)]">
                      Password
                    </label>
                    {mode === 'login' && (
                      <button
                        type="button"
                        onClick={openResetMode}
                        className="py-3.5 -my-3.5 text-caption sm:text-xs font-semibold text-[var(--brand-soft-text)] hover:underline underline-offset-2"
                      >
                        Password dimenticata?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      id="auth-password"
                      type={showPwd ? 'text' : 'password'}
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      placeholder="Minimo 6 caratteri"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      className="w-full rounded-xl sm:rounded-2xl field-input pl-4 pr-12 min-h-[52px] py-3 sm:py-2.5 text-sm sm:text-base font-medium"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPwd((v) => !v)}
                      aria-label={showPwd ? 'Nascondi password' : 'Mostra password'}
                      className="absolute right-1 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full flex items-center justify-center text-[var(--ink-secondary)] btn-press"
                    >
                      {showPwd ? <EyeOff size={17} strokeWidth={1.75} /> : <Eye size={17} strokeWidth={1.75} />}
                    </button>
                  </div>
                </div>
              )}

              {mode !== 'reset' && (
                <label className="flex items-center gap-2.5 min-h-[44px] -mt-1 mb-2 cursor-pointer select-none group">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={rememberMe}
                    onClick={() => setRememberMe((v) => !v)}
                    className={`w-6 h-6 rounded-md flex items-center justify-center transition-colors shrink-0 ${
                      rememberMe
                        ? 'bg-[var(--brand-fill)] text-white shadow-xs'
                        : 'bg-[var(--bg-input)] border border-[var(--border-input)] text-transparent'
                    }`}
                  >
                    <Check size={13} strokeWidth={3} />
                  </button>
                  <span className="text-xs font-medium text-[var(--ink-secondary)] group-hover:text-[var(--ink-primary)] transition-colors">
                    Ricordami su questo dispositivo
                  </span>
                </label>
              )}

              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  role="alert"
                  className="rounded-xl bg-[var(--danger-soft)] text-[var(--danger-text)] px-3 py-2 text-xs font-semibold leading-relaxed"
                >
                  {error}
                </motion.div>
              )}

              {mode === 'reset' && resetSentTo && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  role="status"
                  className="rounded-xl bg-[var(--ok-soft)] text-[var(--ok-text)] px-3 py-2.5 text-xs font-semibold leading-relaxed flex items-start gap-2"
                >
                  <MailCheck size={16} strokeWidth={2} className="shrink-0 mt-0.5" />
                  <span>
                    Link di recupero inviato a <strong>{resetSentTo}</strong>. Controlla anche la cartella Spam o Posta indesiderata.
                  </span>
                </motion.div>
              )}

              <motion.button
                type="submit"
                disabled={isBusy}
                whileTap={{ scale: 0.97 }}
                className="w-full min-h-[54px] inline-flex items-center justify-center gap-2 py-3 sm:py-3 px-4 rounded-2xl btn-brand disabled:opacity-60 font-semibold text-sm sm:text-base"
              >
                <span>
                  {loading
                    ? mode === 'reset'
                      ? 'Invio email...'
                      : mode === 'register'
                      ? 'Verifica email...'
                      : 'Attendere...'
                    : mode === 'reset'
                    ? 'Invia email di recupero'
                    : mode === 'register'
                    ? 'Crea account'
                    : 'Entra in libreria'}
                </span>
                {!loading && <ArrowRight size={16} strokeWidth={2} />}
              </motion.button>
              {mode !== 'reset' && (
                <p className="text-caption leading-relaxed text-center text-[var(--ink-muted)] pt-1">
                  Un solo account per email: con Google ti chiederemo anche una password, così
                  potrai accedere in entrambi i modi allo stesso profilo.
                </p>
              )}
            </form>
          </div>
        </div>

        {/* Installazione discreta PWA (rileva dispositivo e browser) */}
        {pwa?.canInstall && (
          <div className="mt-3 sm:mt-4 flex justify-center">
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={pwa.triggerInstall}
              className="inline-flex items-center gap-1.5 sm:gap-2 px-3.5 min-h-[44px] py-2 sm:px-4 rounded-full bg-[var(--bg-surface)]/85 backdrop-blur-md text-caption sm:text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] shadow-[var(--shadow-card)] transition-colors"
            >
              <Download size={14} strokeWidth={1.9} className="text-[var(--brand-soft-text)] shrink-0" aria-hidden="true" />
              <span>{pwa.installLabel || "Installa l'app"}</span>
            </motion.button>
          </div>
        )}
      </motion.div>
    </div>
  );
}
