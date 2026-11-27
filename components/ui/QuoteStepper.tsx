import React, { useState } from 'react';
import { Minus, Plus } from 'lucide-react';

interface Props {
  label: string;
  value: number;
  set: (value: number) => void;
  min?: number;
  max?: number;
}

export function QuoteStepper({label, value, set, min = 0, max = 20}: Props) {
  const [direction, setDirection] = useState<'up' | 'down'>();
  function adjust(increment: number) {
    setDirection(increment > 0 ? 'up' : 'down');
    set(Math.max(min, Math.min(max, value + increment)));
  }
  return <div className="quote-stepper" data-direction={direction} role="group" aria-label={label}>
    <button type="button" disabled={value <= min} aria-label={`Decrease ${label}`} onClick={() => adjust(-1)}><Minus size={15}/></button>
    <output aria-live="polite" aria-label={label}><span key={value}>{value}</span></output>
    <button type="button" disabled={value >= max} aria-label={`Increase ${label}`} onClick={() => adjust(1)}><Plus size={15}/></button>
  </div>;
}
