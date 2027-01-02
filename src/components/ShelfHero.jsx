import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion } from 'motion/react';
import { ChevronLeft, ChevronRight, Star } from 'lucide-react';
import { BookCover } from './BookCover';
import { joinMeta } from '../lib/utils';

const mod = (v, n) => ((v % n) + n) % n;
const SPRING = { type: 'spring', stiffness: 300, damping: 34, mass: 0.9 };

/**
 * I piu' amati, in piedi su uno scaffale ad anello.
 *
 * Tutto dipende da un solo numero, `pos`: il libro i sta a distanza
 * (i - pos) dal centro. Il dito, le frecce e i puntini muovono solo
 * `pos`, quindi libri, titolo e puntini vanno sempre nella stessa
 * direzione. Ogni libro esiste una volta sola: quello che esce da un
 * lato sfuma e rientra dall'altro.
 */
export function ShelfHero({ books, statsMap, genreOf, genreColor, formatVote, onSelectBook }) {
  const items = useMemo(() => books.slice(0, 7), [books]);
  const n = items.length;
  const reduce = useReducedMotion();
  const pos = useMotionValue(0);
  const targetRef = useRef(0);
  const stageRef = useRef(null);
  const slotsRef = useRef([]);
  const dragRef = useRef(null);
  const controlsRef = useRef(null);
  const draggedAtRef = useRef(0);
  const [active, setActive] = useState(0);
  const [direction, setDirection] = useState(1);
  const idsKey = items.map((b) => b.id).join('|');

  /** Distanza dal centro, per la strada piu' corta attorno all'anello. */
  const distance = useCallback((i, p) => mod(i - p + n / 2, n) - n / 2, [n]);
  // Distanza fra i libri: si ricalcola quando cambia la larghezza, non a
  // ogni frame (misurare costringe il telefono a rifare i conti).
  const gapRef = useRef(window.innerWidth >= 608 ? 132 : 84);

  const paint = useCallback(
    (p) => {
      const step = gapRef.current;
      // Il punto in cui un libro passa da un capo all'altro: li' e' invisibile.
      const edge = Math.min(n / 2, 3.4);
      slotsRef.current.slice(0, n).forEach((el, i) => {
        if (!el) return;
        const d = distance(i, p);
        const far = Math.abs(d);
        if (far >= edge) {
          if (el.style.visibility !== 'hidden') el.style.visibility = 'hidden';
          return;
        }
        const near = Math.min(far, 1);
        const side = Math.sign(d) * near;
        el.style.transform =
          `translate3d(${d * step + side * step * 0.16}px, 0, ${-near * 70 - Math.max(0, far - 1) * 34}px) ` +
          `rotateY(${side * -34}deg) scale(${1.16 - near * 0.2})`;
        el.style.opacity = String(Math.max(0, Math.min(1, (edge - far) / 0.4)));
        el.style.zIndex = String(50 - Math.round(far * 10));
        el.style.visibility = 'visible';
      });
    },
    [distance, n]
  );

  useLayoutEffect(() => {
    controlsRef.current?.stop();
    pos.jump(0);
    targetRef.current = 0;
    setActive(0);
    paint(0);
    const el = stageRef.current;
    const onResize = new ResizeObserver(([entry]) => {
      gapRef.current = entry.contentRect.width >= 560 ? 132 : 84;
      paint(pos.get());
    });
    if (el) onResize.observe(el);
    const stop = pos.on('change', paint);
    return () => {
      stop();
      onResize.disconnect();
    };
  }, [idsKey, paint, pos]);

  const settle = useCallback(
    (target, velocity = 0) => {
      const now = pos.get();
      if (Math.abs(target - now) > 0.01) setDirection(target > now ? 1 : -1);
      targetRef.current = target;
      setActive(mod(target, n));
      controlsRef.current?.stop();
      if (reduce) pos.jump(target);
      else controlsRef.current = animate(pos, target, { ...SPRING, velocity });
      if (reduce) paint(target);
    },
    [n, paint, pos, reduce]
  );
  useEffect(() => () => controlsRef.current?.stop(), []);

  const step = useCallback((by) => settle(targetRef.current + by), [settle]);
  const goTo = (i) => settle(targetRef.current + Math.round(distance(i, targetRef.current)));

  // Rotella o trackpad in orizzontale: un libro per gesto.
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return undefined;
    let sum = 0;
    let quiet;
    let locked = false;
    const onWheel = (e) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      clearTimeout(quiet);
      quiet = setTimeout(() => {
        sum = 0;
        locked = false;
      }, 140);
      sum += e.deltaX;
      if (!locked && Math.abs(sum) > 40) {
        locked = true;
        step(Math.sign(sum));
      }
    };
    // Mentre si trascina la pagina sta ferma, e il tocco dopo non va perso.
    const onTouchMove = (e) => {
      if (dragRef.current && dragRef.current.from !== null && e.cancelable) e.preventDefault();
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    return () => {
      clearTimeout(quiet);
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('touchmove', onTouchMove);
    };
  }, [step, n]);

  if (n < 3) return null;

  const onPointerDown = (e) => {
    if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
    dragRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY, from: null, lastX: e.clientX, lastT: e.timeStamp, v: 0 };
  };
  const onPointerMove = (e) => {
    const d = dragRef.current;
    if (!d || d.id !== e.pointerId) return;
    if (d.from === null) {
      if (Math.abs(e.clientX - d.x) < 7) return;
      // Da qui e' un trascinamento: il libro segue il dito.
      controlsRef.current?.stop();
      d.from = pos.get();
      d.x = e.clientX;
      stageRef.current.setPointerCapture(e.pointerId);
    }
    const dt = Math.max(1, e.timeStamp - d.lastT);
    d.v = d.v * 0.6 + ((e.clientX - d.lastX) / dt) * 0.4;
    d.lastX = e.clientX;
    d.lastT = e.timeStamp;
    const p = d.from - (e.clientX - d.x) / gapRef.current;
    pos.set(p);
    const nearest = mod(Math.round(p), n);
    if (nearest !== active) {
      setDirection(e.clientX < d.x ? 1 : -1);
      setActive(nearest);
    }
  };
  const onPointerEnd = (e) => {
    const d = dragRef.current;
    dragRef.current = null;
    if (!d || d.from === null) return;
    draggedAtRef.current = Date.now();
    const speed = e.type === 'pointerup' && e.timeStamp - d.lastT < 80 ? -d.v / gapRef.current : 0; // libri al ms
    const now = pos.get();
    // Un colpo veloce porta al libro dopo, uno solo: mai lontano a caso.
    const flick = Math.abs(speed) > 0.003;
    settle(flick ? (speed > 0 ? Math.ceil(now) : Math.floor(now)) : Math.round(now), speed * 1000);
  };

  const current = items[active] || items[0];
  const stats = statsMap.get(current.id) || { average: 0, count: 0 };
  const glow = genreColor(genreOf(current) || current.titolo);

  return (
    <section
      aria-roledescription="carosello"
      aria-label="I libri più amati dalla classe"
      className="shelf-hero"
      onKeyDown={(e) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault();
        step(e.key === 'ArrowRight' ? 1 : -1);
      }}
    >
      <span className="shelf-glow" aria-hidden="true" style={{ backgroundColor: glow }} />
      <h2 className="relative font-display text-base sm:text-xl font-bold text-center px-4">I più amati dalla classe</h2>

      <div className="relative">
        <div
          ref={stageRef}
          className="shelf-stage"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
          onClickCapture={(e) => {
            // Il click che chiude un trascinamento non apre nessun libro.
            if (Date.now() - draggedAtRef.current < 250) {
              e.preventDefault();
              e.stopPropagation();
            }
          }}
          onDragStart={(e) => e.preventDefault()}
        >
          {items.map((b, i) => (
            <button
              key={b.id}
              ref={(el) => {
                slotsRef.current[i] = el;
              }}
              type="button"
              tabIndex={i === active ? 0 : -1}
              onClick={() => (i === active ? onSelectBook(b.id) : goTo(i))}
              aria-label={i === active ? `Apri la scheda di ${b.titolo}` : `Mostra ${b.titolo}`}
              className="shelf-slot"
            >
              <BookCover
                src={b.copertina}
                title={b.titolo}
                author={b.autore}
                genre={genreOf(b)}
                eager
                className="w-full aspect-[2/3] rounded-md sm:rounded-lg"
              />
            </button>
          ))}
        </div>
        <div className="shelf-plank" aria-hidden="true" />
        {[
          [-1, 'Libro precedente', ChevronLeft, 'left-3'],
          [1, 'Libro successivo', ChevronRight, 'right-3'],
        ].map(([by, label, Icon, place]) => (
          <button key={label} type="button" onClick={() => step(by)} aria-label={label} className={`shelf-arrow ${place}`}>
            <Icon size={20} strokeWidth={2} aria-hidden="true" />
          </button>
        ))}
      </div>

      <div className="shelf-caption tab-stack" aria-live="polite">
        <AnimatePresence initial={false} custom={direction}>
          <motion.div
            key={current.id}
            custom={direction}
            variants={{
              enter: (dir) => ({ opacity: 0, transform: `translateX(${reduce ? 0 : dir * 28}px)` }),
              show: { opacity: 1, transform: 'translateX(0px)' },
              exit: (dir) => ({ opacity: 0, transform: `translateX(${reduce ? 0 : dir * -28}px)` }),
            }}
            initial="enter"
            animate="show"
            exit="exit"
            transition={{ duration: reduce ? 0 : 0.2, ease: [0.23, 1, 0.32, 1] }}
            className="px-5 text-center"
          >
            <p className="font-display text-base sm:text-xl font-bold leading-snug truncate">{current.titolo}</p>
            <p className="mt-0.5 text-xs sm:text-sm text-white/80 truncate">
              {joinMeta(current.autore, current.stato === 'disponibile' ? 'Disponibile' : 'In prestito')}
              {stats.count > 0 && (
                <span className="ml-2 inline-flex items-center gap-1 font-semibold text-amber-300 tabular-nums">
                  <Star size={12} className="fill-current" aria-hidden="true" />
                  <span className="sr-only">Voto </span>
                  {formatVote(stats.average)}
                </span>
              )}
            </p>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="relative flex items-center justify-center px-4" role="group" aria-label="Scegli il libro">
        {items.map((b, i) => (
          <button
            key={b.id}
            type="button"
            onClick={() => goTo(i)}
            aria-label={`Vai a ${b.titolo}`}
            aria-current={i === active || undefined}
            className="h-11 flex-1 max-w-9 flex items-center justify-center"
          >
            <span aria-hidden="true" className="shelf-dot" />
          </button>
        ))}
      </div>
    </section>
  );
}
