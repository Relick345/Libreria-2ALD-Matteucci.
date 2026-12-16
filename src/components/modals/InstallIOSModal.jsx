import React, { useEffect } from 'react';
import { Share, PlusSquare, CheckCircle2, X, Smartphone } from 'lucide-react';

export function InstallIOSModal({ open, onClose }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const steps = [
    {
      icon: Share,
      title: '1. Tocca Condividi in Safari',
      desc: 'Premi il pulsante Condividi nella barra in basso (o in alto su iPad). Assicurati di usare Safari e non un browser interno.',
    },
    {
      icon: PlusSquare,
      title: '2. Scegli "Aggiungi alla schermata Home"',
      desc: 'Scorri il menu verso il basso finché non vedi l’opzione con l’icona del quadrato e il simbolo +.',
    },
    {
      icon: CheckCircle2,
      title: '3. Conferma con "Aggiungi"',
      desc: 'Libreria 2ALD comparirà tra le tue app con icona dedicata, schermo intero e apertura immediata.',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/55 backdrop-blur-[3px] modal-backdrop"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ios-install-title"
        onClick={(e) => e.stopPropagation()}
        className="bg-[var(--bg-card-solid)] text-[var(--ink-primary)] rounded-t-3xl sm:rounded-3xl w-full max-w-md p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] sm:pb-6 shadow-[var(--shadow-modal)] modal-panel relative"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Chiudi"
          className="absolute top-4 right-4 w-9 h-9 rounded-full flex items-center justify-center text-[var(--ink-secondary)] bg-[var(--bg-subtle)] btn-press"
        >
          <X size={18} strokeWidth={1.75} />
        </button>

        <div className="flex items-center gap-3 pr-8 mb-5">
          <div className="w-11 h-11 rounded-2xl btn-brand flex items-center justify-center shrink-0">
            <Smartphone size={21} strokeWidth={1.75} />
          </div>
          <div>
            <h2 id="ios-install-title" className="font-display text-lg font-bold text-[var(--ink-primary)]">
              Installa su iPhone o iPad
            </h2>
            <p className="text-xs text-[var(--ink-secondary)]">
              Tre passaggi rapidi da Safari, senza App Store
            </p>
          </div>
        </div>

        <div className="space-y-3">
          {steps.map(({ icon: Icon, title, desc }) => (
            <div key={title} className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-[var(--bg-subtle)]">
              <div className="w-9 h-9 rounded-xl bg-[var(--bg-card-solid)] text-[var(--brand-soft-text)] flex items-center justify-center shrink-0 shadow-xs">
                <Icon size={18} strokeWidth={1.75} />
              </div>
              <div>
                <p className="text-sm font-bold text-[var(--ink-primary)]">{title}</p>
                <p className="text-xs text-[var(--ink-secondary)] mt-0.5 leading-relaxed text-pretty">{desc}</p>
              </div>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full py-3 rounded-xl btn-brand font-semibold text-sm"
        >
          Ho capito
        </button>
      </div>
    </div>
  );
}
