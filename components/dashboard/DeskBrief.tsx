import React, { useState } from 'react';
import { ArrowRight, CalendarDays } from 'lucide-react';
import { Link } from 'react-router-dom';
import { TravelObject } from '../ui/TravelObject';
import './desk-brief.css';

type BriefView = 'enquiries' | 'departures';

interface Props {
  date: string;
  dateLabel: string;
  greeting: string;
  name: string;
  enquiries: number | null;
  departures: number | null;
  unavailable: boolean;
}

export function DeskBrief({ date, dateLabel, greeting, name, enquiries, departures, unavailable }: Props) {
  const [view, setView] = useState<BriefView>('enquiries');
  const isEnquiries = view === 'enquiries';
  const count = isEnquiries ? enquiries : departures;
  const countLabel = isEnquiries
    ? `new enquir${count === 1 ? 'y' : 'ies'} today`
    : `departure${count === 1 ? '' : 's'} in 7 days`;
  const readout = <><b>{count?.toLocaleString('en-IN')}</b> {countLabel} <ArrowRight size={15} aria-hidden="true"/></>;
  return <section className="desk-brief field-hero" data-view={view} aria-label="Daily brief">
    <div className="brief-atmosphere" aria-hidden="true"><i/><i/></div>
    <div className="brief-copy">
      <time dateTime={date}><CalendarDays size={15} aria-hidden="true"/>{dateLabel}</time>
      <h1>{greeting},<br/><em>{name}.</em></h1>
      <div className="brief-switch" role="group" aria-label="Daily brief view">
        <span aria-hidden="true"/>
        <button type="button" aria-pressed={isEnquiries} onClick={() => setView('enquiries')}>Enquiries</button>
        <button type="button" aria-pressed={!isEnquiries} onClick={() => setView('departures')}>Departures</button>
      </div>
      <div className="brief-readout" aria-live="polite" aria-atomic="true">
        {count === null ? <span>{unavailable ? 'Figures unavailable' : 'Loading figures…'}</span> : isEnquiries
          ? <Link to={'/leads?from=' + date + '&to=' + date}>{readout}</Link>
          : <button type="button" onClick={() => {
            document.getElementById('field-departures')?.focus({ preventScroll: true });
            document.getElementById('field-departures')?.scrollIntoView({ block:'center', behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
          }}>{readout}</button>}
      </div>
    </div>
    <div className="brief-scene" aria-hidden="true">
      <div className="brief-orbit"/>
      <div className="brief-orbit inner"/>
      <div className="brief-plinth"><i/><i/><i/></div>
      <div key={view} className="brief-models">
        <div className="brief-back-model"><TravelObject kind={isEnquiries ? 'balloon' : 'tent'} size={78}/></div>
        <div className="brief-lead-model"><TravelObject kind={isEnquiries ? 'guide' : 'suitcase'} size={170}/></div>
        <div className="brief-front-model"><TravelObject kind={isEnquiries ? 'map' : 'passport'} size={88}/></div>
      </div>
    </div>
  </section>;
}
