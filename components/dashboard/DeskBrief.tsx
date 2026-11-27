import React from 'react';
import { ArrowDownRight, ArrowUpRight, CalendarDays } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BrandMotif } from '../ui/BrandLogo';
import { AtlasArt } from '../ui/AtlasArt';
import { useTheme } from '../../contexts/ThemeContext';
import './desk-brief.css';

interface Props {
  date: string;
  dateLabel: string;
  greeting: string;
  name: string;
  enquiries: number | null;
  departures: number | null;
  unavailable: boolean;
}

export function DeskBrief({date, dateLabel, greeting, name, enquiries, departures, unavailable}: Props) {
  const luxe = useTheme().preference === 'luxe';
  const status = unavailable ? 'Unavailable' : 'Loading…';
  function openDepartures() {
    const queue = document.getElementById('field-departures');
    queue?.focus({preventScroll: true});
    queue?.scrollIntoView({block: 'start'});
  }

  return (
    <section className="desk-brief field-hero" aria-label="Daily brief"
      onPointerMove={luxe ? event => {
        if (event.pointerType !== 'mouse' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const panel = event.currentTarget;
        const bounds = panel.getBoundingClientRect();
        panel.style.setProperty('--luxe-light-x', `${(event.clientX - bounds.left) / bounds.width * 100}%`);
        panel.style.setProperty('--luxe-light-y', `${(event.clientY - bounds.top) / bounds.height * 100}%`);
      } : undefined}>
      <div className="brief-copy">
        <time dateTime={date}><CalendarDays size={15} aria-hidden="true"/>{dateLabel}</time>
        <h1>{greeting}, {name}.</h1>
      </div>
      {luxe ? <div className="brief-atlas luxe-brief-art" aria-hidden="true">
        <img src="/luxe/onyx-compass.webp" alt="" width={1280} height={640} fetchPriority="high" draggable={false}/>
      </div> : <div className="brief-atlas" aria-hidden="true">
        <BrandMotif className="brief-brand-motif"/>
        <span className="brief-atlas-ring"/>
        <AtlasArt object="terrain" size={330} className="brief-atlas-terrain"/>
        <AtlasArt object="compass" size={112} className="brief-atlas-compass"/>
      </div>}
      <div className="brief-metrics">
        <div className="brief-metric">
          <AtlasArt object="ticket" size={64} className="brief-metric-art"/>
          {enquiries === null
            ? <div><span>Enquiries today</span><small>{status}</small></div>
            : <Link to={'/leads?from=' + date + '&to=' + date}>
                <span>Enquiries today</span><strong>{enquiries.toLocaleString('en-IN')}</strong><ArrowUpRight size={17} aria-hidden="true"/>
              </Link>}
        </div>
        <div className="brief-metric">
          <AtlasArt object="wing" size={64} className="brief-metric-art"/>
          {departures === null
            ? <div><span>Departures · Next 7 days</span><small>{status}</small></div>
            : <button type="button" onClick={openDepartures}>
                <span>Departures · Next 7 days</span><strong>{departures.toLocaleString('en-IN')}</strong><ArrowDownRight size={17} aria-hidden="true"/>
              </button>}
        </div>
      </div>
    </section>
  );
}
