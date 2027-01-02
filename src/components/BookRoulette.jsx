import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { animate, motion, useMotionValue } from 'motion/react';
import { BookCover } from './BookCover';
import { setFlightOrigin } from '../lib/coverFlight';

const STEP = 132; // copertina 112px + spazio 20px
const STOPS = 20;

/** "Consigliami": lo scaffale scorre, rallenta e si ferma sul libro scelto. */
export function BookRoulette({ pool, pick, onDone, onCancel }) {
  const x = useMotionValue(0);
  const pickRef = useRef(null);
  const [landed, setLanded] = useState(false);
  const callbacks = useRef({ onDone, onCancel });
  callbacks.current = { onDone, onCancel };

  const strip = useMemo(() => {
    const others = pool.filter((b) => b.id !== pick.id).sort(() => Math.random() - 0.5);
    return Array.from({ length: STOPS + 4 }, (_, i) => (i === STOPS ? pick : others[i % others.length]));
    // Estratto una volta sola: aggiornamenti del catalogo non rimescolano la corsa.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    // La scheda si scarica durante la corsa: all'arrivo e' gia' pronta.
    import('./BookDetailSheet').catch(() => {});
    let timer;
    let lastTick = 0;
    const controls = animate(x, -STOPS * STEP, {
      duration: 2.3,
      ease: [0.12, 0.72, 0.1, 1],
      onUpdate: (v) => {
        const tick = Math.round(-v / STEP);
        if (tick !== lastTick) {
          lastTick = tick;
          navigator.vibrate?.(3);
        }
      },
      onComplete: () => {
        setLanded(true);
        timer = setTimeout(() => {
          setFlightOrigin(pickRef.current?.querySelector('.book-cover'));
          callbacks.current.onDone();
        }, 620);
      },
    });
    const onKey = (e) => e.key === 'Escape' && callbacks.current.onCancel();
    window.addEventListener('keydown', onKey);
    return () => {
      controls.stop();
      clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [x]);

  return createPortal(
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="Scelta di un libro a sorpresa"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      onClick={onCancel}
      className="roulette"
    >
      <p role="status" className="font-display text-xl sm:text-3xl font-bold text-balance px-6 min-h-[2.6em] flex items-end justify-center">
        {landed ? pick.titolo : 'Vediamo cosa esce dallo scaffale…'}
      </p>
      <div className="roulette-window">
        <motion.div className="roulette-strip" style={{ x }}>
          {strip.map((b, i) => (
            <motion.span
              key={i}
              ref={i === STOPS ? pickRef : undefined}
              animate={landed ? (i === STOPS ? { y: -18, scale: 1.16 } : { opacity: 0.22, scale: 0.92 }) : undefined}
              transition={{ type: 'spring', stiffness: 380, damping: 17 }}
              className="roulette-item"
            >
              <BookCover
                src={b.copertina}
                title={b.titolo}
                author={b.autore}
                genre={b.genere || b.categoria || ''}
                eager
                className="w-full aspect-[2/3] rounded-lg"
              />
            </motion.span>
          ))}
        </motion.div>
        <div className="shelf-plank" />
      </div>
      <button type="button" onClick={onCancel} className="min-h-[44px] px-5 rounded-full text-sm font-semibold text-white/80 btn-press">
        Annulla
      </button>
    </motion.div>,
    document.body
  );
}
