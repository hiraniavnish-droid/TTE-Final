import React from 'react';
import { Diamond, Monitor, Moon, Sun } from 'lucide-react';
import { useTheme } from '../../contexts/ThemeContext';

const appearances = [
  { value: 'light', label: 'Day', icon: Sun },
  { value: 'dark', label: 'Night', icon: Moon },
  { value: 'luxe', label: 'Luxe', icon: Diamond },
  { value: 'system', label: 'System', icon: Monitor },
] as const;

export function AppearanceControl({showLabel = true}: {showLabel?: boolean}) {
  const { preference, setTheme } = useTheme();
  return (
    <div className="appearance-control">
      {showLabel && <p>Appearance</p>}
      <div role="group" aria-label="Appearance" className="appearance-options">
        {appearances.map(({value, label, icon: Icon}) => (
          <button type="button" key={value} aria-pressed={preference === value} onClick={() => setTheme(value)}>
            <Icon size={16} aria-hidden="true"/>{label}
          </button>
        ))}
      </div>
    </div>
  );
}
