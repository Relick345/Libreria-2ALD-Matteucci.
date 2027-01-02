import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { animate, motion, useMotionValue, useReducedMotion, useSpring } from 'motion/react';
import { BookCover } from './BookCover';
import { getFlightOrigin } from '../lib/coverFlight';

const REST_Y = -22;
const REST_X = 4;

/** Timbro da biblioteca: cade sulla copertina quando la richiesta parte. */
export function LoanStamp({ label = 'Richiesto', date, fresh = false, className = '' }) {
  const reduce = useReducedMotion();
  return (
    <motion.span
      aria-hidden="true"
      initial={fresh && !reduce ? { scale: 2.8, opacity: 0, rotate: 10 } : false}
      animate={{ scale: 1, opacity: 1, rotate: -11 }}
      transition={{ type: 'spring', stiffness: 620, damping: 24, mass: 0.9 }}
      className={`loan-stamp ${className}`}
    >
      <strong>{label}</strong>
      {date && <span>{date}</span>}
    </motion.span>
  );
}

/** Posizione finale ignorando le animazioni in corso (offset* non vede i transform). */
function layoutRect(el) {
  let x = 0;
  let y = 0;
  for (let node = el; node; node = node.offsetParent) {
    x += node.offsetLeft;
    y += node.offsetTop;
  }
  return { x, y, width: el.offsetWidth, height: el.offsetHeight };
}

/**
 * Libro 3D della scheda: arriva in volo dalla copertina toccata, segue
 * dito o mouse e al tocco si apre sull'ex libris (chi l'ha portato, da
 * quando). `centered` = false se e' il contenitore a fargli spazio. Con "riduci movimento" resta fermo ma si apre comunque.
 */
export function Book3D({ book, genre, ownerName, since, stamp, centered = true, className }) {
  const reduce = useReducedMotion();
  const rootRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [flight, setFlight] = useState(null);
  const progress = useMotionValue(0);
  const rotateY = useSpring(reduce ? 0 : REST_Y, { stiffness: 170, damping: 18 });
  const rotateX = useSpring(reduce ? 0 : REST_X, { stiffness: 170, damping: 18 });

  useLayoutEffect(() => {
    const from = getFlightOrigin();
    if (reduce || !from || !rootRef.current) return undefined;
    const to = layoutRect(rootRef.current);
    setFlight({ from, to });
    progress.set(0);
    const controls = animate(progress, 1, {
      duration: 0.62,
      ease: [0.3, 0.9, 0.25, 1],
      onComplete: () => setFlight(null),
    });
    return () => {
      controls.stop();
      setFlight(null);
    };
    // Solo al montaggio: la scheda nasce a ogni libro aperto.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Il libro segue l'inclinazione del telefono. Dove serve un permesso
  // (iPhone) gli eventi non arrivano e resta il movimento col dito: non
  // vale la pena interrompere con una richiesta.
  const openRef = useRef(open);
  openRef.current = open;
  useEffect(() => {
    if (reduce) return undefined;
    if (!window.matchMedia('(pointer: coarse)').matches) return undefined;
    let base = null;
    const limit = (v, max) => Math.max(-max, Math.min(max, v));
    const onTilt = ({ beta, gamma }) => {
      if (beta === null || gamma === null || openRef.current) return;
      // Riferimento = come si tiene il telefono; si riadatta piano piano.
      if (!base) base = { beta, gamma };
      base.beta += (beta - base.beta) * 0.01;
      base.gamma += (gamma - base.gamma) * 0.01;
      rotateY.set(REST_Y + limit((gamma - base.gamma) * 1.3, 34));
      rotateX.set(REST_X - limit((beta - base.beta) * 0.9, 18));
    };
    window.addEventListener('deviceorientation', onTilt);
    return () => window.removeEventListener('deviceorientation', onTilt);
  }, [reduce, rotateX, rotateY]);

  const tilt = (e) => {
    if (reduce || open) return;
    const r = e.currentTarget.getBoundingClientRect();
    rotateY.set(((e.clientX - r.left) / r.width - 0.5) * 64);
    rotateX.set(((e.clientY - r.top) / r.height - 0.5) * -26);
  };
  const rest = () => {
    if (reduce) return;
    rotateY.set(open ? 0 : REST_Y);
    rotateX.set(open ? 0 : REST_X);
  };
  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (!reduce) {
      rotateY.set(next ? 0 : REST_Y);
      rotateX.set(next ? 0 : REST_X);
    }
  };

  return (
    <>
      <button
        ref={rootRef}
        type="button"
        onClick={toggle}
        onPointerMove={tilt}
        onPointerLeave={rest}
        onPointerCancel={rest}
        aria-expanded={open}
        aria-label={open ? `Chiudi il libro ${book.titolo}` : `Apri il libro ${book.titolo} e leggi l'ex libris`}
        style={{ visibility: flight ? 'hidden' : 'visible' }}
        className={`book3d ${className}`}
      >
        <motion.span
          className="book3d-body"
          style={{ rotateX, rotateY }}
          initial={false}
          animate={{ x: open && centered ? '32%' : '0%' }}
          transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 150, damping: 20 }}
        >
          <span className="book3d-back" />
          <span className="book3d-pages" />
          <span className="book3d-page">
            <span className="font-display font-bold">Ex libris</span>
            <span>{ownerName ? `Portato da ${ownerName}` : 'Libro della classe'}</span>
            {since && <span>In libreria dal {since}</span>}
          </span>
          <motion.span
            className="book3d-front"
            initial={false}
            animate={{ rotateY: open ? -152 : 0 }}
            transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 95, damping: 17 }}
          >
            <BookCover
              src={book.copertina}
              title={book.titolo}
              author={book.autore}
              genre={genre}
              eager
              className="w-full h-full rounded-r-lg rounded-l-[3px]"
            />
            <span className="book3d-endpaper" />
            {stamp}
          </motion.span>
        </motion.span>
      </button>
      {flight &&
        createPortal(
          <FlyingCover flight={flight} progress={progress} book={book} genre={genre} />,
          document.body
        )}
    </>
  );
}

function FlyingCover({ flight: { from, to }, progress, book, genre }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const scale0 = from.width / to.width;
    const draw = (p) => {
      if (!ref.current) return;
      const s = scale0 + (1 - scale0) * p;
      // Arco: a meta' volo il libro si alza e si volta di taglio.
      const lift = Math.sin(Math.PI * p);
      const x = (from.x - to.x) * (1 - p);
      const y = (from.y - to.y) * (1 - p) - lift * 46;
      ref.current.style.transform =
        `translate3d(${x}px, ${y}px, 0) scale(${s * (1 + lift * 0.14)}) ` +
        `perspective(900px) rotateX(${REST_X * p}deg) rotateY(${REST_Y * p - lift * 46}deg)`;
    };
    draw(progress.get());
    return progress.on('change', draw);
  }, [from, to, progress]);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="flying-cover"
      style={{ left: to.x, top: to.y, width: to.width, height: to.height }}
    >
      <BookCover
        src={book.copertina}
        title={book.titolo}
        author={book.autore}
        genre={genre}
        eager
        className="w-full h-full rounded-lg"
      />
    </div>
  );
}
