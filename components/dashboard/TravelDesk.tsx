import React, { useState } from 'react';
import { ArrowRight, ArrowUpRight, Bell, CalendarDays, Clock3, PlaneTakeoff } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Modal } from '../ui/Modal';
import { AnimatedNumber } from '../ui/WorkspaceVisuals';
import { formatDate } from '../../utils/helpers';
import type { Lead, Reminder } from '../../types';
import './travel-desk.css';

type Queue = 'overdue' | 'waiting' | 'departing';
type Props = {
  name: string;
  ready: boolean;
  remindersReady: boolean;
  overdue: Reminder[];
  waiting: Lead[];
  departing: Lead[];
};

const queues = {
  overdue: { icon: Bell, label: 'Overdue tasks', empty: 'You’re up to date on tasks.' },
  waiting: { icon: Clock3, label: 'Idle over 24h', empty: 'Every open lead has had activity in the past day.' },
  departing: { icon: PlaneTakeoff, label: 'Departing soon', empty: 'No departures in the next seven days.' },
};

export function TravelDesk({ name, ready, remindersReady, overdue, waiting, departing }: Props) {
  const [queue, setQueue] = useState<Queue | null>(null);
  const [limit, setLimit] = useState(20);
  const today = new Date();
  const hour = today.getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const firstName = name.trim().split(/\s+/)[0] || 'Expert';
  const counts = { overdue: overdue.length, waiting: waiting.length, departing: departing.length };
  const items = queue === 'overdue' ? overdue.slice(0, limit).map(task => ({
    id: task.id, label: task.task, detail: 'Due ' + formatDate(task.dueDate), to: '/reminders',
  })) : queue ? (queue === 'waiting' ? waiting : departing).slice(0, limit).map(lead => ({
    id: lead.id, label: lead.name,
    detail: queue === 'waiting' ? 'Last activity ' + formatDate(lead.lastStatusUpdate || lead.createdAt) : formatDate(lead.tripDetails.startDate) + ' · ' + (lead.tripDetails.destination || 'Trip'),
    to: '/leads/' + encodeURIComponent(lead.id),
  })) : [];

  return (
    <>
      <section className="travel-desk" aria-label="Today’s overview">
        <div className="travel-desk-hero">
          <div className="travel-desk-map" aria-hidden="true"><i/><i/><i/></div>
          <img className="travel-desk-island" src="/studio-assets/world-kutch.webp" alt="" fetchPriority="high" />
          <div className="travel-desk-copy">
            <time dateTime={today.toLocaleDateString('sv-SE')}><CalendarDays size={14} />{today.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' })}</time>
            <h1>{greeting},<br/><strong>{firstName}.</strong></h1>
          </div>
        </div>
        <div className="travel-desk-queues">
          {(Object.keys(queues) as Queue[]).map(key => {
            const { icon: Icon, label } = queues[key];
            const available = key === 'overdue' ? remindersReady : ready;
            return <button key={key} type="button" aria-haspopup="dialog" disabled={!available} onClick={() => { setLimit(20); setQueue(key); }}>
              <span className="travel-desk-count"><Icon size={18}/>{available ? <AnimatedNumber value={counts[key]}/> : <span aria-label="Awaiting records">—</span>}<ArrowUpRight className="travel-desk-arrow" size={14}/></span>
              <span className="travel-desk-label">{label}</span>
            </button>;
          })}
        </div>
      </section>
      <Modal isOpen={!!queue} onClose={() => setQueue(null)} title={queue ? queues[queue].label : ''}>
        {queue && <div className="travel-desk-results">
          {items.length ? items.map(item => <Link key={item.id} to={item.to} onClick={() => setQueue(null)}>
            <span><strong>{item.label}</strong><small>{item.detail}</small></span><ArrowRight size={16}/>
          </Link>) : <p>{queues[queue].empty}</p>}
          {counts[queue] > limit && <button type="button" onClick={() => setLimit(n => n + 20)}>Show more</button>}
        </div>}
      </Modal>
    </>
  );
}
