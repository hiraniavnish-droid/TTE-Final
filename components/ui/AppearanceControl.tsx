import React from 'react';
import { flushSync } from 'react-dom';
import { Waves, Diamond, Monitor, Moon, Sun } from 'lucide-react';
import { useTheme } from '../../contexts/ThemeContext';

const appearances = [
  { value: 'light', label: 'Day', icon: Sun },
  { value: 'dark', label: 'Night', icon: Moon },
  { value: 'luxe', label: 'Luxe', icon: Diamond },
  { value: 'system', label: 'System', icon: Monitor },
] as const;

export function AppearanceControl({showLabel = true}: {showLabel?: boolean}) {
  const { preference, setTheme, quiet, setQuiet } = useTheme();
  function choose(value: typeof preference) {
    if (value === preference) return;
    if (document.startViewTransition && document.documentElement.dataset.motion === 'full') {
      document.startViewTransition(() => flushSync(() => setTheme(value)));
    } else setTheme(value);
  }
  return (
    <div className="appearance-control">
      {showLabel && <p>Appearance</p>}
      <div role="group" aria-label="Appearance" className="appearance-options">
        {appearances.map(({value, label, icon: Icon}) => (
          <button type="button" key={value} aria-pressed={preference === value} onClick={() => choose(value)}>
            <Icon size={16} aria-hidden="true"/>{label}
          </button>
        ))}
      </div>
      <button className="hz-quiet" type="button" role="switch" aria-checked={quiet} onClick={()=>setQuiet(!quiet)}>
        <Waves size={20}/><span>Reduce motion<small>Device preferences always apply</small></span><i/>
      </button>
    </div>
  );
}
