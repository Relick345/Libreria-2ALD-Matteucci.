// Copertine che volano: dalla card alla scheda, da un libro al vicino,
// dalla card allo zaino della barra in basso.
let origin = null;

const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export function setFlightOrigin(el) {
  const r = el?.getBoundingClientRect();
  origin = r?.width ? { x: r.left, y: r.top, width: r.width, height: r.height, at: Date.now() } : null;
}

/** Copertina della card che contiene `el` (null se nella card ce n'e' piu' d'una). */
export function coverNear(el) {
  let node = el instanceof Element ? el : null;
  while (node && node.tagName !== 'MAIN' && node !== document.body) {
    if (node.classList.contains('book-cover')) return node;
    const covers = node.querySelectorAll('.book-cover');
    if (covers.length) return covers.length === 1 ? covers[0] : null;
    node = node.parentElement;
  }
  return null;
}

/** Listener globale in capture: ricorda la copertina della card toccata. */
export function trackCoverClick(event) {
  const cover = coverNear(event.target);
  if (cover) setFlightOrigin(cover);
}

/** Origine valida solo se recente (lascia il tempo di scaricare la scheda). */
export function getFlightOrigin() {
  return origin && Date.now() - origin.at < 2000 ? origin : null;
}

/** Copia di una copertina che viaggia da dove si trova fino a `to`. */
function flyClone(cover, to, { start, lift = 0, spin = 0, duration = 520, fade = 1, easing }) {
  const from = start || cover.getBoundingClientRect();
  if (!from.width || reduced()) return Promise.resolve(false);
  const ghost = cover.cloneNode(true);
  ghost.setAttribute('aria-hidden', 'true');
  ghost.removeAttribute('role');
  ghost.classList.add('flying-cover');
  Object.assign(ghost.style, {
    left: `${from.left}px`,
    top: `${from.top}px`,
    width: `${from.width}px`,
    height: `${from.height}px`,
    margin: '0',
  });
  document.body.appendChild(ghost);
  const dx = to.left + to.width / 2 - (from.left + from.width / 2);
  const dy = to.top + to.height / 2 - (from.top + from.height / 2);
  const scale = to.width / from.width;
  const at = (p, s, r) => `translate3d(${dx * p}px, ${dy * p - (p === 1 ? 0 : lift)}px, 0) scale(${s}) rotate(${r}deg)`;
  const frames = lift
    ? [
        { transform: 'none', opacity: 1, easing: 'cubic-bezier(0.2, 0.7, 0.4, 1)' },
        { transform: at(0.14, 1.06, spin * 0.2), opacity: 1, offset: 0.34, easing: 'cubic-bezier(0.6, 0, 0.9, 0.6)' },
        { transform: at(1, scale, spin), opacity: fade },
      ]
    : [{ transform: 'none', opacity: 1 }, { transform: at(1, scale, spin), opacity: fade }];
  const anim = ghost.animate(frames, { duration, easing: easing || 'linear', fill: 'forwards' });
  return anim.finished.then(
    () => true,
    () => false
  ).finally(() => ghost.remove());
}

/**
 * Il libro salta nello zaino ("Miei libri") e lo zaino rimbalza.
 * Se la copertina e' fuori schermo parte da `fallback` (il pulsante toccato).
 */
export const flyToBackpack = (cover, fallback) => flyToDock('prestiti', cover, fallback);

/** Libro restituito: torna sullo scaffale ("Catalogo"). */
export const flyToShelf = (cover, fallback) => flyToDock('catalogo', cover, fallback);

async function flyToDock(tab, cover, fallback) {
  const target = [...document.querySelectorAll(`[data-dock="${tab}"]`)].find((el) => el.getBoundingClientRect().width);
  if (!cover || !target) return;
  const r = target.getBoundingClientRect();
  const size = 15;
  const to = { left: r.left + r.width / 2 - size / 2, top: r.top + r.height / 2 - size, width: size, height: size * 1.5 };
  const c = cover.getBoundingClientRect();
  let start;
  if (fallback && (c.bottom < 60 || c.top > window.innerHeight - 60)) {
    const f = fallback.getBoundingClientRect();
    start = { left: f.left + f.width / 2 - 36, top: f.top + f.height / 2 - 90, width: 72, height: 108 };
  }
  const landed = await flyClone(cover, to, { start, lift: 54, spin: 16, duration: 680, fade: 0.9 });
  if (!landed) return;
  try { navigator.vibrate?.(12); } catch { /* niente aptica */ }
  target.animate(
    [
      { transform: 'none' },
      { transform: 'translateY(4px) scale(1.18, 0.82)', offset: 0.25 },
      { transform: 'translateY(-7px) scale(0.92, 1.12)', offset: 0.55 },
      { transform: 'none' },
    ],
    { duration: 420, easing: 'ease-out' }
  );
}

/** Il libro che esce dalla scheda prende il posto del vicino. */
export function flyAside(cover, side) {
  if (!cover) return;
  const r = cover.getBoundingClientRect();
  const width = 84;
  const left = side === 'left' ? -width : window.innerWidth;
  flyClone(cover, { left, top: r.top + r.height / 2 - width * 0.75, width, height: width * 1.5 }, {
    spin: side === 'left' ? -8 : 8,
    duration: 340,
    fade: 0.5,
    easing: 'cubic-bezier(0.3, 0.2, 0.3, 1)',
  });
}
