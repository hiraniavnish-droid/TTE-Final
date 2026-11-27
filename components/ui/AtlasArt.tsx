import React from 'react';
import './atlas-art.css';

export type AtlasObject =
  | 'terrain' | 'ticket' | 'compass' | 'wing'
  | 'inbox' | 'tags' | 'checklist' | 'calendar' | 'payment' | 'hotel-key'
  | 'luggage' | 'gears' | 'trophy' | 'camp' | 'statue' | 'resort'
  | 'terminal' | 'route' | 'map' | 'quotation' | 'chart' | 'bell';

interface AtlasArtProps {
  object: AtlasObject;
  size: number;
  className?: string;
}

export function AtlasArt({ object, size, className }: AtlasArtProps) {
  const path = '/atlas-art/' + object;
  const thumbnail = path + '-128.webp';
  const compact = size <= 64;
  return (
    <img
      className={className}
      src={compact ? thumbnail : path + '.webp'}
      srcSet={compact ? undefined : thumbnail + ' 128w, ' + path + '.webp 640w'}
      sizes={compact ? undefined : size + 'px'}
      width={size}
      height={size}
      alt=""
      draggable={false}
      decoding="async"
    />
  );
}

export function PageArt({ object, size = 56 }: Pick<AtlasArtProps, 'object'> & { size?: number }) {
  return <span className="atlas-page-mark" aria-hidden="true"><AtlasArt object={object} size={size}/></span>;
}
