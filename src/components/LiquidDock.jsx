import React, { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { SpringTrack, afterPaint, stepSpring } from '../lib/spring';

const PILL_W = 56;
const MOVE = { stiffness: 520, damping: 34, mass: 0.9 };
const SHAPE = { stiffness: 420, damping: 26 };
/* Gonfiandosi cresce in tutte e due le direzioni; allungandosi si assottiglia. */
const PRESSED = 1.14;
const MAX_STRETCH = 1.45;
const swell = (s) => `scale(${s.toFixed(4)},${(s < PRESSED ? 1 + (s - 1) * 0.57 : 1.08 - (s - PRESSED) * 0.3).toFixed(4)})`;
/* Correndo da una sezione all'altra il vetro si tira come una goccia. */
const glide = (x, jelly) =>
  `translate3d(${x.toFixed(2)}px,0,0) scale(${(1 + jelly).toFixed(4)},${(1 - jelly * 0.5).toFixed(4)})`;
const stretchAt = (v) => Math.min(0.34, Math.abs(v) * 0.00013);
const buzz = (ms) => {
  try { navigator.vibrate?.(ms); } catch { /* niente aptica */ }
};
const nearest = (centers, x) =>
  centers.reduce((best, c, i) => (Math.abs(c - x) < Math.abs(centers[best] - x) ? i : best), 0);

export function PopBadge({ value, tone, className = 'dock-badge' }) {
  return (
    <span key={value} aria-hidden="true" data-tone={tone} className={`${className} badge-pop`}>
      {value}
    </span>
  );
}

/**
 * Dock liquid glass del telefono.
 *
 * A riposo il vetro sta dietro l'icona attiva. Premendo scivola sotto il
 * dito e si gonfia, trascinando lo segue e si allunga con la velocita',
 * al rilascio scatta con una molla sulla sezione piu' vicina.
 *
 * Per restare fluido anche sui telefoni lenti:
 * - le molle girano nella scheda grafica (SpringTrack), non in React;
 * - le misure si prendono una volta, quando il dito tocca;
 * - mentre si trascina si sposta la testina di un'animazione in pausa,
 *   una volta per frame: la pagina sotto non viene toccata;
 * - la sezione nuova si costruisce dopo che il vetro e' gia' partito.
 */
export const LiquidDock = memo(function LiquidDock({ tabs, activeTab, onChangeTab }) {
  const reduce = useReducedMotion();
  const dockRef = useRef(null);
  const buttonsRef = useRef([]);
  const pillRef = useRef(null);
  const shapeRef = useRef(null);
  const moveRef = useRef(null); // molla della posizione
  const growRef = useRef(null); // molla della forma
  const dragRef = useRef(null);
  const loopRef = useRef(0);
  const quietUntilRef = useRef(0);
  const activeRef = useRef(activeTab);
  activeRef.current = activeTab;
  const [preview, setPreview] = useState(null); // sezione sotto il dito
  const [pressed, setPressed] = useState(false);
  const activeIdx = tabs.findIndex((t) => t.id === activeTab);

  // Si misura una volta sola: la dock cambia solo con lo schermo.
  const sizeRef = useRef(null);
  const measure = () => {
    if (sizeRef.current) return sizeRef.current;
    // Dal bordo interno: e' li' che parte il vetro.
    const left = dockRef.current.getBoundingClientRect().left + dockRef.current.clientLeft;
    const centers = buttonsRef.current.slice(0, tabs.length).map((b) => {
      const r = b.getBoundingClientRect();
      return r.left - left + r.width / 2;
    });
    if (centers[0] > 0) sizeRef.current = { left, centers };
    return { left, centers };
  };
  const moveTo = (center, instant = false) => {
    const target = center - PILL_W / 2;
    if (instant || reduce) moveRef.current.set(target);
    else moveRef.current.to(target);
  };
  const shapeTo = (s) => {
    if (reduce) growRef.current.set(1);
    else growRef.current.to(s);
  };
  const backToActive = () => {
    const idx = tabs.findIndex((t) => t.id === activeRef.current);
    if (idx >= 0) moveTo(measure().centers[idx]);
    setPreview(null);
  };

  useLayoutEffect(() => {
    moveRef.current = new SpringTrack(pillRef.current, glide, MOVE, 0, {
      range: [-120, window.innerWidth + 120],
      stretch: stretchAt,
    });
    growRef.current = new SpringTrack(shapeRef.current, swell, SHAPE, 1, { rest: 0.002, range: [0.8, 1.7] });
    return () => {
      cancelAnimationFrame(loopRef.current);
      moveRef.current.stop();
      growRef.current.stop();
    };
  }, []);

  // Il vetro raggiunge la sezione attiva (tocco, tastiera, tasto Indietro).
  const placedRef = useRef(false);
  useLayoutEffect(() => {
    if (dragRef.current) return;
    setPreview(null);
    if (activeIdx < 0) return;
    moveTo(measure().centers[activeIdx], !placedRef.current);
    placedRef.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIdx]);

  // Telefono ruotato o barra che compare: si riallinea senza animare.
  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return undefined;
    let width = window.innerWidth;
    const ro = new ResizeObserver(() => {
      if (width === window.innerWidth && sizeRef.current) return;
      width = window.innerWidth;
      sizeRef.current = null;
      if (!dragRef.current && activeIdx >= 0) moveTo(measure().centers[activeIdx], true);
    });
    ro.observe(dockRef.current);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIdx]);

  const goTo = (id) => afterPaint(() => onChangeTab(id));

  // Un giro per frame finche' il dito trascina: legge solo numeri.
  const follow = (t) => {
    const d = dragRef.current;
    if (!d?.dragging) return;
    const dt = Math.min(0.05, Math.max(0.001, (t - d.frameT) / 1000));
    d.frameT = t;
    // Il vetro raggiunge il dito invece di saltarci sotto.
    d.gap *= Math.exp(-dt / 0.045);
    const min = d.centers[0];
    const max = d.centers[d.centers.length - 1];
    const x = d.x < min ? min + (d.x - min) * 0.35 : d.x > max ? max + (d.x - max) * 0.35 : d.x;
    // Stretch elastico proporzionale alla velocita' del dito.
    const speed = performance.now() - d.movedAt > 60 ? 0 : Math.abs(d.speed);
    const stretch = Math.min(MAX_STRETCH, PRESSED + speed * 0.22);
    [d.shape, d.shapeV] = stepSpring(SHAPE, d.shape, d.shapeV, stretch, dt);
    moveRef.current.drag(x + d.gap - PILL_W / 2, speed ? d.speed * 1000 : 0);
    growRef.current.drag(d.shape, d.shapeV);
    loopRef.current = requestAnimationFrame(follow);
  };

  const onPointerDown = (e) => {
    if (reduce || !e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const { left, centers } = measure();
    const idx = nearest(centers, e.clientX - left);
    dragRef.current = {
      id: e.pointerId, left, centers, startX: e.clientX, lastX: e.clientX, lastT: e.timeStamp,
      x: e.clientX - left, speed: 0, movedAt: 0, dragging: false, preview: idx,
    };
    setPressed(true);
    setPreview(idx);
    // Come su iOS: alla pressione il vetro scivola sotto il dito e si
    // gonfia; se poi e' un tocco, il click cambia sezione e resta li'.
    moveTo(centers[idx]);
    shapeTo(PRESSED);
  };

  const onPointerMove = (e) => {
    const d = dragRef.current;
    if (!d || e.pointerId !== d.id) return;
    if (!d.dragging) {
      // Sotto soglia e' un tocco: il click del pulsante resta intatto.
      if (Math.abs(e.clientX - d.startX) < 10) return;
      d.dragging = true;
      try { dockRef.current.setPointerCapture(e.pointerId); } catch { /* capture non disponibile */ }
      const pos = moveRef.current.now();
      const shape = growRef.current.now();
      d.gap = pos.x + PILL_W / 2 - (e.clientX - d.left);
      d.shape = shape.x;
      d.shapeV = shape.v;
      d.frameT = performance.now();
      loopRef.current = requestAnimationFrame(follow);
    }
    const dt = Math.max(1, e.timeStamp - d.lastT);
    d.speed = (e.clientX - d.lastX) / dt; // px/ms
    d.lastX = e.clientX;
    d.lastT = e.timeStamp;
    d.movedAt = performance.now();
    d.x = e.clientX - d.left;
    const idx = nearest(d.centers, d.x);
    if (idx !== d.preview) {
      d.preview = idx;
      setPreview(idx);
      buzz(4);
    }
  };

  const onPointerLeave = () => {
    const d = dragRef.current;
    if (!d || d.dragging) return;
    // Dito uscito dalla dock prima di trascinare: annulla la pressione.
    dragRef.current = null;
    setPressed(false);
    shapeTo(1);
    backToActive();
  };

  const endPress = (e, cancelled) => {
    const d = dragRef.current;
    if (!d || e.pointerId !== d.id) return;
    dragRef.current = null;
    cancelAnimationFrame(loopRef.current);
    setPressed(false);
    shapeTo(1);
    if (cancelled) return backToActive();
    const target = tabs[d.preview];
    if (d.dragging) {
      // Il click che segue non deve riattivare la sezione di partenza.
      quietUntilRef.current = Date.now() + 400;
      moveTo(d.centers[d.preview]);
      if (target.id === activeTab) return setPreview(null);
      buzz(8);
      goTo(target.id);
    } else if (target.id === activeTab) {
      return setPreview(null);
    }
    // L'icona resta accesa finche' la sezione non cambia. Se il click non
    // arriva (rilascio fuori dal pulsante) il vetro torna indietro.
    const from = activeTab;
    setTimeout(() => {
      if (!dragRef.current && activeRef.current === from) backToActive();
    }, 250);
    return undefined;
  };

  return (
    <nav
      ref={dockRef}
      aria-label="Menu mobile"
      data-pressed={pressed || undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(e) => endPress(e, false)}
      onPointerCancel={(e) => endPress(e, true)}
      onPointerLeave={onPointerLeave}
      onContextMenu={(e) => e.preventDefault()}
      className="md:hidden fixed inset-x-3 bottom-[max(0.45rem,env(safe-area-inset-bottom,0px))] z-40 max-w-md mx-auto mobile-floating-dock dock-liquid rounded-[26px] p-1.5"
    >
      {/* Vetro: top = padding dock (6px) + padding pulsante (6px), altezza
          dell'icona. Fuori si sposta, dentro cambia forma. */}
      <span
        ref={pillRef}
        aria-hidden="true"
        style={{ opacity: activeIdx >= 0 || preview !== null ? 1 : 0 }}
        className="dock-glass absolute left-0 top-3 z-0 h-8 w-14 pointer-events-none"
      >
        <span ref={shapeRef} className="dock-liquid-indicator absolute inset-0 rounded-full" />
      </span>
      <div className="relative z-10 grid grid-cols-4 gap-0.5">
        {tabs.map((tab, idx) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          // L'evidenza segue il dito; aria-current resta sulla sezione aperta.
          const lit = preview !== null ? preview === idx : isActive;
          return (
            <button
              key={tab.id}
              ref={(el) => { buttonsRef.current[idx] = el; }}
              type="button"
              onClick={() => {
                if (Date.now() < quietUntilRef.current) return;
                buzz(8);
                goTo(tab.id);
              }}
              aria-current={isActive ? 'page' : undefined}
              aria-label={tab.badgeLabel ? `${tab.mobileLabel || tab.label}, ${tab.badgeLabel}` : undefined}
              data-lit={lit || undefined}
              className="relative flex flex-col min-h-[56px] items-center justify-center gap-[3px] py-1.5 rounded-[20px]"
            >
              <span data-dock={tab.id} className="dock-lens relative flex items-center justify-center w-14 h-8">
                <Icon
                  size={20}
                  strokeWidth={lit ? 2.1 : 1.8}
                  aria-hidden="true"
                  className={`relative transition-colors duration-150 ${lit ? 'text-white' : 'text-[var(--ink-secondary)]'}`}
                />
                {tab.badge && <PopBadge value={tab.badge} tone={tab.badgeTone === 'danger' ? 'danger' : 'brand'} />}
              </span>
              <span
                className={`text-micro leading-[1.15] transition-colors duration-150 ${
                  lit ? 'font-bold text-[var(--brand-soft-text)]' : 'font-medium text-[var(--ink-secondary)]'
                }`}
              >
                {tab.mobileLabel || tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
});
