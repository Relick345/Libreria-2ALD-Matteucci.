/** Nei momenti liberi, mai mentre un'animazione e' in corso. Restituisce come annullare. */
export function whenIdle(fn, timeout = 3000) {
  if (window.requestIdleCallback) {
    const id = window.requestIdleCallback(fn, { timeout });
    return () => window.cancelIdleCallback(id);
  }
  const id = setTimeout(fn, 800);
  return () => clearTimeout(id);
}
