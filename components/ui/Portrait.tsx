import React from 'react';

const PORTRAIT_COUNT = 12;

/** A stable illustration selected from the record key alone. */
export function Portrait({ seed }: { seed: string }) {
  const [failedSource, setFailedSource] = React.useState('');
  let hash = 2166136261;
  for (let position = 0; position < seed.length; position++) {
    hash = Math.imul(hash ^ seed.charCodeAt(position), 16777619);
  }
  const source = '/atlas-art/portrait-' + ((hash >>> 0) % PORTRAIT_COUNT + 1) + '.webp';
  if (failedSource === source) return null;
  return <img src={source} className="crm-portrait" alt="" width={96} height={96}
    decoding="async" loading="lazy" draggable={false} onError={() => setFailedSource(source)}/>;
}
