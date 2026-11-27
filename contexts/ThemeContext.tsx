
import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { ThemeMode } from '../types';
import { localStore } from '../lib/browserStorage';

interface ThemeContextType {
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  getGlassClass: (opacity?: string) => string;
  getTextColor: () => string;
  getSecondaryTextColor: () => string;
  getCardBg: () => string;
  getInputClass: () => string;
  getBorderClass: () => string;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const stored = localStore.getItem('tte:theme');
    return stored === 'dark' || stored === 'ocean' ? stored : 'light';
  });
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStore.setItem('tte:theme', theme);
  }, [theme]);

  const getGlassClass = () => 'bg-[var(--crm-surface)] border border-[var(--crm-border)] rounded-2xl shadow-sm';
  const getTextColor = () => 'text-[color:var(--crm-text)] tracking-tight';
  const getSecondaryTextColor = () => 'text-[color:var(--crm-muted)] font-normal';
  const getCardBg = getGlassClass;
  const getInputClass = () => 'bg-[var(--crm-surface)] border border-[var(--crm-border)] text-[color:var(--crm-text)] rounded-lg focus-visible:outline-2 focus-visible:outline-[var(--crm-accent)] placeholder:text-[color:var(--crm-muted)] transition-colors';
  const getBorderClass = () => 'border-[var(--crm-border)]';

  return (
    <ThemeContext.Provider value={{
      theme,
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
