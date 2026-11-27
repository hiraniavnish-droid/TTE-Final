import React from 'react';
import { Minus, Plus } from 'lucide-react';

interface Props {
  label: string;
  value: number;
  set: (value: number) => void;
  min?: number;
  max?: number;
}

export function QuoteStepper({label, value, set, min = 0, max = 20}: Props) {
  return <div className="quote-stepper" role="group" aria-label={label}>
    <button type="button" disabled={value <= min} aria-label={`Decrease ${label}`} onClick={() => set(Math.max(min, value - 1))}><Minus size={15}/></button>
    <output aria-live="polite" aria-label={label}>{value}</output>
    <button type="button" disabled={value >= max} aria-label={`Increase ${label}`} onClick={() => set(Math.min(max, value + 1))}><Plus size={15}/></button>
  </div>;
}
