import React from 'react';

export const portraitCollections = [
  { label: 'Masculine', first: 13, last: 28 },
  { label: 'Feminine', first: 29, last: 44 },
  { label: 'Neutral', first: 45, last: 60 },
  { label: 'More styles', first: 61, last: 76 },
  { label: 'Originals', first: 1, last: 12 },
] as const;

const LEAD_PORTRAIT_COUNT = 76;
const ORIGINAL_PORTRAIT_COUNT = 12;

function portraitForRecord(seed: string, count: number) {
  let hash = 2166136261;
  for (let position = 0; position < seed.length; position++) {
    hash = Math.imul(hash ^ seed.charCodeAt(position), 16777619);
  }
  return (hash >>> 0) % count + 1;
}

export function leadPortraitId(seed: string, selected?: number) {
  if (typeof selected === 'number' && Number.isInteger(selected) && selected >= 1 && selected <= LEAD_PORTRAIT_COUNT) {
    return selected;
  }
  return portraitForRecord(seed, LEAD_PORTRAIT_COUNT);
}

export function portraitSrc(id: number) {
  return '/atlas-art/portrait-' + id + '.webp';
}

export function Portrait({ seed, selected, source }: { seed: string; selected?: number; source?: string }) {
  const [failedSource, setFailedSource] = React.useState('');
  const image = source ?? portraitSrc(selected ?? portraitForRecord(seed, ORIGINAL_PORTRAIT_COUNT));
  if (failedSource === image) return null;
  return <img src={image} className="crm-portrait" alt="" width={96} height={96}
    decoding="async" loading="lazy" draggable={false} onError={() => setFailedSource(image)}/>;
}
