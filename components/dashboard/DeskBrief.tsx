import React from 'react';
import { ArrowDownRight, ArrowUpRight, CalendarDays, Inbox, PlaneTakeoff } from 'lucide-react';
import { Link } from 'react-router-dom';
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
  const status = unavailable ? 'Unavailable' : 'Loading…';
  function openDepartures() {
    const queue = document.getElementById('field-departures');
    queue?.focus({preventScroll: true});
    queue?.scrollIntoView({block: 'start'});
  }

  return (
    <section className="desk-brief field-hero" aria-label="Daily brief">
      <div className="brief-copy">
        <time dateTime={date}><CalendarDays size={15} aria-hidden="true"/>{dateLabel}</time>
        <h1>{greeting}, {name}.</h1>
      </div>
      <div className="brief-metrics">
        <div className="brief-metric">
          <Inbox size={18} aria-hidden="true"/>
          {enquiries === null
            ? <div><span>Enquiries today</span><small>{status}</small></div>
            : <Link to={'/leads?from=' + date + '&to=' + date}>
                <span>Enquiries today</span><strong>{enquiries.toLocaleString('en-IN')}</strong><ArrowUpRight size={17} aria-hidden="true"/>
              </Link>}
        </div>
        <div className="brief-metric">
          <PlaneTakeoff size={18} aria-hidden="true"/>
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
