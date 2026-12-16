import React, { useEffect, useState } from 'react';
import { Megaphone, RefreshCw, ShieldAlert, Ban, X } from 'lucide-react';
import { useLibrary } from '../hooks/useLibrary';

export function ChaosEngine() {
  const { chaosEvent, setChaosEvent, serverBlockReason, isDeviceBanned } = useLibrary();
  const [rickrollOpen, setRickrollOpen] = useState(false);
  const [voiceMessage, setVoiceMessage] = useState(null);

  useEffect(() => {
    if (!chaosEvent) return;
    const { evento, messaggio } = chaosEvent;

    if (evento === 'messaggio') {
      setVoiceMessage(messaggio);
      setChaosEvent(null);
      return;
    }

    if (evento === 'rickroll') {
      setRickrollOpen(true);
      setChaosEvent(null);
      return;
    }

    const body = document.body;
    const clearClasses = () => {
      body.classList.remove('caos-discoteca', 'caos-terremoto', 'caos-sottosopra', 'caos-buio', 'caos-comic');
    };
    clearClasses();

    if (evento === 'discoteca') {
      body.classList.add('caos-discoteca');
      setTimeout(clearClasses, 10_000);
    } else if (evento === 'terremoto') {
      body.classList.add('caos-terremoto');
      setTimeout(clearClasses, 8_000);
    } else if (evento === 'sottosopra') {
      body.classList.add('caos-sottosopra');
      setTimeout(clearClasses, 15_000);
    } else if (evento === 'buio') {
      body.classList.add('caos-buio');
      setTimeout(clearClasses, 10_000);
    } else if (evento === 'comic') {
      body.classList.add('caos-comic');
      setTimeout(clearClasses, 15_000);
    } else if (['pioggia', 'gattini', 'thanos'].includes(evento)) {
      const emoji = evento === 'gattini' ? '🐱' : evento === 'thanos' ? '💨' : '🌧️';
      let count = 0;
      let lastTime = 0;
      const animateFall = (time) => {
        if (time - lastTime > 95 && count <= 48) {
          const el = document.createElement('div');
          el.className = 'falling-item';
          el.textContent = emoji;
          el.style.left = `${Math.random() * 96}vw`;
          el.style.animationDuration = `${(Math.random() * 2 + 1.5).toFixed(2)}s`;
          el.style.fontSize = `${(Math.random() * 2 + 1.8).toFixed(2)}rem`;
          document.body.appendChild(el);
          setTimeout(() => el.remove(), 3800);
          count++;
          lastTime = time;
        }
        if (count <= 48) requestAnimationFrame(animateFall);
      };
      requestAnimationFrame(animateFall);
    }

    setChaosEvent(null);
  }, [chaosEvent, setChaosEvent]);

  return (
    <>
      {serverBlockReason && (
        <div className="fixed inset-0 z-[99999] bg-[#0E1116]/95 backdrop-blur-md text-white flex flex-col items-center justify-center text-center p-6 modal-backdrop">
          <div className="w-16 h-16 rounded-2xl bg-[#C8281D]/15 text-[#F87171] flex items-center justify-center mb-5">
            {serverBlockReason === 'offline' ? (
              <ShieldAlert size={34} strokeWidth={1.75} />
            ) : (
              <RefreshCw size={34} strokeWidth={1.75} />
            )}
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight mb-3">
            {serverBlockReason === 'offline' ? 'Server temporaneamente spento' : 'Aggiornamento richiesto'}
          </h1>
          <p className="text-[#A0A8B3] text-base max-w-md text-pretty">
            {serverBlockReason === 'offline'
              ? "L'accesso al catalogo è momentaneamente sospeso dall'amministratore."
              : 'È stata pubblicata una nuova versione della libreria. Ricarica la pagina per continuare.'}
          </p>
          {serverBlockReason === 'outdated' && (
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 px-5 py-3 rounded-xl bg-white text-[#14191F] font-semibold text-sm btn-press"
            >
              Ricarica ora
            </button>
          )}
        </div>
      )}

      {isDeviceBanned && (
        <div className="fixed inset-0 z-[99999] bg-[#1C0A09] text-white flex flex-col items-center justify-center text-center p-6 modal-backdrop">
          <div className="w-16 h-16 rounded-2xl bg-[#C8281D]/25 text-[#FCA5A5] flex items-center justify-center mb-5">
            <Ban size={34} strokeWidth={1.75} />
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight mb-3 text-[#FCA5A5]">
            Dispositivo bloccato
          </h1>
          <p className="text-[#E5B4B0] text-base max-w-md text-pretty">
            Questo dispositivo è stato bloccato dall&apos;amministratore per violazione delle regole della libreria.
          </p>
        </div>
      )}

      {voiceMessage && (
        <div
          className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-[#14191F]/60 backdrop-blur-sm modal-backdrop"
          onClick={() => setVoiceMessage(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-md w-full p-6 shadow-[var(--shadow-modal)] modal-panel text-center"
          >
            <div className="w-12 h-12 rounded-xl bg-[#FEF5E6] text-[#B4690E] flex items-center justify-center mx-auto mb-4">
              <Megaphone size={24} strokeWidth={1.75} />
            </div>
            <h3 className="text-lg font-bold text-[#14191F]">Avviso dall&apos;Olimpo</h3>
            <p className="mt-2.5 text-sm sm:text-base text-[#363E48] whitespace-pre-line leading-relaxed">
              {voiceMessage}
            </p>
            <button
              type="button"
              onClick={() => setVoiceMessage(null)}
              className="mt-6 w-full py-2.5 rounded-xl bg-[#133B5C] text-white font-semibold text-sm btn-press"
            >
              Ho capito
            </button>
          </div>
        </div>
      )}

      {rickrollOpen && (
        <div className="fixed inset-0 z-[999999] bg-black flex flex-col items-center justify-center modal-backdrop">
          <button
            type="button"
            onClick={() => setRickrollOpen(false)}
            className="absolute top-5 right-5 z-10 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#C8281D] text-white font-bold text-sm shadow-lg btn-press"
          >
            <X size={16} strokeWidth={2} />
            Chiedi pietà
          </button>
          <iframe
            width="100%"
            height="100%"
            src="https://www.youtube.com/embed/dQw4w9WgXcQ?autoplay=1&controls=0&disablekb=1&fs=0&modestbranding=1"
            title="Sorpresa"
            allow="autoplay; encrypted-media"
            allowFullScreen
          />
        </div>
      )}
    </>
  );
}
