import React, { useEffect, useState } from 'react';
import { CalendarDays, Minus, Plus, X, BookCheck } from 'lucide-react';
import { DAY_MS } from '../../lib/utils';

export function ApproveLoanModal({ request, onConfirm, onClose }) {
  const [days, setDays] = useState(45);
  const [submitting, setSubmitting] = useState(false);
  const isProroga = request?.tipo === 'proroga';

  useEffect(() => {
    if (request) {
      // Proroga: parte dai giorni richiesti dall'utente, non da 45.
      setDays(request.tipo === 'proroga' ? request.giorni_richiesti || 14 : 45);
      setSubmitting(false);
    }
  }, [request]);

  useEffect(() => {
    if (!request) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [request, onClose]);

  if (!request) return null;

  const numericDays = Math.max(1, Math.min(365, parseInt(days, 10) || (isProroga ? 14 : 45)));
  // Proroga: i giorni si aggiungono alla scadenza attuale (o a oggi se
  // già scaduto), come fa approvaPrestito: max(oggi, scadenza_attuale)+giorni.
  const baseMs = isProroga
    ? Math.max(Date.now(), Number(request.scadenza_attuale) || 0)
    : Date.now();
  const dueDate = new Intl.DateTimeFormat('it-IT', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(baseMs + numericDays * DAY_MS));

  const adjustDays = (delta) => {
    setDays((prev) => {
      const base = parseInt(prev, 10) || 45;
      return Math.max(1, Math.min(365, base + delta));
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onConfirm(request.id, numericDays);
      onClose();
    } catch {
      // Approvazione fallita (es. libro già prestato a un altro):
      // la modale resta aperta, l'errore lo mostra chi chiama.
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/55 backdrop-blur-[3px] modal-backdrop"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="approve-loan-title"
        onClick={(e) => e.stopPropagation()}
        className="bg-[var(--bg-card-solid)] text-[var(--ink-primary)] rounded-t-[22px] sm:rounded-3xl w-full max-w-md p-4 sm:p-6 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] sm:pb-6 shadow-[var(--shadow-modal)] modal-panel relative"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Chiudi"
          className="absolute top-3.5 right-3.5 sm:top-4 sm:right-4 w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center text-[var(--ink-secondary)] bg-[var(--bg-subtle)] btn-press"
        >
          <X size={17} strokeWidth={1.75} />
        </button>

        <div className="flex items-center gap-2.5 sm:gap-3 pr-8">
          <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-[var(--ok-soft)] text-[var(--ok-text)] flex items-center justify-center shrink-0">
            <BookCheck size={19} strokeWidth={1.8} />
          </div>
          <div className="min-w-0">
            <h2 id="approve-loan-title" className="font-display text-base sm:text-lg font-bold text-[var(--ink-primary)]">
              {isProroga ? 'Approva proroga' : 'Approva prestito'}
            </h2>
            <p className="text-xs text-[var(--ink-secondary)] truncate">
              {request.titolo} &middot; {request.richiedente}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="rounded-2xl bg-[var(--bg-subtle)] p-4 space-y-3.5">
            <label htmlFor="loan-days-input" className="block text-xs font-bold text-[var(--ink-secondary)] text-center">
              {isProroga
                ? `Quanti giorni di proroga? (richiesti: ${request.giorni_richiesti || 14})`
                : 'Quanti giorni effettivi di prestito?'}
            </label>

            <div className="flex items-center justify-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => adjustDays(-5)}
                className="px-2.5 py-2 rounded-xl bg-[var(--bg-card-solid)] text-[var(--ink-secondary)] text-xs font-bold shadow-xs btn-press"
              >
                -5
              </button>
              <button
                type="button"
                aria-label="Riduci di 1 giorno"
                onClick={() => adjustDays(-1)}
                className="w-9 h-9 rounded-xl bg-[var(--bg-card-solid)] text-[var(--ink-primary)] flex items-center justify-center shadow-xs btn-press"
              >
                <Minus size={15} />
              </button>
              <input
                id="loan-days-input"
                type="number"
                min="1"
                max="365"
                value={days}
                onChange={(e) => setDays(e.target.value)}
                className="w-20 rounded-xl field-input py-2 text-center text-lg font-extrabold tabular-nums"
              />
              <button
                type="button"
                aria-label="Aumenta di 1 giorno"
                onClick={() => adjustDays(1)}
                className="w-9 h-9 rounded-xl bg-[var(--bg-card-solid)] text-[var(--ink-primary)] flex items-center justify-center shadow-xs btn-press"
              >
                <Plus size={15} />
              </button>
              <button
                type="button"
                onClick={() => adjustDays(5)}
                className="px-2.5 py-2 rounded-xl bg-[var(--bg-card-solid)] text-[var(--ink-secondary)] text-xs font-bold shadow-xs btn-press"
              >
                +5
              </button>
            </div>

            <div className="flex items-center justify-center gap-1.5 pt-1">
              {[15, 30, 45, 60].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setDays(preset)}
                  className={`px-3 py-1 rounded-full text-xs font-bold tabular-nums btn-press ${
                    numericDays === preset
                      ? 'bg-[var(--brand-fill)] text-white'
                      : 'bg-[var(--bg-card-solid)] text-[var(--ink-secondary)]'
                  }`}
                >
                  {preset}g
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-center gap-2 text-xs font-semibold text-[var(--ink-secondary)] tabular-nums">
            <CalendarDays size={15} className="text-[var(--brand-soft-text)]" />
            <span>{isProroga ? 'Nuova scadenza' : 'Scadenza prevista'}: {dueDate}</span>
          </div>

          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl font-semibold text-sm text-[var(--ink-secondary)] bg-[var(--bg-subtle)] btn-press"
            >
              Annulla
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 py-2.5 rounded-xl font-semibold text-sm btn-brand disabled:opacity-60"
            >
              {submitting
                ? 'Approvazione...'
                : isProroga
                  ? `Conferma proroga (+${numericDays}g)`
                  : `Conferma (${numericDays}g)`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
