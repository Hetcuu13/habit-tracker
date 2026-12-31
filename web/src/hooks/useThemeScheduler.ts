import { useEffect, useState } from 'react';
import type { ThemeSettings } from '../types/habit';
import { timeToMinutes } from '../utils/date';

function getSystemTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function resolveScheduledTheme(settings: ThemeSettings, now: Date = new Date()): 'light' | 'dark' {
  if (settings.mode === 'light') return 'light';
  if (settings.mode === 'dark') return 'dark';
  if (settings.mode === 'system') return getSystemTheme();

  const currentMins = now.getHours() * 60 + now.getMinutes();
  const lightMins = timeToMinutes(settings.lightStart) ?? 6 * 60;  // 06:00
  const darkMins = timeToMinutes(settings.darkStart) ?? 18 * 60;   // 18:00

  if (lightMins < darkMins) {
    return currentMins >= lightMins && currentMins < darkMins ? 'light' : 'dark';
  }
  return currentMins >= darkMins && currentMins < lightMins ? 'dark' : 'light';
}

export function useThemeScheduler(themeSettings: ThemeSettings) {
  const [resolvedTheme, setResolvedTheme] = useState<'light' | 'dark'>(() =>
    resolveScheduledTheme(themeSettings)
  );

  useEffect(() => {
    const apply = () => {
      const next = resolveScheduledTheme(themeSettings, new Date());
      setResolvedTheme(next);
      const root = document.documentElement;
      if (next === 'dark') {
        root.classList.add('dark');
      } else {
        root.classList.remove('dark');
      }
      const metaTheme = document.querySelector('meta[name="theme-color"]');
      if (metaTheme) {
        metaTheme.setAttribute('content', next === 'dark' ? '#111211' : '#FAF9F6');
      }
    };

    apply();

    const mql =
      typeof window !== 'undefined' && window.matchMedia
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : null;
    const handleSystemChange = () => {
      if (themeSettings.mode === 'system') apply();
    };
    mql?.addEventListener('change', handleSystemChange);

    const timer = window.setInterval(apply, 30_000);
    return () => {
      window.clearInterval(timer);
      mql?.removeEventListener('change', handleSystemChange);
    };
  }, [themeSettings.mode, themeSettings.lightStart, themeSettings.darkStart]);

  return resolvedTheme;
}
