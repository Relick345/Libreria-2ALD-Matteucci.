import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import { Flashlight, X } from 'lucide-react';
import { toIsbn13 } from '../lib/isbn';

const CAMERA_ERRORS = {
  NotAllowedError: 'Il permesso per la fotocamera è negato. Attivalo nelle impostazioni del browser, oppure scrivi il codice qui sotto.',
  NotFoundError: 'Questo dispositivo non ha una fotocamera. Scrivi il codice qui sotto.',
  NotReadableError: 'La fotocamera è usata da un’altra app. Chiudila e riprova, oppure scrivi il codice qui sotto.',
};

/**
 * Legge l'ISBN dal codice a barre sul retro del libro. Il riconoscimento
 * gira sul telefono: nessuna immagine viene inviata o salvata.
 */
export function BarcodeScanner({ onDetected, onClose }) {
  const videoRef = useRef(null);
  const trackRef = useRef(null);
  const callbacks = useRef({ onDetected, onClose });
  callbacks.current = { onDetected, onClose };
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  const [found, setFound] = useState('');
  const [torch, setTorch] = useState(null); // null = torcia non disponibile
  const [typed, setTyped] = useState('');
  const typedIsbn = toIsbn13(typed);

  useEffect(() => {
    let cancelled = false;
    let stream;
    let timer;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('Questo browser non può usare la fotocamera. Scrivi il codice qui sotto.');
        return;
      }
      try {
        const [{ createIsbnDecoder }, media] = await Promise.all([
          import('../lib/barcode'),
          navigator.mediaDevices.getUserMedia({
            audio: false,
            video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
          }),
        ]);
        stream = media;
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const video = videoRef.current;
        video.srcObject = stream;
        await video.play();
        if (cancelled) return;
        setReady(true);
        trackRef.current = stream.getVideoTracks()[0];
        if (trackRef.current.getCapabilities?.().torch) setTorch(false);

        const decode = createIsbnDecoder();
        const tick = () => {
          if (cancelled) return;
          const isbn = toIsbn13(decode(video));
          if (isbn) {
            setFound(isbn);
            try { navigator.vibrate?.(40); } catch { /* niente aptica */ }
            timer = setTimeout(() => callbacks.current.onDetected(isbn), 450);
            return;
          }
          timer = setTimeout(tick, 110);
        };
        tick();
      } catch (err) {
        if (!cancelled) setError(CAMERA_ERRORS[err?.name] || 'La fotocamera non si è avviata. Scrivi il codice qui sotto.');
      }
    };
    start();

    const onKey = (e) => e.key === 'Escape' && callbacks.current.onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const toggleTorch = async () => {
    try {
      await trackRef.current.applyConstraints({ advanced: [{ torch: !torch }] });
      setTorch(!torch);
    } catch {
      setTorch(null);
    }
  };

  return createPortal(
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="Scansiona il codice a barre"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      className="scanner"
    >
      <video ref={videoRef} playsInline muted aria-hidden="true" className="scanner-video" />
      <div className="scanner-bar">
        {torch !== null ? (
          <button type="button" onClick={toggleTorch} aria-pressed={torch} aria-label="Torcia" className="scanner-icon btn-press">
            <Flashlight size={20} aria-hidden="true" className={torch ? 'fill-current' : ''} />
          </button>
        ) : (
          <span />
        )}
        <button type="button" onClick={onClose} aria-label="Chiudi la fotocamera" className="scanner-icon btn-press">
          <X size={20} aria-hidden="true" />
        </button>
      </div>

      {!error && (
        <div className={`scanner-frame ${found ? 'is-found' : ''}`} aria-hidden="true">
          {ready && !found && <span className="scanner-line" />}
        </div>
      )}

      <div className="scanner-panel">
        <p role="status" className="text-[15px] font-semibold text-pretty">
          {found
            ? `Codice letto: ${found}`
            : error || (ready ? 'Inquadra il codice a barre sul retro del libro' : 'Avvio della fotocamera…')}
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (typedIsbn) onDetected(typedIsbn);
          }}
          className="mt-3 flex gap-2"
        >
          <input
            type="text"
            inputMode="numeric"
            autoComplete="off"
            enterKeyHint="search"
            aria-label="Codice ISBN"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="Oppure scrivi l’ISBN"
            className="flex-1 min-w-0 rounded-xl field-input px-3.5 text-base"
          />
          <button type="submit" disabled={!typedIsbn} className="min-h-[48px] px-5 rounded-xl btn-brand text-sm font-bold disabled:opacity-50">
            Cerca
          </button>
        </form>
      </div>
    </motion.div>,
    document.body
  );
}
