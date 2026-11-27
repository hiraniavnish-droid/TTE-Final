import React from 'react';

type AtlasObject = 'terrain' | 'ticket' | 'compass' | 'wing';

export function AtlasArt({object, size, className}: {object: AtlasObject; size: number; className?: string}) {
  const path = '/atlas-art/' + object;
  return (
    <img
      className={className}
      src={path + '.webp'}
      srcSet={path + '-128.webp 128w, ' + path + '.webp 640w'}
      sizes={size + 'px'}
      width={size}
      height={size}
      alt=""
      draggable={false}
      decoding="async"
    />
  );
}
