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

/**
 * Un elemento mosso da una o piu' molle insieme.
 * `css(valori)` restituisce il transform; `rest` e' lo scarto sotto cui
 * la molla si considera ferma.
 */
export class SpringTrack {
  constructor(el, css, config, values, rest) {
    this.el = el;
    this.css = css;
    this.config = config;
    this.rest = rest;
    this.run = null;
    this.set(values);
  }

  /** Valori e velocita' in questo istante, anche a meta' animazione. */
  now() {
    if (!this.run) return { values: this.values, speeds: this.speeds };
    const t = Math.min(this.run.anim.currentTime ?? 0, this.run.duration);
    const s = this.run.curves.map((at) => at(t));
    return { values: s.map((p) => p.x), speeds: s.map((p) => p.v) };
  }

  /** Va subito li' (dito che trascina, primo layout). */
  set(values, speeds = values.map(() => 0)) {
    this.values = values;
    this.speeds = speeds;
    this.target = values;
    this.el.style.transform = this.css(values);
    this.run?.anim.cancel();
    this.run = null;
  }

  /** Molla verso `target`, partendo da dove si trova e con che velocita'. */
  to(target) {
    if (target.every((v, i) => v === this.target[i]) && (this.run || this.speeds.every((v) => !v))) return;
    const { values, speeds } = this.now();
    const curves = target.map((to, i) => solve(this.config, values[i], to, speeds[i]));
    const frames = [];
    let duration = 0;
    for (; duration < 2000; duration += STEP) {
      const points = curves.map((at) => at(duration));
      frames.push({ transform: this.css(points.map((p) => p.x)) });
      if (duration > 0 && points.every((p, i) => Math.abs(p.x - target[i]) < this.rest && Math.abs(p.v) < this.rest * 20)) break;
    }
    frames.push({ transform: this.css(target) });
    duration += STEP;
    const previous = this.run?.anim;
    this.el.style.transform = this.css(target);
    const anim = this.el.animate(frames, { duration, easing: 'linear' });
    previous?.cancel();
    const run = { anim, curves, duration };
    this.run = run;
    this.target = target;
    anim.onfinish = () => {
      if (this.run !== run) return;
      this.run = null;
      this.values = target;
      this.speeds = target.map(() => 0);
    };
  }

  stop() {
    const { values, speeds } = this.now();
    this.set(values, speeds);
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
