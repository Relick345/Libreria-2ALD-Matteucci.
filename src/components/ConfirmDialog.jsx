import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AlertTriangle, HelpCircle, X } from 'lucide-react';
import { useBackToClose } from '../hooks/useBackToClose';

const ConfirmContext = createContext(null);

export function ConfirmProvider({ children }) {
  const [dialog, setDialog] = useState(null);
  const [inputVal, setInputVal] = useState('');
  const resolverRef = useRef(null);
  const inputRef = useRef(null);

  const closeWith = useCallback((result) => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    setDialog(null);
    if (resolve) resolve(result);
  }, []);

  useBackToClose('conferma', Boolean(dialog), () => closeWith(dialog?.mode === 'prompt' ? null : false));

  const confirm = useCallback((opts) => {
    const config = typeof opts === 'string' ? { title: opts } : opts;
    return new Promise((resolve) => {
      resolverRef.current = resolve;
      setDialog({
        mode: 'confirm',
        title: config.title || 'Conferma azione',
        message: config.message || '',
        confirmLabel: config.confirmLabel || 'Conferma',
        cancelLabel: config.cancelLabel || 'Annulla',
        tone: config.tone || 'primary',
      });
    });
  }, []);

  const prompt = useCallback((opts) => {
    const config = typeof opts === 'string' ? { title: opts } : opts;
    setInputVal(config.defaultValue ?? '');
    return new Promise((resolve) => {
      resolverRef.current = resolve;
      setDialog({
        mode: 'prompt',
        title: config.title || 'Inserisci valore',
        message: config.message || '',
        placeholder: config.placeholder || '',
        inputType: config.inputType || 'text',
        confirmLabel: config.confirmLabel || 'Salva',
        cancelLabel: config.cancelLabel || 'Annulla',
      });
    });
  }, []);

  useEffect(() => {
    if (!dialog) return;
    if (dialog.mode === 'prompt') {
      const t = setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 40);
      return () => clearTimeout(t);
    }
  }, [dialog]);

  useEffect(() => {
    if (!dialog) return;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        closeWith(dialog.mode === 'prompt' ? null : false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dialog, closeWith]);

  return (
    <ConfirmContext.Provider value={{ confirm, prompt }}>
      {children}
      {dialog && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/55 backdrop-blur-[3px] modal-backdrop"
          onClick={() => closeWith(dialog.mode === 'prompt' ? null : false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="dialog-title"
            onClick={(e) => e.stopPropagation()}
            className="bg-[var(--bg-card-solid)] text-[var(--ink-primary)] rounded-3xl w-full max-w-md p-6 shadow-[var(--shadow-modal)] modal-panel relative"
          >
            <button
              type="button"
              onClick={() => closeWith(dialog.mode === 'prompt' ? null : false)}
              aria-label="Chiudi"
              className="absolute top-4 right-4 w-9 h-9 rounded-full bg-[var(--bg-subtle)] text-[var(--ink-secondary)] flex items-center justify-center btn-press"
            >
              <X size={18} strokeWidth={1.75} />
            </button>

            <div className="flex items-start gap-3.5 pr-8">
              <div
                className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                  dialog.tone === 'danger'
                    ? 'bg-[var(--danger-soft)] text-[var(--danger-text)]'
                    : 'bg-[var(--brand-soft)] text-[var(--brand-soft-text)]'
                }`}
              >
                {dialog.tone === 'danger' ? (
                  <AlertTriangle size={20} strokeWidth={1.75} />
                ) : (
                  <HelpCircle size={20} strokeWidth={1.75} />
                )}
              </div>
              <div className="min-w-0">
                <h3 id="dialog-title" className="font-display text-lg font-bold text-[var(--ink-primary)] leading-snug">
                  {dialog.title}
                </h3>
                {dialog.message && (
                  <p className="mt-1.5 text-sm text-[var(--ink-secondary)] text-pretty leading-relaxed whitespace-pre-line">
                    {dialog.message}
                  </p>
                )}
              </div>
            </div>

            {dialog.mode === 'prompt' ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  closeWith(inputVal);
                }}
                className="mt-5"
              >
                <input
                  ref={inputRef}
                  type={dialog.inputType}
                  value={inputVal}
                  onChange={(e) => setInputVal(e.target.value)}
                  placeholder={dialog.placeholder}
                  className="w-full rounded-xl field-input px-3.5 py-2.5 text-base font-medium"
                />
                <div className="mt-5 flex gap-2.5 justify-end">
                  <button
                    type="button"
                    onClick={() => closeWith(null)}
                    className="px-4 py-2.5 rounded-xl font-semibold text-sm text-[var(--ink-secondary)] bg-[var(--bg-subtle)] btn-press"
                  >
                    {dialog.cancelLabel}
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2.5 rounded-xl font-semibold text-sm btn-brand"
                  >
                    {dialog.confirmLabel}
                  </button>
                </div>
              </form>
            ) : (
              <div className="mt-6 flex gap-2.5 justify-end">
                <button
                  type="button"
                  onClick={() => closeWith(false)}
                  className="px-4 py-2.5 rounded-xl font-semibold text-sm text-[var(--ink-secondary)] bg-[var(--bg-subtle)] btn-press"
                >
                  {dialog.cancelLabel}
                </button>
                <button
                  type="button"
                  onClick={() => closeWith(true)}
                  className={`px-4 py-2.5 rounded-xl font-semibold text-sm text-white btn-press ${
                    dialog.tone === 'danger'
                      ? 'bg-[#DC2626] hover:bg-[#B91C1C]'
                      : 'btn-brand'
                  }`}
                >
                  {dialog.confirmLabel}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error('useConfirm deve essere usato dentro ConfirmProvider');
  return ctx;
}
