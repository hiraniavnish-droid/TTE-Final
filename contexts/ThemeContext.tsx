
import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { ThemeMode } from '../types';
import { localStore } from '../lib/browserStorage';

export type ThemePreference = 'light' | 'dark' | 'luxe' | 'system';

interface ThemeContextType {
  quiet: boolean;
  setQuiet: (value:boolean) => void;
  theme: ThemeMode;
  preference: ThemePreference;
  setTheme: (theme: ThemePreference) => void;
  getGlassClass: (opacity?: string) => string;
  getTextColor: () => string;
  getSecondaryTextColor: () => string;
  getCardBg: () => string;
  getInputClass: () => string;
  getBorderClass: () => string;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [preference, setTheme] = useState<ThemePreference>(() => {
    const stored = localStore.getItem('tte:theme');
    if (stored === 'dark' || stored === 'ocean') return 'dark';
    if (stored === 'light' || stored === 'luxe' || stored === 'system') return stored;
    return window.location.hostname === 'ttecrm-luxe-preview.vercel.app' ? 'luxe' : 'system';
  });
  const [quiet, setQuiet] = useState(() => localStore.getItem('tte:quiet') === 'true');
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduced(query.matches);
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);
  React.useLayoutEffect(() => {
    document.documentElement.dataset.motion = quiet || reduced ? 'quiet' : 'full';
    localStore.setItem('tte:quiet', String(quiet));
  }, [quiet, reduced]);
  const [systemDark, setSystemDark] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches);
  useEffect(() => {
    const query = window.matchMedia('(prefers-color-scheme: dark)');
    const sync = () => setSystemDark(query.matches);
    query.addEventListener('change', sync);
    sync();
    return () => query.removeEventListener('change', sync);
  }, []);
  const theme: ThemeMode = preference === 'system' ? (systemDark ? 'dark' : 'light') : preference === 'luxe' ? 'dark' : preference;
  React.useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.appearance = preference;
    localStore.setItem('tte:theme', preference);
  }, [theme, preference]);

  const getGlassClass = () => 'bg-[var(--crm-surface)] border border-[var(--crm-border)] rounded-2xl shadow-sm';
  const getTextColor = () => 'text-[color:var(--crm-text)] tracking-tight';
  const getSecondaryTextColor = () => 'text-[color:var(--crm-muted)] font-normal';
  const getCardBg = getGlassClass;
  const getInputClass = () => 'bg-[var(--crm-surface)] border border-[var(--crm-border)] text-[color:var(--crm-text)] rounded-lg focus-visible:outline-2 focus-visible:outline-[var(--crm-accent)] placeholder:text-[color:var(--crm-muted)] transition-colors';
  const getBorderClass = () => 'border-[var(--crm-border)]';

  return (
    <ThemeContext.Provider value={{
      quiet, setQuiet, theme,
      preference,
      setTheme,
      getGlassClass,
      getTextColor,
      getSecondaryTextColor,
      getCardBg,
      getInputClass,
      getBorderClass
    }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used within a ThemeProvider');
  return context;
};
