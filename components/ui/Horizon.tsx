import React from 'react';
import { useTheme } from '../../contexts/ThemeContext';

// Keep the landscape independent from the controls so scene changes never reset form state.
export function Horizon() {
  const {theme, preference} = useTheme();
  const scene = theme === 'light' ? 'dawn' : 'dusk';
  return <div className="hz-landscape" aria-hidden="true">
    <img key={scene} className="hz-panorama" fetchPriority="high" src={'/horizon/'+scene+'.webp'} alt="" draggable={false}/>
    <div className="hz-sky">
      {Array.from({length: 16}, (_,i) => <i key={i} style={{
        left: (7+i*23%88)+'%', top:(7+i*17%51)+'%',
        animationDelay: -(i*.83)+'s', animationDuration:(4+i%5)+'s'
      }}/>)}
    </div>
    {preference !== 'luxe' && <img className="hz-balloon" src="/travel-objects/balloon.webp" alt="" draggable={false}/>}
  </div>
}
