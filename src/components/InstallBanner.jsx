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
      // ignore storage quota errors
    }
  };

  return (
    <div className="mb-5 surface-card px-4 py-3 flex items-center justify-between gap-3 bg-[#EBF0FC]/80">
      <div className="flex items-center gap-3 min-w-0">
        <img
          src="./icons/icon-192.png"
          alt="Libreria 2ALD"
          className="w-10 h-10 rounded-xl img-outline shrink-0"
        />
        <div className="min-w-0">
          <p className="text-sm font-bold text-[#171A21] truncate">
            Installa Libreria 2ALD sul dispositivo
          </p>
          <p className="text-xs text-[#535A66] truncate">
            {pwa.isIOSSafari
              ? 'Aggiungila alla schermata Home di iPhone in 3 tocchi'
              : 'Apertura rapida a schermo intero come app nativa'}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={pwa.triggerInstall}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2B457E] hover:bg-[#213766] text-white text-xs font-semibold btn-press"
        >
          {pwa.isIOSSafari ? (
            <>
              <Share size={14} strokeWidth={1.75} />
              <span className="hidden sm:inline">Installa su iPhone</span>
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
          className="w-8 h-8 rounded-xl flex items-center justify-center text-[#525B66] hover:bg-black/5 btn-press"
        >
          <X size={16} strokeWidth={1.75} />
        </button>
      </div>
    </div>
  );
}
