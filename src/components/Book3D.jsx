import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { animate, motion, useMotionValue, useReducedMotion, useSpring } from 'motion/react';
import { BookCover, coverTheme } from './BookCover';
import { excerpt } from '../lib/firstPage';
import { getFlightOrigin } from '../lib/coverFlight';

// A riposo si vedono copertina e taglio delle pagine, come un libro vero
// appoggiato di tre quarti.
const REST_Y = -30;
const REST_X = 6;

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

/** Interno della copertina: di chi e' il libro. */
function ExLibris({ ownerName, since }) {
  return (
    <span className="exlibris">
      <span className="exlibris-title">Ex libris</span>
      <span className="exlibris-mark">2ALD</span>
      <span>
        {ownerName ? 'Portato da' : 'Un libro'}
        <strong>{ownerName || 'della classe'}</strong>
      </span>
      {since && (
        <span>
          in libreria dal
          <br />
          {since}
        </span>
      )}
    </span>
  );
}

/** Prima pagina: titolo, autore e l'inizio vero, oppure la trama. */
function FirstPage({ book, text, real }) {
  const long = book.titolo.length > 26;
  return (
    <span className="first-page" data-long={long || undefined}>
      <span className="first-page-title">{excerpt(book.titolo, 54)}</span>
      {book.autore && <span className="first-page-author">{excerpt(book.autore, 34)}</span>}
      <span className="first-page-text">{excerpt(text, long ? 125 : 165)}</span>
      <span className="first-page-note">{real ? 'Prima frase vera del libro' : 'Dalla trama'}</span>
    </span>
  );
}

/**
 * Libro 3D della scheda: una scatola vera (due piatti, dorso, blocco di
 * pagine). Arriva in volo dalla copertina toccata, segue dito o mouse e
 * al tocco si apre: a sinistra l'ex libris, a destra la prima pagina.
 * `centered` = false se e' il contenitore a fargli spazio. Con "riduci
 * movimento" resta fermo ma si apre comunque.
 */
export function Book3D({
  book,
  genre,
  ownerName,
  since,
  stamp,
  text = '',
  realText = false,
  onOpen,
  centered = true,
  className,
}) {
  const reduce = useReducedMotion();
  const rootRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [flight, setFlight] = useState(null);
  // Di quanto cresce aprendosi, e il posto che gli serve attorno.
  const [{ spread, room }, setOpened] = useState({ spread: 1 });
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

  const boxRef = useRef(null); // misurato una volta per gesto
  const tilt = (e) => {
    if (reduce || open) return;
    const r = (boxRef.current ??= e.currentTarget.getBoundingClientRect());
    rotateY.set(((e.clientX - r.left) / r.width - 0.5) * 64);
    rotateX.set(((e.clientY - r.top) / r.height - 0.5) * -26);
  };
  const rest = () => {
    boxRef.current = null;
    if (reduce) return;
    rotateY.set(open ? 0 : REST_Y);
    rotateX.set(open ? 0 : REST_X);
  };
  const toggle = () => {
    const next = !open;
    boxRef.current = null;
    if (next) {
      // Aperto e' largo il doppio: sul telefono riempie lo schermo, sul PC
      // cresce quanto basta a leggere e sposta il testo accanto.
      const { offsetWidth: width, offsetHeight: height } = rootRef.current;
      const grow = centered ? Math.min(1.4, (window.innerWidth - 20) / (width * 2)) : window.innerWidth >= 1024 ? 1.3 : 1;
      const v = (height * (grow - 1)) / 2;
      const h = (width * (grow - 1)) / 2;
      setOpened({ spread: grow, room: centered ? `${v + 24}px 0 ${v}px` : `${v}px ${h}px ${v}px ${h + width * grow}px` });
      onOpen?.();
    }
    setOpen(next);
    if (!reduce) {
      rotateY.set(next ? 0 : REST_Y);
      rotateX.set(next ? 0 : REST_X);
    }
  };

  const theme = coverTheme(book.titolo, book.autore, genre);
  // Dorso e retro prendono i colori dal bordo della copertina vera.
  const skin = book.copertina
    ? { backgroundColor: theme.bg, backgroundImage: `url(${JSON.stringify(book.copertina)})` }
    : { backgroundColor: theme.bg };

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
        aria-label={open ? `Chiudi il libro ${book.titolo}` : `Apri il libro ${book.titolo} e leggi la prima pagina`}
        style={{
          visibility: flight ? 'hidden' : 'visible',
          margin: open ? room : '0px',
        }}
        className={`book3d ${className}`}
      >
        <motion.span
          className="book3d-body"
          style={{ rotateX, rotateY, '--board': theme.bg, '--foil': theme.accent, '--foil-ink': theme.text }}
          initial={false}
          animate={{ x: open && centered ? `${50 * spread}%` : '0%', scale: open ? spread : 1 }}
          transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 150, damping: 20 }}
        >
          <span className="book3d-shadow" />
          <span className="book3d-back" style={skin} />
          <span className="book3d-spine" style={skin}>
            <span>{excerpt(book.titolo, 34)}</span>
          </span>
          <span className="book3d-edge book3d-edge-top" />
          <span className="book3d-edge book3d-edge-bottom" />
          <span className="book3d-edge book3d-edge-right" />
          <span className="book3d-page">
            <FirstPage book={book} text={text} real={realText} />
          </span>
          <motion.span
            className="book3d-front"
            initial={false}
            style={{ z: 'var(--front-z)' }}
            animate={{ rotateY: open ? -178 : 0 }}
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
            <span className="book3d-board" />
            <span className="book3d-endpaper">
              <ExLibris ownerName={ownerName} since={since} />
            </span>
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
