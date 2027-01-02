import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowRight, Eye, EyeOff, Mail, RefreshCw } from 'lucide-react';
import { useLibrary, VERIFY_RESEND_MS } from '../hooks/useLibrary';
import { applyActionCode, auth, confirmPasswordReset, verifyPasswordResetCode } from '../lib/firebase';
import { LoanStamp } from './Book3D';
import { PasswordField } from './PasswordSetup';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Casella di posta da aprire, se la riconosciamo dall'indirizzo. */
function mailboxOf(email) {
  const domain = (email.split('@')[1] || '').toLowerCase();
  if (/^(gmail|googlemail)\.com$/.test(domain)) return { nome: 'Gmail', url: 'https://mail.google.com/mail/' };
  if (/^(outlook|hotmail|live|msn)\./.test(domain)) return { nome: 'Outlook', url: 'https://outlook.live.com/mail/' };
  if (/^(libero|inwind|iol|blu)\.it$/.test(domain)) return { nome: 'Libero Mail', url: 'https://mail.libero.it/' };
  if (/^(yahoo|ymail)\./.test(domain)) return { nome: 'Yahoo Mail', url: 'https://mail.yahoo.com/' };
  if (/^(icloud|me|mac)\.com$/.test(domain)) return { nome: 'iCloud Mail', url: 'https://www.icloud.com/mail/' };
  return null;
}

/** Stesso sfondo e riquadro della schermata di accesso. */
function Frame({ title, children }) {
  const headingRef = useRef(null);
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    headingRef.current?.focus({ preventScroll: true });
  }, []);
  return (
    <main className="relative min-h-[100dvh] flex flex-col items-center justify-center px-3.5 sm:px-4 py-4 sm:py-8 pt-safe pb-safe overflow-hidden">
      <div className="ambient-bg-canvas" aria-hidden="true" />
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.23, 1, 0.32, 1] }}
        className="relative z-10 w-full max-w-[400px] sm:max-w-[430px] surface-card p-5 sm:p-7"
      >
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[var(--ink-primary)] text-balance outline-none"
        >
          {title}
        </h1>
        {children}
      </motion.div>
    </main>
  );
}

/** Tessera della biblioteca: in attesa, poi timbrata. */
function LibraryCard({ nome, email, stamped }) {
  return (
    <div className="reader-card" data-stamped={stamped || undefined}>
      <div className="reader-card-head">
        <span>Tessera lettore</span>
        <span>2ALD</span>
      </div>
      <div className="p-3.5">
        <p className="font-display font-bold text-base text-[var(--ink-primary)] truncate">{nome || 'Nuovo lettore'}</p>
        <p className="text-caption text-[var(--ink-secondary)] truncate">{email}</p>
        <div className="reader-card-bars" aria-hidden="true" />
      </div>
      {stamped && <LoanStamp fresh label="Confermata" className="reader-card-stamp" />}
    </div>
  );
}

function Warning({ children }) {
  return (
    <p
      role="alert"
      className="mb-3 rounded-xl bg-[var(--warn-soft)] text-[var(--warn-text)] px-3 py-2.5 text-xs font-semibold leading-relaxed"
    >
      {children}
    </p>
  );
}

const primaryButton =
  'w-full min-h-[50px] inline-flex items-center justify-center gap-2 rounded-xl btn-brand font-semibold text-sm btn-press disabled:opacity-60';
const secondaryButton =
  'w-full min-h-[50px] inline-flex items-center justify-center gap-2 rounded-xl font-semibold text-sm btn-press disabled:opacity-60 bg-[var(--bg-card-solid)] text-[var(--ink-primary)] border border-[var(--border-input)]';

/**
 * Chi aveva gia' un account: prima di scrivergli si chiede se l'email e'
 * giusta. Qualcuno si era iscritto con un indirizzo inventato.
 */
function ExistingAccount({ onSend, onChange }) {
  const { pendingVerification, logout } = useLibrary();
  const { email, nome, sendError } = pendingVerification;
  const [sending, setSending] = useState(false);
  return (
    <Frame title="Il tuo account c’è già">
      <p className="text-sm text-[var(--ink-secondary)] leading-relaxed mt-1 mb-4">
        Novità: ora ogni lettore conferma la sua email. Si fa una volta sola, e i tuoi prestiti e le tue recensioni
        restano al loro posto.
      </p>
      <LibraryCard nome={nome} email={email} />
      <p className="text-sm text-[var(--ink-primary)] leading-relaxed my-4">
        Ti mandiamo un’email a <strong className="break-words">{email}</strong>. È giusta?
      </p>
      {sendError && <Warning>{sendError}</Warning>}
      <div className="grid gap-2.5">
        <button
          type="button"
          disabled={sending}
          onClick={async () => {
            setSending(true);
            try {
              await onSend();
            } finally {
              setSending(false);
            }
          }}
          className={primaryButton}
        >
          <Mail size={17} strokeWidth={2} aria-hidden="true" />
          {sending ? 'Invio…' : 'Sì, mandami l’email'}
        </button>
        <button type="button" onClick={onChange} className={secondaryButton}>
          No, cambia email
        </button>
      </div>
      <button
        type="button"
        onClick={logout}
        className="mt-2 w-full min-h-[44px] text-xs font-semibold text-[var(--ink-secondary)]"
      >
        Esci
      </button>
    </Frame>
  );
}

/** Cambia l'email dell'account: stessa persona, stesso profilo. */
function ChangeEmail({ initialEmail, onDone }) {
  const { pendingVerification, changeAccountEmail } = useLibrary();
  const [password, setPassword] = useState('');
  const [email, setEmail] = useState(initialEmail);
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await changeAccountEmail(password, email);
      onDone();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  return (
    <Frame title="Cambia l’email dell’account">
      <p className="text-sm text-[var(--ink-secondary)] leading-relaxed mt-1 mb-4">
        Ora è <strong className="text-[var(--ink-primary)] break-words">{pendingVerification.emailAttuale}</strong>. Il
        profilo resta lo stesso: cambia solo l’indirizzo.
      </p>
      <form onSubmit={submit} className="space-y-3">
        <input type="email" value={pendingVerification.emailAttuale} autoComplete="username" readOnly hidden />
        <PasswordField
          id="change-password"
          label="La tua password"
          hint="Quella con cui entri di solito. Se non la ricordi, chiedi a chi gestisce la libreria."
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          show={show}
          onToggleShow={() => setShow((v) => !v)}
        />
        <div>
          <label htmlFor="change-email" className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
            Nuova email
          </label>
          <input
            id="change-email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="nome@gmail.com"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-xl field-input px-4 min-h-[52px] py-3 text-base font-medium"
          />
        </div>
        {error && <Warning>{error}</Warning>}
        <button type="submit" disabled={saving} className={primaryButton}>
          {saving ? 'Un attimo…' : 'Conferma e manda l’email'}
        </button>
        <button type="button" disabled={saving} onClick={onDone} className={secondaryButton}>
          Torna indietro
        </button>
      </form>
    </Frame>
  );
}

/** Conferma dell'email: schermata giusta per chi e' nuovo e chi c'era gia'. */
export function VerifyEmailScreen() {
  const { pendingVerification, resendPendingVerification } = useLibrary();
  const { esistente, sentAt, email, emailAttuale, serveLaPassword } = pendingVerification;
  // null = decide serveLaPassword; poi comanda chi tocca i tasti.
  const [changing, setChanging] = useState(null);

  if (changing ?? serveLaPassword) {
    return (
      <ChangeEmail
        key="change"
        initialEmail={email !== emailAttuale ? email : ''}
        onDone={() => setChanging(false)}
      />
    );
  }
  if (esistente && !sentAt) {
    return <ExistingAccount onSend={resendPendingVerification} onChange={() => setChanging(true)} />;
  }
  return <WaitForLink key={email} onChange={() => setChanging(true)} />;
}

function WaitForLink({ onChange }) {
  const { pendingVerification, checkEmailVerified, enterVerified, resendPendingVerification, changePendingEmail } =
    useLibrary();
  const { email, emailAttuale, nome, esistente, sentAt, sendError } = pendingVerification;
  const reduce = useReducedMotion();
  const [confirmed, setConfirmed] = useState(false);
  const [checking, setChecking] = useState(false);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState('');
  const [now, setNow] = useState(Date.now());
  const busyRef = useRef(false);
  const actionsRef = useRef({});
  actionsRef.current = { checkEmailVerified, enterVerified };

  const check = useCallback(
    async (manual) => {
      if (busyRef.current) return;
      busyRef.current = true;
      if (manual) {
        setChecking(true);
        setNotice('');
      }
      try {
        // Un attimo di attesa anche se la risposta e' subito pronta:
        // senza, il tocco sembra non aver fatto nulla.
        const [ok] = await Promise.all([actionsRef.current.checkEmailVerified(), wait(manual ? 500 : 0)]);
        if (ok) {
          setConfirmed(true);
          await wait(reduce ? 500 : 1300);
          await actionsRef.current.enterVerified();
        } else if (manual) {
          setNotice('Non risulta ancora confermata. Apri l’email, premi il link e riprova.');
        }
      } catch (err) {
        if (manual) setNotice(err.message);
      } finally {
        busyRef.current = false;
        setChecking(false);
      }
    },
    [reduce]
  );

  // Controllo automatico: quando si torna sulla pagina e ogni pochi
  // secondi finche' e' aperta (piu' di rado dopo cinque minuti).
  useEffect(() => {
    const startedAt = Date.now();
    let timer;
    const visible = () => document.visibilityState === 'visible';
    const loop = () => {
      timer = setTimeout(() => {
        if (visible()) check(false);
        loop();
      }, Date.now() - startedAt < 5 * 60_000 ? 4_000 : 20_000);
    };
    const onBack = () => visible() && check(false);
    check(false);
    loop();
    document.addEventListener('visibilitychange', onBack);
    window.addEventListener('focus', onBack);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onBack);
      window.removeEventListener('focus', onBack);
    };
  }, [check]);

  const secondsLeft = Math.max(0, Math.ceil((sentAt + VERIFY_RESEND_MS - now) / 1000));
  useEffect(() => {
    if (secondsLeft === 0) return undefined;
    const id = setTimeout(() => setNow(Date.now()), 1000);
    return () => clearTimeout(id);
  }, [secondsLeft, now]);
  useEffect(() => setNow(Date.now()), [sentAt]);

  const resend = async () => {
    setSending(true);
    setNotice('');
    try {
      await resendPendingVerification();
    } finally {
      setSending(false);
    }
  };

  const mailbox = mailboxOf(email);
  const message = notice || sendError;

  return (
    <Frame title={confirmed ? 'Email confermata!' : 'Conferma la tua email'}>
      <p className="text-sm text-[var(--ink-secondary)] leading-relaxed mt-1 mb-4" role="status">
        {confirmed
          ? 'La tua tessera è pronta. Ti portiamo in libreria.'
          : esistente
            ? 'Ti abbiamo scritto. Appena apri il link rientri nel tuo account.'
            : 'Il tuo account parte appena confermi che questa email è tua.'}
      </p>

      <LibraryCard nome={nome} email={email} stamped={confirmed} />

      {!confirmed && (
        <>
          <ol className="verify-steps">
            <li>
              <span>
                Apri la tua posta e cerca l’email di <strong>Libreria Di Classe</strong>.
                {email === emailAttuale && (
                  <span className="block text-caption text-[var(--ink-muted)] break-words">
                    Oggetto: «Verifica il tuo indirizzo email…»
                  </span>
                )}
              </span>
            </li>
            <li>
              <span>
                Non la vedi? Guarda in <strong>Spam</strong> o Posta indesiderata.
              </span>
            </li>
            <li>
              <span>Premi il link, poi torna qui: entri da solo.</span>
            </li>
          </ol>

          {message && <Warning>{message}</Warning>}

          <div className="grid gap-2.5">
            {mailbox && (
              <a
                href={mailbox.url}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[50px] inline-flex items-center justify-center gap-2 rounded-xl btn-brand font-semibold text-sm btn-press"
              >
                <Mail size={17} strokeWidth={2} aria-hidden="true" />
                Apri {mailbox.nome}
              </a>
            )}
            <button
              type="button"
              onClick={() => check(true)}
              disabled={checking}
              className={`w-full min-h-[50px] inline-flex items-center justify-center gap-2 rounded-xl font-semibold text-sm btn-press disabled:opacity-70 ${
                mailbox
                  ? 'bg-[var(--bg-card-solid)] text-[var(--ink-primary)] border border-[var(--border-input)]'
                  : 'btn-brand'
              }`}
            >
              <RefreshCw
                size={16}
                strokeWidth={2}
                aria-hidden="true"
                className={checking ? 'animate-spin motion-reduce:animate-none' : ''}
              />
              {checking ? 'Controllo…' : 'Ho confermato, ricarica'}
            </button>
          </div>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3">
            <button
              type="button"
              onClick={resend}
              disabled={sending || secondsLeft > 0}
              className="min-h-[44px] text-xs font-semibold text-[var(--brand-soft-text)] disabled:text-[var(--ink-muted)] tabular-nums"
            >
              {sending ? 'Invio…' : secondsLeft > 0 ? `Rimanda tra ${secondsLeft} s` : 'Rimanda l’email'}
            </button>
            <button
              type="button"
              onClick={esistente ? onChange : changePendingEmail}
              className="min-h-[44px] text-xs font-semibold text-[var(--ink-secondary)]"
            >
              {esistente ? 'Cambia email' : 'Ho sbagliato email'}
            </button>
          </div>
        </>
      )}
    </Frame>
  );
}

/* ---- Link delle email aperti direttamente qui ----
   Si attiva solo se in Firebase (Authentication > Modelli) l'URL di
   azione punta al sito; altrimenti il link passa dalla pagina di
   Firebase, che ha il tasto "Continua". */

const ACTION_MODES = ['verifyEmail', 'resetPassword', 'recoverEmail', 'verifyAndChangeEmail'];

/** Legge il codice e lo toglie subito dall'indirizzo e dalla cronologia. */
export function takeEmailAction() {
  const params = new URLSearchParams(window.location.search);
  const mode = params.get('mode');
  const code = params.get('oobCode');
  const returned = params.has('confermata') ? 'confermata' : params.has('reimpostata') ? 'reimpostata' : null;
  const isAction = ACTION_MODES.includes(mode) && /^[\w-]{10,400}$/.test(code || '');
  if (!isAction && !returned) return null;
  ['mode', 'oobCode', 'apiKey', 'lang', 'continueUrl', 'tenantId', 'confermata', 'reimpostata'].forEach((k) =>
    params.delete(k)
  );
  const query = params.toString();
  window.history.replaceState(window.history.state, '', `${window.location.pathname}${query ? `?${query}` : ''}`);
  return isAction ? { mode, code } : { returned };
}

function actionError(err) {
  if (err.code === 'auth/expired-action-code') return 'Questo link è scaduto. Chiedine uno nuovo dal sito.';
  if (err.code === 'auth/invalid-action-code') {
    return 'Questo link è già stato usato o non vale più. Se hai già confermato, entra normalmente.';
  }
  if (err.code === 'auth/weak-password') return 'La password deve avere almeno 6 caratteri.';
  if (err.code === 'auth/network-request-failed') return 'Connessione assente o lenta: riprova.';
  return 'Operazione non riuscita. Chiedi un link nuovo e riprova.';
}

export function EmailActionScreen({ action, onDone }) {
  const isReset = action.mode === 'resetPassword';
  const [state, setState] = useState('loading'); // loading | form | done | error
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) return; // il codice vale una volta sola
    startedRef.current = true;
    (async () => {
      try {
        if (isReset) {
          setEmail(await verifyPasswordResetCode(auth, action.code));
          setState('form');
        } else {
          await applyActionCode(auth, action.code);
          setState('done');
        }
      } catch (err) {
        setError(actionError(err));
        setState('error');
      }
    })();
  }, [action, isReset]);

  const savePassword = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await confirmPasswordReset(auth, action.code, password);
      setState('done');
    } catch (err) {
      setError(actionError(err));
    } finally {
      setSaving(false);
    }
  };

  const title =
    state === 'loading'
      ? 'Un attimo…'
      : state === 'form'
        ? 'Scegli una nuova password'
        : state === 'error'
          ? 'Il link non funziona'
          : isReset
            ? 'Password cambiata'
            : 'Email confermata!';

  return (
    <Frame key={state} title={title}>
      {state === 'loading' && <div className="skeleton h-24 rounded-2xl mt-4" role="status" aria-label="Controllo del link" />}

      {state === 'form' && (
        <form onSubmit={savePassword} className="mt-1 space-y-3">
          <p className="text-sm text-[var(--ink-secondary)] break-words">
            Per l’account <strong className="text-[var(--ink-primary)]">{email}</strong>
          </p>
          <input type="email" value={email} autoComplete="username" readOnly hidden />
          <label htmlFor="new-password" className="block text-xs font-semibold text-[var(--ink-secondary)]">
            Nuova password
          </label>
          <div className="relative">
            <input
              id="new-password"
              type={showPwd ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Minimo 6 caratteri"
              minLength={6}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl field-input pl-4 pr-12 min-h-[52px] py-3 text-sm font-medium"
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
          {error && (
            <p role="alert" className="rounded-xl bg-[var(--danger-soft)] text-[var(--danger-text)] px-3 py-2.5 text-xs font-semibold">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[50px] rounded-xl btn-brand font-semibold text-sm btn-press disabled:opacity-60"
          >
            {saving ? 'Salvataggio…' : 'Salva password'}
          </button>
        </form>
      )}

      {(state === 'done' || state === 'error') && (
        <>
          <p role="status" className="text-sm text-[var(--ink-secondary)] leading-relaxed mt-1 mb-4">
            {state === 'error'
              ? error
              : isReset
                ? 'Ora puoi entrare con la tua email e la password nuova.'
                : 'Puoi entrare qui, oppure tornare dove ti stavi iscrivendo.'}
          </p>
          <button
            type="button"
            onClick={onDone}
            className="w-full min-h-[50px] inline-flex items-center justify-center gap-2 rounded-xl btn-brand font-semibold text-sm btn-press"
          >
            {state === 'error' ? 'Vai al sito' : 'Entra in libreria'}
            <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
          </button>
        </>
      )}
    </Frame>
  );
}
