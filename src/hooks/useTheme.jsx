import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { flushSync } from 'react-dom';

const ThemeContext = createContext(null);

const MODE_KEY = 'libreria_theme_mode';
const ACCENT_KEY = 'libreria_accent';

export const ACCENT_OPTIONS = [
  { id: 'indigo', label: 'Indaco', color: '#4F46E5' },
  { id: 'blue', label: 'Oceano', color: '#2563EB' },
  { id: 'emerald', label: 'Smeraldo', color: '#059669' },
  { id: 'amber', label: 'Ambra', color: '#D97706' },
  { id: 'rose', label: 'Lampone', color: '#E11D48' },
  { id: 'violet', label: 'Viola', color: '#7C3AED' },
];

function getSystemTheme() {
  if (typeof window === 'undefined') return 'light';
  return window.matchMedia?.('(prefers-color-scheme: dark)')?.matches ? 'dark' : 'light';
}

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

/* Applica tema/accento al DOM in modo sincrono. Serve dentro la callback
   di startViewTransition: lo snapshot "nuovo" deve gia' vedere i colori
   nuovi, quindi non possiamo aspettare l'useEffect post-render. */
function applyThemeToDom(resolvedTheme, accent) {
  const root = document.documentElement;
  root.dataset.theme = resolvedTheme;
  root.dataset.accent = accent;
  root.style.colorScheme = resolvedTheme;
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', resolvedTheme === 'dark' ? '#0B0F1A' : '#F6F8FC');
  }
}

/* Origine del reveal circolare: il punto del toggle premuto (header o
   AuthScreen passano l'evento click). Click da tastiera (detail 0,
   coordinate 0,0) o chiamate senza evento (profilo): centro in alto. */
function setRevealOrigin(event) {
  const root = document.documentElement;
  const hasPoint =
    event && typeof event.clientX === 'number' && event.detail !== 0 &&
    (event.clientX > 0 || event.clientY > 0);
  root.style.setProperty('--theme-x', hasPoint ? `${event.clientX}px` : '50%');
  root.style.setProperty('--theme-y', hasPoint ? `${event.clientY}px` : '12%');
}

export function ThemeProvider({ children }) {
  const [themeMode, setThemeModeState] = useState(() => {
    try {
      const saved = localStorage.getItem(MODE_KEY);
      return saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'light';
    } catch {
      return 'light';
    }
  });

  const [accent, setAccentState] = useState(() => {
    try {
      const saved = localStorage.getItem(ACCENT_KEY);
      return ACCENT_OPTIONS.some((a) => a.id === saved) ? saved : 'indigo';
    } catch {
      return 'indigo';
    }
  });

  const [systemTheme, setSystemTheme] = useState(getSystemTheme);
  const animatingRef = useRef(false);
  const fallbackTimerRef = useRef(null);

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mq) return;
    const onChange = (e) => setSystemTheme(e.matches ? 'dark' : 'light');
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const resolvedTheme = themeMode === 'system' ? systemTheme : themeMode;

  // Copre primo mount e cambi di tema di sistema (mode "system"):
  // applicazione diretta, nessuna animazione a sorpresa.
  useEffect(() => {
    applyThemeToDom(resolvedTheme, accent);
  }, [resolvedTheme, accent]);

  useEffect(() => () => clearTimeout(fallbackTimerRef.current), []);

  /* Esegue il cambio (state + DOM) con transizione:
     - View Transitions API: reveal circolare dal toggle, snapshot
       dell'intera pagina (niente flash, niente layout shift).
     - Fallback: classe .theme-animating per ~450ms, transizioni CSS
       solo su colori/superfici (vedi index.css).
     - prefers-reduced-motion: cambio istantaneo. */
  const runThemeChange = useCallback((apply, nextResolved, nextAccent, event) => {
    const commit = () => {
      flushSync(apply);
      applyThemeToDom(nextResolved, nextAccent);
    };

    if (prefersReducedMotion() || animatingRef.current) {
      commit();
      return;
    }

    if (typeof document !== 'undefined' && document.startViewTransition) {
      setRevealOrigin(event);
      animatingRef.current = true;
      try {
        const transition = document.startViewTransition(commit);
        const done = () => { animatingRef.current = false; };
        transition.finished.then(done, done);
        return;
      } catch {
        animatingRef.current = false;
        // cade nel fallback CSS sotto
      }
    }

    const root = document.documentElement;
    root.classList.add('theme-animating');
    // Forza un reflow cosi' la transizione parte dai colori vecchi.
    void root.offsetWidth;
    commit();
    clearTimeout(fallbackTimerRef.current);
    fallbackTimerRef.current = setTimeout(() => {
      root.classList.remove('theme-animating');
    }, 480);
  }, []);

  const setThemeMode = useCallback(
    (mode, event) => {
      const nextResolved = mode === 'system' ? systemTheme : mode;
      runThemeChange(
        () => {
          setThemeModeState(mode);
          try {
            localStorage.setItem(MODE_KEY, mode);
          } catch {
            // ignore
          }
        },
        nextResolved,
        accent,
        event
      );
    },
    [accent, systemTheme, runThemeChange]
  );

  const setAccent = useCallback(
    (nextAccent, event) => {
      runThemeChange(
        () => {
          setAccentState(nextAccent);
          try {
            localStorage.setItem(ACCENT_KEY, nextAccent);
          } catch {
            // ignore
          }
        },
        resolvedTheme,
        nextAccent,
        event
      );
    },
    [resolvedTheme, runThemeChange]
  );

  const toggleQuickTheme = useCallback(
    (event) => {
      setThemeMode(resolvedTheme === 'dark' ? 'light' : 'dark', event);
    },
    [resolvedTheme, setThemeMode]
  );

  return (
    <ThemeContext.Provider
      value={{
        themeMode,
        setThemeMode,
        resolvedTheme,
        accent,
        setAccent,
        toggleQuickTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme deve essere usato dentro ThemeProvider');
  return ctx;
}
