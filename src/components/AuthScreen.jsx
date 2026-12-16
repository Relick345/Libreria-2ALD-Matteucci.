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
} from 'lucide-react';
import { useLibrary } from '../hooks/useLibrary';
import { useTheme } from '../hooks/useTheme';

export function AuthScreen({ pwa }) {
  const { login, register, resetPassword } = useLibrary();
  const { resolvedTheme, toggleQuickTheme } = useTheme();
  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'reset'
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState('');
  const [resetSentTo, setResetSentTo] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'reset') {
        const sentTo = await resetPassword(email);
        setResetSentTo(sentTo || email.trim());
      } else if (mode === 'register') {
        await register(nome, email, password);
      } else {
        await login(email, password);
      }
    } catch (err) {
      setError(err.message || 'Controlla i dati inseriti e riprova.');
    } finally {
      setLoading(false);
    }
  };

  const openResetMode = () => {
    setError('');
    setResetSentTo('');
    setMode('reset');
  };

  return (
    <div className="relative min-h-[100dvh] flex flex-col items-center justify-center px-3.5 sm:px-4 py-5 sm:py-8 pt-safe pb-safe overflow-hidden">
      <div className="ambient-bg-canvas" aria-hidden="true" />

      {/* Quick Theme Switcher top-right */}
      <button
        type="button"
        onClick={toggleQuickTheme}
        aria-label={resolvedTheme === 'dark' ? 'Passa al tema chiaro' : 'Passa al tema scuro'}
        className="fixed top-[max(0.75rem,env(safe-area-inset-top,0px))] right-3.5 sm:right-4 z-20 w-9 h-9 sm:w-10 sm:h-10 rounded-full surface-card flex items-center justify-center text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] btn-press overflow-hidden"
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
        className="relative z-10 w-full max-w-[400px] sm:max-w-[420px] lg:max-w-[860px]"
      >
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
                La libreria condivisa della classe, sempre con te: scopri i libri portati dai compagni, prenota in un clic e lascia la tua opinione.
              </p>

              <div className="space-y-3.5 pt-1">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-xl bg-[var(--bg-card-solid)] text-[var(--brand-soft-text)] flex items-center justify-center shrink-0 shadow-xs">
                    <BookOpen size={16} strokeWidth={1.85} />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[var(--ink-primary)]">Catalogo aggiornato in tempo reale</p>
                    <p className="text-[11px] text-[var(--ink-secondary)] leading-relaxed">
                      Vedi subito quali titoli sono disponibili o già in lettura.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-xl bg-[var(--bg-card-solid)] text-[var(--brand-soft-text)] flex items-center justify-center shrink-0 shadow-xs">
                    <Clock size={16} strokeWidth={1.85} />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[var(--ink-primary)]">Prestiti sotto controllo</p>
                    <p className="text-[11px] text-[var(--ink-secondary)] leading-relaxed">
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
                    <p className="text-[11px] text-[var(--ink-secondary)] leading-relaxed">
                      Commenta i libri letti insieme ai compagni e vota i migliori.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <p className="text-[11px] font-medium text-[var(--ink-muted)] pt-6 border-t border-[var(--border-subtle)]">
              Accesso riservato con email reale verificata.
            </p>
          </aside>

          {/* Form Panel */}
          <div className="lg:col-span-7 p-5 sm:p-8 flex flex-col justify-center">
            {/* Compact Header (shown on mobile/tablet; crisp section title on PC) */}
            <div className="flex items-center gap-3 sm:gap-4 mb-4 sm:mb-6 lg:hidden">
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
                  : 'Registrati con la tua email per iniziare a prendere libri'}
              </p>
            </div>

          {mode !== 'reset' ? (
            <div className="grid grid-cols-2 p-1 rounded-xl sm:rounded-2xl bg-[var(--bg-subtle)] mb-4 sm:mb-6 relative">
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
                    className={`relative z-10 py-2 sm:py-2.5 rounded-lg sm:rounded-xl text-xs sm:text-sm font-semibold transition-colors btn-press ${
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
                    {item === 'login' ? 'Accedi' : 'Registrati'}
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

          <form onSubmit={handleSubmit} className="space-y-3 sm:space-y-4">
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
                    className="w-full rounded-xl sm:rounded-2xl field-input px-3.5 py-2 sm:py-2.5 text-sm sm:text-base font-medium"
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
                required
                className="w-full rounded-xl sm:rounded-2xl field-input px-3.5 py-2 sm:py-2.5 text-sm sm:text-base font-medium"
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
                      className="text-[11px] sm:text-xs font-semibold text-[var(--brand-soft-text)] hover:underline underline-offset-2"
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
                    className="w-full rounded-xl sm:rounded-2xl field-input pl-3.5 pr-11 py-2 sm:py-2.5 text-sm sm:text-base font-medium"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd((v) => !v)}
                    aria-label={showPwd ? 'Nascondi password' : 'Mostra password'}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center text-[var(--ink-secondary)]"
                  >
                    {showPwd ? <EyeOff size={17} strokeWidth={1.75} /> : <Eye size={17} strokeWidth={1.75} />}
                  </button>
                </div>
              </div>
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
              disabled={loading}
              whileTap={{ scale: 0.97 }}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 sm:py-3 px-4 rounded-xl sm:rounded-2xl btn-brand disabled:opacity-60 font-semibold text-sm sm:text-base"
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
              className="inline-flex items-center gap-1.5 sm:gap-2 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-full bg-[var(--bg-surface)]/85 backdrop-blur-md text-[11.5px] sm:text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] shadow-[var(--shadow-card)] transition-colors"
            >
              {pwa.canPromptNative && (
                <span aria-hidden="true" className="w-2 h-2 rounded-full bg-[#10B981] shrink-0" />
              )}
              <Download size={13} strokeWidth={1.9} className="text-[var(--brand-soft-text)] shrink-0" />
              <span>{pwa.canPromptNative ? "Installa l'app" : 'Aggiungi alla Home'}</span>
              <span className="px-2 py-0.5 rounded-full bg-[var(--brand-soft)] text-[var(--brand-soft-text)] text-[10px] font-bold">
                {pwa.deviceInfo?.osLabel} · {pwa.deviceInfo?.browserLabel}
              </span>
            </motion.button>
          </div>
        )}
      </motion.div>
    </div>
  );
}
