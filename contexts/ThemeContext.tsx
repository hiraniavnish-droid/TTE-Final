
import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { ThemeMode } from '../types';
import { localStore } from '../lib/browserStorage';

type ThemePreference = 'light' | 'dark' | 'system';

interface ThemeContextType {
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
    return stored === 'light' ? 'light' : 'system';
  });
  const [systemDark, setSystemDark] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches);
  useEffect(() => {
    const query = window.matchMedia('(prefers-color-scheme: dark)');
    const sync = () => setSystemDark(query.matches);
    query.addEventListener('change', sync);
    sync();
    return () => query.removeEventListener('change', sync);
  }, []);
  const theme = preference === 'system' ? (systemDark ? 'dark' : 'light') : preference;
  React.useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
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
      theme,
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
