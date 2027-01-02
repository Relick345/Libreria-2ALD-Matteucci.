/**
 * Molle calcolate prima e affidate al compositor.
 *
 * Stessa fisica di motion (stiffness, damping, mass), ma la curva viene
 * campionata subito in keyframe: l'animazione corre nella scheda grafica
 * e resta fluida anche mentre React costruisce la pagina nuova.
 */
const STEP = 1000 / 60;

/** Posizione e velocita' (unita'/s) della molla a `ms` dal via. */
function solve({ stiffness, damping, mass = 1 }, from, to, v0) {
  const w = Math.sqrt(stiffness / mass);
  const z = damping / (2 * Math.sqrt(stiffness * mass));
  const y0 = from - to;
  if (z < 1) {
    const wd = w * Math.sqrt(1 - z * z);
    const b = (v0 + z * w * y0) / wd;
    return (ms) => {
      const t = ms / 1000;
      const e = Math.exp(-z * w * t);
      const c = Math.cos(wd * t);
      const s = Math.sin(wd * t);
      return { x: to + e * (y0 * c + b * s), v: e * ((b * wd - z * w * y0) * c - (y0 * wd + z * w * b) * s) };
    };
  }
  // Smorzamento critico o oltre: nessun rimbalzo.
  const r = w * Math.sqrt(Math.max(z * z - 1, 1e-6));
  const r1 = -z * w + r;
  const r2 = -z * w - r;
  const a2 = (v0 - r1 * y0) / (r2 - r1);
  const a1 = y0 - a2;
  return (ms) => {
    const t = ms / 1000;
    const e1 = a1 * Math.exp(r1 * t);
    const e2 = a2 * Math.exp(r2 * t);
    return { x: to + e1 + e2, v: r1 * e1 + r2 * e2 };
  };
}

const SCRUB_MS = 1000;
const JELLY_MS = 45;

/**
 * Un elemento mosso da una molla.
 *
 * - `css(x, jelly)` restituisce il transform;
 * - `rest` e' lo scarto sotto cui la molla si considera ferma;
 * - `range` sono gli estremi che il dito puo' raggiungere;
 * - `stretch(velocita')`, se c'e', allunga l'elemento mentre corre e lo
 *   lascia tornare tondo quando frena, come una goccia.
 */
export class SpringTrack {
  constructor(el, css, config, value, { rest = 0.1, range, stretch } = {}) {
    this.el = el;
    this.css = css;
    this.config = config;
    this.rest = rest;
    this.range = range;
    this.stretch = stretch;
    this.run = null;
    this.scrub = null;
    this.set(value);
  }

  /** Valore, velocita' e allungamento in questo istante, anche a meta' corsa. */
  now() {
    if (!this.run) return { x: this.x, v: this.v, jelly: 0 };
    return this.run.at(Math.min(this.run.anim.currentTime ?? 0, this.run.duration));
  }

  /** Va subito li' (primo layout, telefono ruotato). */
  set(x) {
    this.x = x;
    this.v = 0;
    this.target = x;
    this.el.style.transform = this.css(x, 0);
    this.release();
  }

  /**
   * Segue il dito. Non scrive lo stile: sposta la testina di un'animazione
   * in pausa, cosi' il browser non ricontrolla la pagina a ogni frame.
   */
  drag(x, v = 0) {
    const [min, max] = this.range;
    const clamped = Math.min(max, Math.max(min, x));
    if (!this.scrub) {
      const steps = 24;
      const frames = Array.from({ length: steps + 1 }, (_, i) => ({
        transform: this.css(min + ((max - min) * i) / steps, 0),
      }));
      const anim = this.el.animate(frames, { duration: SCRUB_MS, easing: 'linear', fill: 'both' });
      anim.pause();
      this.scrub = anim;
      this.run?.anim.cancel();
      this.run = null;
    }
    this.scrub.currentTime = ((clamped - min) / (max - min)) * SCRUB_MS;
    this.x = clamped;
    this.v = v;
    this.target = null;
  }

  /** Molla verso `target`, partendo da dove si trova e con che velocita'. */
  to(target) {
    if (target === this.target) return;
    const start = this.now();
    const curve = solve(this.config, start.x, target, start.v);
    const at = (ms) => {
      const { x, v } = curve(ms);
      if (!this.stretch) return { x, v, jelly: 0 };
      // Parte dall'allungamento di adesso: mai uno scatto di forma.
      const old = Math.exp(-ms / JELLY_MS);
      return { x, v, jelly: this.stretch(v) * (1 - old) + start.jelly * old };
    };
    const frames = [];
    let duration = 0;
    for (; duration < 2000; duration += STEP) {
      const { x, v, jelly } = at(duration);
      frames.push({ transform: this.css(x, jelly) });
      if (duration > 0 && Math.abs(x - target) < this.rest && Math.abs(v) < this.rest * 20) break;
    }
    frames.push({ transform: this.css(target, 0) });
    duration += STEP;
    const previous = [this.run?.anim, this.scrub];
    this.el.style.transform = this.css(target, 0);
    const anim = this.el.animate(frames, { duration, easing: 'linear' });
    this.scrub = null;
    const run = { anim, at, duration };
    this.run = run;
    this.target = target;
    previous.forEach((a) => a?.cancel());
    anim.onfinish = () => {
      if (this.run !== run) return;
      this.run = null;
      this.x = target;
      this.v = 0;
    };
  }

  release() {
    this.run?.anim.cancel();
    this.scrub?.cancel();
    this.run = null;
    this.scrub = null;
  }

  stop() {
    this.set(this.now().x);
  }
}

/** Un passo di molla a mano, per quando l'obiettivo cambia a ogni frame. */
export function stepSpring({ stiffness, damping, mass = 1 }, x, v, to, dt) {
  const n = Math.max(1, Math.ceil(dt / 0.008));
  const h = dt / n;
  for (let i = 0; i < n; i++) {
    v += ((-stiffness * (x - to) - damping * v) / mass) * h;
    x += v * h;
  }
  return [x, v];
}

/**
 * Prima il disegno, poi il lavoro pesante: l'animazione appena partita
 * arriva alla scheda grafica e non aspetta la pagina nuova.
 */
export function afterPaint(fn) {
  let done = false;
  const once = () => {
    if (done) return;
    done = true;
    fn();
  };
  requestAnimationFrame(() => setTimeout(once, 0));
  // Scheda in secondo piano: li' requestAnimationFrame non scatta.
  setTimeout(once, 80);
}
