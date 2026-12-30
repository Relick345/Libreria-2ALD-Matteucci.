import React, { useState } from 'react';
import { Download, Share, X, Smartphone } from 'lucide-react';

const DISMISS_KEY = 'libreria_install_banner_dismissed_v1';

export function InstallBanner({ pwa }) {
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });

  if (!pwa?.canInstall || pwa.isStandalone || dismissed) {
    return null;
  }

  const handleDismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // ignore
    }
  };

  return (
    <div
      style={{ backgroundColor: 'var(--brand-soft)' }}
      className="mb-5 surface-card px-4 py-3 flex items-center justify-between gap-3"
    >
      <div className="flex items-center gap-3 min-w-0">
        <img
          src="./icons/icon-192.png"
          alt=""
          className="w-10 h-10 rounded-xl img-outline shrink-0"
        />
        <div className="min-w-0">
          <p className="text-sm font-bold text-[var(--ink-primary)] text-balance">
            {pwa.deviceInfo?.isAppleMobile
              ? `Aggiungi Libreria 2ALD alla Home di ${pwa.deviceInfo.osLabel}`
              : 'Installa Libreria 2ALD sul dispositivo'}
          </p>
          <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
            {pwa.isIOSSafari
              ? 'In 3 tocchi, poi si apre a schermo intero come un’app'
              : 'Apertura rapida a schermo intero come app nativa'}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={pwa.triggerInstall}
          aria-label={pwa.installLabel || "Installa l'app"}
          className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-full btn-brand text-xs font-semibold btn-press"
        >
          {pwa.isIOSSafari ? (
            <>
              <Share size={14} strokeWidth={1.75} />
              <span className="hidden sm:inline">Aggiungi alla Home</span>
              <span className="sm:hidden">Installa</span>
            </>
          ) : (
            <>
              {pwa.canPromptNative ? (
                <Download size={14} strokeWidth={1.75} />
              ) : (
                <Smartphone size={14} strokeWidth={1.75} />
              )}
              <span>Installa</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Chiudi banner installazione"
          className="w-11 h-11 -mr-2 rounded-full flex items-center justify-center text-[var(--ink-secondary)] hover:bg-black/5 btn-press"
        >
          <X size={16} strokeWidth={1.75} />
        </button>
      </div>
    </div>
  );
}
