import { useEffect, useState } from 'react';
import type { ThemeMode } from '../domain/types';
import { getMeta, setThemeMeta } from '../db/repository';

function resolveTheme(mode: ThemeMode): 'dark' | 'light' {
  if (mode === 'system') {
    return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  }
  return mode;
}

export function useTheme() {
  const [mode, setMode] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('ev_garage_theme_mode');
    if (saved === 'dark' || saved === 'light' || saved === 'system') return saved;
    return 'dark';
  });

  useEffect(() => {
    getMeta('theme').then((saved) => {
      if (saved === 'dark' || saved === 'light' || saved === 'system') {
        setMode(saved);
      }
    });
  }, []);

  useEffect(() => {
    const apply = () => {
      const resolved = resolveTheme(mode);
      document.documentElement.setAttribute('data-theme', resolved);
      const metaTheme = document.querySelector('meta[name="theme-color"]');
      if (metaTheme) {
        metaTheme.setAttribute('content', resolved === 'dark' ? '#0f172a' : '#f1f5f9');
      }
    };

    apply();
    localStorage.setItem('ev_garage_theme_mode', mode);

    if (mode === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: light)');
      mq.addEventListener('change', apply);
      return () => mq.removeEventListener('change', apply);
    }
  }, [mode]);

  const setThemeMode = async (next: ThemeMode) => {
    setMode(next);
    await setThemeMeta(next);
  };

  const toggleTheme = async () => {
    const resolved = resolveTheme(mode);
    const next: ThemeMode = resolved === 'dark' ? 'light' : 'dark';
    await setThemeMode(next);
  };

  const resolvedTheme = typeof window !== 'undefined' ? resolveTheme(mode) : 'dark';

  return { mode, resolvedTheme, setThemeMode, toggleTheme };
}
