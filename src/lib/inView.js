/**
 * Un solo osservatore per tutti gli elementi che si animano quando
 * entrano nello schermo: mette `data-seen` una volta, il resto e' CSS.
 * Uso: <div ref={whenSeen}>.
 */
let observer;

export function whenSeen(el) {
  if (!el || 'seen' in el.dataset) return undefined;
  if (typeof IntersectionObserver === 'undefined') {
    el.dataset.seen = '';
    return undefined;
  }
  observer ??= new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        target.dataset.seen = '';
        observer.unobserve(target);
      }
    },
    { rootMargin: '-20px' }
  );
  observer.observe(el);
  return () => observer.unobserve(el);
}
