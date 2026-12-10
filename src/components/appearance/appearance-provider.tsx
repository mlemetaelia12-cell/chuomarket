'use client';

import { createContext, useContext, useEffect, useMemo, useState } from 'react';

export type AppearanceMode = 'light' | 'dark' | 'system' | 'auto';
export type AppearancePreferences = {
  mode: AppearanceMode;
  darkStart: string;
  lightStart: string;
};

type AppearanceContextValue = {
  preferences: AppearancePreferences;
  setMode: (mode: AppearanceMode) => void;
  setSchedule: (field: 'darkStart' | 'lightStart', value: string) => void;
};

const STORAGE_KEY = 'chuobasket:appearance';
const DEFAULT_PREFERENCES: AppearancePreferences = {
  mode: 'system',
  darkStart: '19:00',
  lightStart: '06:00',
};

const AppearanceContext = createContext<AppearanceContextValue | null>(null);

function normalizeTime(value: unknown, fallback: string): string {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value)
    ? value
    : fallback;
}

function readPreferences(): AppearancePreferences {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const value = JSON.parse(raw) as Partial<AppearancePreferences>;
    const mode = value.mode === 'light' || value.mode === 'dark' || value.mode === 'auto' || value.mode === 'system'
      ? value.mode
      : 'system';
    return {
      mode,
      darkStart: normalizeTime(value.darkStart, DEFAULT_PREFERENCES.darkStart),
      lightStart: normalizeTime(value.lightStart, DEFAULT_PREFERENCES.lightStart),
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

function isDarkBySchedule(preferences: AppearancePreferences, now = new Date()): boolean {
  const [darkHour, darkMinute] = preferences.darkStart.split(':').map(Number);
  const [lightHour, lightMinute] = preferences.lightStart.split(':').map(Number);
  const start = darkHour * 60 + darkMinute;
  const end = lightHour * 60 + lightMinute;
  const current = now.getHours() * 60 + now.getMinutes();
  if (start === end) return true;
  return start > end ? current >= start || current < end : current >= start && current < end;
}

function resolveDark(preferences: AppearancePreferences, systemDark: boolean): boolean {
  if (preferences.mode === 'dark') return true;
  if (preferences.mode === 'light') return false;
  if (preferences.mode === 'auto') return isDarkBySchedule(preferences);
  return systemDark;
}

function applyTheme(dark: boolean): void {
  const theme = dark ? 'dark' : 'light';
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta) meta.content = dark ? '#081321' : '#f8f7fc';
}

export function AppearanceProvider({ children }: { children: React.ReactNode }) {
  const [preferences, setPreferences] = useState<AppearancePreferences>(DEFAULT_PREFERENCES);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setPreferences(readPreferences());
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const update = () => applyTheme(resolveDark(preferences, media.matches));
    update();
    media.addEventListener?.('change', update);
    const timer = window.setInterval(update, 30_000);
    return () => {
      media.removeEventListener?.('change', update);
      window.clearInterval(timer);
    };
  }, [preferences, ready]);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
    } catch {
      // Appearance remains active for this session when storage is unavailable.
    }
  }, [preferences, ready]);

  const value = useMemo<AppearanceContextValue>(() => ({
    preferences,
    setMode: (mode) => setPreferences((current) => ({ ...current, mode })),
    setSchedule: (field, value) => setPreferences((current) => ({ ...current, [field]: normalizeTime(value, current[field]) })),
  }), [preferences]);

  return <AppearanceContext.Provider value={value}>{children}</AppearanceContext.Provider>;
}

export function useAppearance(): AppearanceContextValue {
  const context = useContext(AppearanceContext);
  if (!context) throw new Error('useAppearance must be used inside AppearanceProvider.');
  return context;
}
