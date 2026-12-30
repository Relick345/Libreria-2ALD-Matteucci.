import React, { useEffect, useRef, useState } from 'react';
import { animate, useReducedMotion } from 'motion/react';

/** Contatore con molla naturale (solo testo, nessun layout); statico con reduced-motion. */
export function AnimatedNumber({ value, className = '' }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(reduce ? value : 0);
  const current = useRef(reduce ? value : 0);

  useEffect(() => {
    if (reduce) {
      current.current = value;
      setShown(value);
      return undefined;
    }
    const controls = animate(current.current, value, {
      type: 'spring',
      stiffness: 110,
      damping: 19,
      mass: 0.9,
      onUpdate: (v) => {
        current.current = v;
        setShown(Math.round(v));
      },
    });
    return () => controls.stop();
  }, [value, reduce]);

  return <span className={`tabular-nums ${className}`}>{shown}</span>;
}
