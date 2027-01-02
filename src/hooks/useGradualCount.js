import { startTransition, useEffect, useState } from 'react';

const FIRST = 8;
const STEP = 8;

/**
 * Quante card costruire adesso. Le prime si vedono subito; le altre, che
 * stanno fuori dallo schermo, arrivano a gruppi nei momenti liberi, cosi'
 * aprire il catalogo non blocca le animazioni.
 */
export function useGradualCount(total) {
  const [count, setCount] = useState(FIRST);
  const missing = count < total;

  useEffect(() => {
    if (!missing) return undefined;
    const grow = () => startTransition(() => setCount((c) => c + STEP));
    // Il primo gruppo aspetta la fine del cambio di sezione.
    const wait = count === FIRST ? 420 : 24;
    let idle = 0;
    const timer = setTimeout(() => {
      if (window.requestIdleCallback) idle = window.requestIdleCallback(grow, { timeout: 300 });
      else grow();
    }, wait);
    return () => {
      clearTimeout(timer);
      if (idle) window.cancelIdleCallback(idle);
    };
  }, [count, missing]);

  return { count, complete: !missing };
}
