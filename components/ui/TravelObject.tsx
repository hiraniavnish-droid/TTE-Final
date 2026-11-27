import React from 'react';

export type TravelObjectKind =
  | 'compass' | 'suitcase' | 'tent' | 'passport' | 'balloon'
  | 'check' | 'chat' | 'coin' | 'map' | 'guide' | 'plane' | 'sun';

interface TravelObjectProps {
  kind: TravelObjectKind;
  size?: number;
  className?: string;
}

// Labels and interactions belong to the surrounding control. These cutouts
// remain interchangeable decorative layers on any theme or surface.
export function TravelObject({kind, size = 48, className = ''}: TravelObjectProps) {
  const path = '/travel-objects/' + kind;
  return <img
    className={('travel-object ' + className).trim()}
    src={path + '.webp'}
    srcSet={path + '-96.webp 96w, ' + path + '.webp 480w'}
    sizes={size + 'px'}
    width={size}
    height={size}
    draggable={false}
    decoding="async"
    alt=""
    aria-hidden="true"
  />;
}
