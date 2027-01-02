import React, { Activity, Suspense, memo, startTransition, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { SpringTrack } from '../lib/spring';
import { whenIdle } from '../lib/idle';

const SLIDE = { stiffness: 420, damping: 36, mass: 0.9 };
const ENTER_PX = 34;
const EXIT_PX = 22;
const EXIT_MS = 140;
const EASE = 'cubic-bezier(0.23, 1, 0.32, 1)';
const place = (x) => `translateX(${x.toFixed(2)}px) scale(${(1 - (Math.abs(x) / ENTER_PX) * 0.005).toFixed(4)})`;

/**
 * Una sezione. Resta costruita anche quando non si vede: `Activity` la
 * nasconde e ferma i suoi effetti, cosi' tornarci non la rifa' da capo.
 */
const Pane = memo(function Pane({ shown, entering, leaving, direction, reduce, onGone, children }) {
  const ref = useRef(null);
  const slideRef = useRef(null);

  useLayoutEffect(() => {
    if (!shown || (!entering && !leaving)) return undefined;
    const el = ref.current;
    const slide = (slideRef.current ??= new SpringTrack(el, place, SLIDE, 0));
    if (entering) {
      if (!reduce) {
        slide.set(direction * ENTER_PX);
        slide.to(0);
      }
      const fade = el.animate({ opacity: [0, 1] }, { duration: reduce ? 120 : 190, easing: EASE });
      return () => fade.cancel();
    }
    const out = el.animate(
      reduce ? { opacity: [1, 0] } : { opacity: [1, 0], transform: [place(0), place(direction * -EXIT_PX)] },
      { duration: EXIT_MS, easing: EASE, fill: 'forwards' }
    );
    let live = true;
    const gone = () => live && onGone();
    out.onfinish = gone;
    // App in secondo piano: li' l'animazione non avvisa.
    const timer = setTimeout(gone, EXIT_MS + 120);
    return () => {
      live = false;
      clearTimeout(timer);
      out.cancel();
    };
    // Si anima solo quando la sezione entra o esce.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown, entering, leaving]);

  return (
    <div
      ref={ref}
      data-pane={leaving ? 'leaving' : 'open'}
      // Un tocco sulla sezione che sta uscendo non deve fare nulla.
      onClickCapture={leaving ? (e) => { e.preventDefault(); e.stopPropagation(); } : undefined}
      className="w-full will-change-transform"
    >
      {children}
    </div>
  );
});

/**
 * Le sezioni dell'app, una sopra l'altra nella stessa cella.
 *
 * `render(tab)` costruisce una sezione, `warm` elenca quelle da preparare
 * nei momenti liberi: al primo tocco sono gia' pronte.
 */
export function TabStack({ active, direction, allowed, warm, render, fallback }) {
  const reduce = useReducedMotion();
  const [view, setView] = useState({ active, leaving: null, moved: false });
  const [built, setBuilt] = useState([active]);

  let now = view;
  if (active !== view.active) {
    now = { active, leaving: view.active, moved: true };
    setView(now);
  }
  if (!built.includes(active)) setBuilt([...built, active]);

  // Una alla volta, e mai mentre una sezione sta entrando.
  const next = now.leaving ? undefined : warm.find((t) => !built.includes(t));
  useEffect(() => {
    if (!next) return undefined;
    let stop = null;
    const timer = setTimeout(() => {
      stop = whenIdle(() => startTransition(() => setBuilt((b) => (b.includes(next) ? b : [...b, next]))));
    }, 350);
    return () => {
      clearTimeout(timer);
      stop?.();
    };
  }, [next]);

  const gone = useRef(() => setView((v) => (v.leaving ? { ...v, leaving: null } : v))).current;

  return (
    <div className="tab-stack">
      {allowed
        .filter((tab) => tab === active || built.includes(tab))
        .map((tab) => {
          const isActive = tab === now.active;
          const leaving = tab === now.leaving;
          return (
            <Activity key={tab} mode={isActive || leaving ? 'visible' : 'hidden'}>
              <Pane
                shown={isActive || leaving}
                entering={isActive && now.moved}
                leaving={leaving}
                direction={direction}
                reduce={reduce}
                onGone={gone}
              >
                <Suspense fallback={fallback}>{render(tab)}</Suspense>
              </Pane>
            </Activity>
          );
        })}
    </div>
  );
}
