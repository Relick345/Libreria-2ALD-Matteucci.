import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';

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

export function ThemeProvider({ children }) {
  const [themeMode, setThemeModeState] = useState(() => {
    try {
      const saved = localStorage.getItem(MODE_KEY);
      return saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'system';
    } catch {
      return 'system';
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

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mq) return;
    const onChange = (e) => setSystemTheme(e.matches ? 'dark' : 'light');
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const resolvedTheme = themeMode === 'system' ? systemTheme : themeMode;

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = resolvedTheme;
    root.dataset.accent = accent;
    root.style.colorScheme = resolvedTheme;

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', resolvedTheme === 'dark' ? '#0B0F1A' : '#F6F8FC');
    }
  }, [resolvedTheme, accent]);

  const setThemeMode = useCallback((mode) => {
    setThemeModeState(mode);
    try {
      localStorage.setItem(MODE_KEY, mode);
    } catch {
      // ignore
    }
  }, []);

  const setAccent = useCallback((nextAccent) => {
    setAccentState(nextAccent);
    try {
      localStorage.setItem(ACCENT_KEY, nextAccent);
    } catch {
      // ignore
    }
  }, []);

  const toggleQuickTheme = useCallback(() => {
    setThemeMode(resolvedTheme === 'dark' ? 'light' : 'dark');
  }, [resolvedTheme, setThemeMode]);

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
