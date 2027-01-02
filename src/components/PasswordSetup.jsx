import React, { useEffect, useId, useRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

/** Campo password con il tasto per rileggerla. */
export function PasswordField({ id, label, show, onToggleShow, hint, ...input }) {
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={show ? 'text' : 'password'}
          required
          aria-describedby={hint ? `${id}-hint` : undefined}
          className={`w-full rounded-xl field-input pl-4 min-h-[52px] py-3 text-base font-medium ${onToggleShow ? 'pr-12' : 'pr-4'}`}
          {...input}
        />
        {onToggleShow && (
          <button
            type="button"
            onClick={onToggleShow}
            aria-label={show ? 'Nascondi password' : 'Mostra password'}
            className="absolute right-1 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full flex items-center justify-center text-[var(--ink-secondary)] btn-press"
          >
            {show ? <EyeOff size={17} strokeWidth={1.75} /> : <Eye size={17} strokeWidth={1.75} />}
          </button>
        )}
      </div>
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-caption text-[var(--ink-muted)]">
          {hint}
        </p>
      )}
    </div>
  );
}

/* Testi diversi per chi si iscrive ora, chi c'era gia' (per lui e' una
   novita'), chi la aggiunge dal profilo e chi l'ha persa. */
function copyFor({ required, lost, chiesta }) {
  if (lost) {
    return {
      title: 'Rimetti la tua password',
      text: 'Entrando con Google la vecchia password è stata tolta, perché quell’email non era mai stata confermata. Può essere la stessa di prima.',
    };
  }
  if (required) {
    return {
      title: 'Scegli anche una password',
      text: 'Ultimo passo. Così entri nello stesso account con Google oppure con email e password.',
    };
  }
  if (chiesta) {
    return {
      title: 'Aggiungi una password',
      text: 'Poi entri come preferisci: con Google oppure con email e password.',
    };
  }
  return {
    title: 'Novità: aggiungi una password',
    text: 'L’email non la devi confermare: entrando con Google l’hai già fatto. Scegli una password e potrai entrare sia con Google sia con email e password.',
  };
}

/**
 * Password per chi entra con Google. Sta sopra l'app, nel Provider: la
 * schermata di accesso a questo punto non c'e' piu'. La password va solo
 * a Firebase e non viene mai salvata.
 */
export function PasswordSetup({ email, required, lost, chiesta, onSubmit, onGoogle, onLater, onLogout }) {
  const id = useId();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [needsGoogle, setNeedsGoogle] = useState(false);
  const panelRef = useRef(null);
  const { title, text } = copyFor({ required, lost, chiesta });

  useEffect(() => {
    const before = document.activeElement;
    panelRef.current?.focus({ preventScroll: true });
    return () => before?.focus?.({ preventScroll: true });
  }, []);

  const save = async () => {
    setError('');
    if (password.length < 6) return setError('La password deve avere almeno 6 caratteri.');
    if (password !== confirm) return setError('Le due password non coincidono: ricontrollale.');
    setBusy(true);
    try {
      await onSubmit(password);
    } catch (err) {
      setNeedsGoogle(err.code === 'libreria/serve-google');
      setError(err.message || 'Impossibile impostare la password ora.');
    } finally {
      setBusy(false);
    }
    return undefined;
  };

  const confirmThenSave = async () => {
    setBusy(true);
    try {
      await onGoogle();
    } catch (err) {
      setError(err.message);
      setBusy(false);
      return;
    }
    setNeedsGoogle(false);
    await save();
  };

  const onKeyDown = (e) => {
    if (e.key === 'Escape' && !required && !busy) onLater();
    if (e.key !== 'Tab') return;
    const items = [...panelRef.current.querySelectorAll('input, button:not(:disabled)')];
    const edge = e.shiftKey ? items[0] : items.at(-1);
    if (document.activeElement === edge || document.activeElement === panelRef.current) {
      e.preventDefault();
      (e.shiftKey ? items.at(-1) : items[0])?.focus();
    }
  };

  return (
    <div className="fixed inset-0 z-[130] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/55 backdrop-blur-[3px] modal-backdrop">
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-text`}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        className="bg-[var(--bg-card-solid)] text-[var(--ink-primary)] rounded-t-[22px] sm:rounded-3xl w-full max-w-md max-h-[94dvh] overflow-y-auto p-5 sm:p-6 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] sm:pb-6 shadow-[var(--shadow-modal)] modal-panel outline-none"
      >
        <h2 id={`${id}-title`} className="font-display text-xl font-bold text-balance">
          {title}
        </h2>
        <p id={`${id}-text`} className="text-sm text-[var(--ink-secondary)] mt-1.5 leading-relaxed">
          {text}
        </p>
        <p className="text-sm text-[var(--ink-secondary)] mt-2 break-words">
          Il tuo account: <strong className="text-[var(--ink-primary)]">{email}</strong>
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
          className="mt-4 space-y-3"
        >
          <input type="email" value={email || ''} autoComplete="username" readOnly hidden />
          <PasswordField
            id={`${id}-password`}
            label="Password"
            placeholder="Almeno 6 caratteri"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            show={show}
            onToggleShow={() => setShow((v) => !v)}
          />
          <PasswordField
            id={`${id}-confirm`}
            label="Ripeti la password"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            show={show}
          />
          {error && (
            <p
              role="alert"
              className={`rounded-xl px-3 py-2.5 text-xs font-semibold leading-relaxed ${
                needsGoogle
                  ? 'bg-[var(--warn-soft)] text-[var(--warn-text)]'
                  : 'bg-[var(--danger-soft)] text-[var(--danger-text)]'
              }`}
            >
              {error}
            </p>
          )}
          {needsGoogle ? (
            <button
              type="button"
              disabled={busy}
              onClick={confirmThenSave}
              className="w-full min-h-[52px] rounded-2xl btn-brand font-semibold text-sm btn-press disabled:opacity-60"
            >
              {busy ? 'Un attimo…' : 'Conferma con Google'}
            </button>
          ) : (
            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[52px] rounded-2xl btn-brand font-semibold text-sm btn-press disabled:opacity-60"
            >
              {busy ? 'Salvataggio…' : 'Salva la password'}
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={required ? onLogout : onLater}
            className="w-full min-h-[44px] text-sm font-semibold text-[var(--ink-secondary)]"
          >
            {required ? 'Esci senza completare' : chiesta ? 'Annulla' : 'Più tardi'}
          </button>
        </form>
      </div>
    </div>
  );
}
