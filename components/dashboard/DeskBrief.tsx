import React from 'react';
import { ArrowDownRight, ArrowUpRight, CalendarDays, MapPin, MessagesSquare, PlaneTakeoff } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Horizon } from '../ui/Horizon';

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
    queue?.scrollIntoView({block:'nearest',behavior: document.documentElement.dataset.motion === 'quiet' ? 'auto' : 'smooth'});
  }
  return <section className="hz-brief" aria-label="Daily brief">
    <Horizon/>
    <time dateTime={date}><CalendarDays size={15}/>{dateLabel}</time>
    <h1>{greeting}, <em>{name}.</em></h1>
    <div className="hz-tickets">
      <Link to={'/leads?from='+date+'&to='+date}>
        <MessagesSquare size={18}/><span>Enquiries today<b>{enquiries?.toLocaleString('en-IN') ?? status}</b></span><ArrowUpRight size={15}/>
      </Link>
      <button onClick={openDepartures}>
        <PlaneTakeoff size={18}/><span>Departures · 7 days<b>{departures?.toLocaleString('en-IN') ?? status}</b></span><ArrowDownRight size={15}/>
      </button>
    </div>
    <span className="hz-location"><MapPin size={13}/>White Rann, Kutch</span>
  </section>;
}
