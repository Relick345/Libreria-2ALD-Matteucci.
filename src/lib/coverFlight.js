// Ricorda da quale copertina e' partito l'ultimo tocco: la scheda del
// libro la fa volare da li' fino al suo posto.
let origin = null;

export function setFlightOrigin(el) {
  const r = el?.getBoundingClientRect();
  origin = r?.width ? { x: r.left, y: r.top, width: r.width, height: r.height, at: Date.now() } : null;
}

/** Listener globale in capture: cerca la copertina della card toccata. */
export function trackCoverClick(event) {
  let node = event.target instanceof Element ? event.target : null;
  while (node && node.tagName !== 'MAIN' && node !== document.body) {
    if (node.classList.contains('book-cover')) return setFlightOrigin(node);
    const covers = node.querySelectorAll('.book-cover');
    if (covers.length === 1) return setFlightOrigin(covers[0]);
    if (covers.length > 1) break;
    node = node.parentElement;
  }
  return undefined;
}

/** Origine valida solo se recente (lascia il tempo di scaricare la scheda). */
export function getFlightOrigin() {
  return origin && Date.now() - origin.at < 2000 ? origin : null;
}
