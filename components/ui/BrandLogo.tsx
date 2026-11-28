import React from 'react';
import './brand-logo.css';

type BrandTone = 'white' | 'navy' | 'ice';

interface BrandLogoProps {
  tone: BrandTone;
  iconOnly?: boolean;
  compactOnPhone?: boolean;
  alt?: string;
}

export function BrandLogo({ tone, iconOnly = false, compactOnPhone = false, alt = '' }: BrandLogoProps) {
  const suitcase = '/brand/suitcase-' + tone + '.png';
  if (iconOnly) {
    return <img className="tte-suitcase-logo" src={suitcase} width={225} height={199} alt={alt}/>;
  }
  const wordmark = <img className="tte-wordmark" src={'/brand/wordmark-' + tone + '.png'} width={1677} height={215} alt={alt}/>;
  if (!compactOnPhone) return wordmark;
  return (
    <picture className="tte-responsive-logo">
      <source media="(max-width: 350px)" srcSet={suitcase} width={225} height={199}/>
      {wordmark}
    </picture>
  );
}

export function BrandMotif({ className }: { className: string }) {
  return <img className={className} src="/brand/suitcase-ice.png" width={225} height={199} alt="" draggable={false}/>;
}
