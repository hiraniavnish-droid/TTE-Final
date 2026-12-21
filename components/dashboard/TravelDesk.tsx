import {QuickButton,ResumeGuests} from '../QuickDesk';
import { PageArt } from '../ui/AtlasArt';
import { LeadAvatar } from '../ui/UserAvatar';
import React, { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { PipelineRing } from './PipelineRing';
import { ArrowRight, ArrowUpRight, Check, ChevronLeft, ChevronRight, Phone, MessageCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useLeads } from '../../contexts/LeadContext';
import { useTasks } from '../../contexts/TaskContext';
import { businessDate } from '../../lib/dashboardPeriods';
import type { Lead } from '../../types';
import { Horizon } from '../ui/Horizon';

const HomeInsights = lazy(() => import('./HomeInsights').then(module => ({ default: module.HomeInsights })));

const day = 86_400_000;
const dateLabel = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short' });
const fullDate = new Intl.DateTimeFormat('en-IN', { timeZone:'Asia/Kolkata', weekday:'long', day:'numeric', month:'long' });
const timeLabel = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' });
const lastUpdate = (lead: Lead) => Date.parse(lead.lastStatusUpdate || lead.createdAt);
const tripDay = (lead: Lead) => lead.tripDetails.startDate?.slice(0, 10) || '';
const leadLink = (lead: Lead) => '/leads/' + encodeURIComponent(lead.id);

export function TravelDesk() {
  const { user } = useAuth();
  const { tasks: teamTasks } = useTasks();
  const { leads, reminders, isLoading, remindersReady, loadError, supportingLoadError } = useLeads();
  const [now, setNow] = useState(Date.now);
  const [selectedTask, selectTask] = useState<string>();
  const [moreAttention, setMoreAttention] = useState(false);
  const [moreDepartures, setMoreDepartures] = useState(false);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const today = businessDate(new Date(now));
  const leadsReady = !isLoading && !loadError;
  // Employee reminder visibility is derived from loaded lead ownership.
  const tasksReady = remindersReady && (user?.role === 'admin' || leadsReady);
  const queues = useMemo(() => {
    const until = businessDate(new Date(now + 7 * day));
    const open = leads.filter(lead => lead.status !== 'Won' && lead.status !== 'Lost');
    const waiting = open.filter(lead => now - lastUpdate(lead) >= day).sort((a, b) => lastUpdate(a) - lastUpdate(b));
    const departures = leads.filter(lead => lead.status === 'Won' && tripDay(lead) >= today && tripDay(lead) < until)
      .sort((a, b) => tripDay(a).localeCompare(tripDay(b)));
    const leadById = new Map(leads.map(lead => [lead.id, lead]));
    const tasks = reminders.filter(task => Number.isFinite(Date.parse(task.dueDate)));

    const queue = tasks.filter(task => !task.isCompleted && leadById.has(task.leadId)).sort((a, b) => Date.parse(a.dueDate) - Date.parse(b.dueDate));
    const fallback = waiting[0] || open[0];
    const startOfToday = Date.parse(today + 'T00:00:00+05:30');
    const enquiriesToday = leads.reduce((count, lead) => {
      const created = Date.parse(lead.createdAt);
      return count + Number(created >= startOfToday && created < startOfToday + day);
    }, 0);
    return { waiting, departures, queue, leadById, fallback, enquiriesToday };
  }, [now, today, leads, reminders]);
  const { waiting, departures, queue, leadById, fallback } = queues;
  const position = Math.max(0, queue.findIndex(item=>item.id===selectedTask));
  const next = queue[position];
  const nextLead = next && leadById.get(next.leadId);
  const dueToday = teamTasks.filter(task => {
    const visible = user?.role === 'admin' || task.assignedTo === user?.name || task.assignedBy === user?.name;
    return visible && task.dueDate?.slice(0, 10) === today;
  });
  const done = dueToday.filter(task => task.status === 'completed').length;
  const allTasksDone = dueToday.length > 0 && done === dueToday.length;
  const nextReady = leadsReady && tasksReady;
  const queueIncomplete = !nextReady && Boolean(loadError || supportingLoadError);
  const overdue = next && Date.parse(next.dueDate) < now;
  const actionLead = next ? nextLead : fallback;
  const phone = actionLead?.contact?.phone?.replace(/[^+0-9]/g,'');
  const date = new Date(now);
  const firstName = user?.name?.trim().split(/\s+/)[0] || 'there';
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone:'Asia/Kolkata', hour:'2-digit', hourCycle:'h23' }).format(date));
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  const week = useMemo(()=>{
    const days=Array.from({length:7},(_,i)=>({date:businessDate(new Date(now-(6-i)*day)),count:0}));
    const byDate=new Map(days.map(d=>[d.date,d]));
    for(const l of leads){
      const created=Date.parse(l.createdAt);
      if(!Number.isFinite(created)||created<now-8*day)continue;
      const point=byDate.get(businessDate(new Date(created)));
      if(point)point.count++;
    }
    return days;
  },[leads,today]);
  const peak=Math.max(1,...week.map(d=>d.count));
  return <div className="field-day studio">
    <div className="st-mast">
      <div><time>{fullDate.format(date)}</time><h1>{greeting}, <em>{firstName}.</em></h1></div>
      <ResumeGuests/>
    </div>
    <div className="st-grid">
    <div className="st-column">
    <section className="st-graph">
      <Link to={'/leads?from='+week[0].date+'&to='+today}><span>Enquiries · 7 days <ArrowUpRight size={17}/></span>
      <strong>{leadsReady?week.reduce((sum,d)=>sum+d.count,0).toLocaleString('en-IN'):'—'}</strong>
      <small>{leadsReady?queues.enquiriesToday+' new today':loadError?'Unavailable':'Loading…'}</small></Link>
      <div>{week.map(d=><Link key={d.date} aria-label={d.date+' · '+d.count+' enquiries'} to={'/leads?from='+d.date+'&to='+d.date}>
      <b>{leadsReady?d.count:'–'}</b><i style={{height:(4+60*d.count/peak)+'px'}}/><span>{new Date(d.date+'T12:00:00Z').toLocaleDateString('en-GB',{weekday:'short',timeZone:'Asia/Kolkata'})}</span></Link>)}</div>
    </section>
    <div className="field-action-row">
      <section className="field-next" aria-busy={!nextReady && !queueIncomplete} aria-label="Next action">
        <div className="field-next-status"><PageArt object="bell" size={42}/><h2>{next || !nextReady ? 'Next follow-up' : fallback ? 'Next enquiry' : 'Follow-ups'}</h2>
          {nextReady && next && <span className={'field-due'+(overdue?' is-due':'')}>{overdue ? 'Overdue' : businessDate(new Date(next.dueDate)) === today ? 'Today' : 'Scheduled'}</span>}
        </div>
        {!nextReady ? <p className="field-pending">{queueIncomplete ? 'Follow-up data is incomplete.' : 'Loading your work queue…'}</p> : <>
          <div className="hz-follow" key={next?.id || fallback?.id}>
          <h3 title={next?.task || fallback?.name}>{next?.task || fallback?.name || 'Your queue is clear.'}</h3>
          {(next || fallback) && <p>{next && nextLead && <span>{nextLead.name}</span>}{next && <span>{dateLabel.format(new Date(next.dueDate))} · {timeLabel.format(new Date(next.dueDate))}</span>}{!next && fallback && <span>{fallback.tripDetails.destination || fallback.status}</span>}</p>}
          </div>
          <div className="hz-follow-tools">
          <Link className="field-primary" to={actionLead ? leadLink(actionLead) : next ? '/reminders' : '/leads'}>{actionLead ? 'Open lead' : next ? 'Open tasks' : 'Browse leads'}<ArrowRight size={16}/></Link>
          {phone && <><a href={'tel:'+phone} aria-label="Call guest" title="Call guest"><Phone size={16}/></a>
            <a href={'https://wa.me/'+phone.replace(/\D/g,'')} target="_blank" rel="noreferrer" aria-label="WhatsApp guest" title="WhatsApp guest"><MessageCircle size={17}/></a></>}
          {actionLead && <QuickButton lead={actionLead}/>}
          {queue.length > 1 && <div className="hz-pager">
            <button disabled={!position} aria-label="Previous follow-up" onClick={()=>selectTask(queue[position-1].id)}><ChevronLeft size={15}/></button>
            <span aria-live="polite">{position+1} / {queue.length}</span>
            <button disabled={position===queue.length-1} aria-label="Next follow-up" onClick={()=>selectTask(queue[position+1].id)}><ChevronRight size={15}/></button>
          </div>}
          </div>
        </>}
      </section>

    </div>
    <div className="field-queues">
      <section aria-labelledby="field-attention-title" aria-busy={isLoading}>
        <header className="field-section-head"><div><PageArt object="tags" size={42}/><h2 id="field-attention-title">Needs attention</h2></div>{leadsReady && <span className="field-count">{waiting.length}</span>}</header>
        <p className="field-explainer">Open leads with no stage update in 24 hours.</p>
        {!leadsReady ? <p className="field-pending">{loadError ? 'Lead details are unavailable.' : 'Loading leads…'}</p> : !waiting.length ? <div className="field-empty"><Check size={18}/>All open leads are up to date.</div> : <ul>{waiting.slice(0,moreAttention ? 12 : 5).map(lead => <li key={lead.id}><Link to={leadLink(lead)}>
          <LeadAvatar lead={lead} size={36} className="field-avatar"/><span className="field-person"><b>{lead.name}</b><small>{lead.tripDetails.destination || lead.status}</small></span>
          <small className="hz-agent">{lead.assignedTo}</small><span className="field-age">{Math.floor((now-lastUpdate(lead))/day)}d</span><span className="field-route-arrow" aria-hidden="true"><ArrowUpRight size={14}/></span>
        </Link><QuickButton lead={lead}/></li>)}</ul>}
        {leadsReady && waiting.length > 5 && <div className="field-queue-more"><button onClick={()=>setMoreAttention(value => !value)} aria-expanded={moreAttention}>{moreAttention ? 'Show fewer' : 'Show more'}</button>{moreAttention && waiting.length>12 && <Link to="/leads">All leads <ArrowRight size={14}/></Link>}</div>}
      </section>
    </div></div>
    <div className="st-column">
    <div className="field-queues">
      <section id="field-departures" tabIndex={-1} aria-label="Departure list" aria-busy={isLoading}>
        <div className="st-photo"><Horizon/><div><span>Departures · 7 days</span><strong>{leadsReady?departures.length:"—"}</strong></div></div><header className="field-section-head"><div><PageArt object="terminal" size={42}/><h2>Departure list</h2></div>{leadsReady && <span className="field-count">{departures.length}</span>}</header>
        <p className="field-explainer">Confirmed trips departing in the next 7 days.</p>
        {!leadsReady ? <p className="field-pending">{loadError ? 'Departure details are unavailable.' : 'Loading departures…'}</p> : !departures.length ? <div className="field-empty field-empty-trip"><PageArt object="wing" size={42}/><span>No confirmed departures this week.</span></div> : <ul>{departures.slice(0,moreDepartures ? undefined : 3).map(lead => {
          const start = new Date(tripDay(lead) + 'T12:00:00+05:30');
          return <li key={lead.id}><Link to={leadLink(lead)}>
            <time className="field-date" dateTime={tripDay(lead)}><b>{start.getUTCDate()}</b><small>{start.toLocaleDateString('en-IN',{month:'short',timeZone:'Asia/Kolkata'})}</small></time>
            <span className="field-person"><b>{lead.tripDetails.destination || 'Trip departure'}</b><small>{lead.name}</small></span><small className="hz-agent">{lead.assignedTo}</small><span className="field-route-arrow" aria-hidden="true"><ArrowUpRight size={14}/></span>
          </Link></li>;
        })}</ul>}
        {leadsReady && departures.length > 3 && <div className="field-queue-more"><button onClick={()=>setMoreDepartures(value=>!value)} aria-expanded={moreDepartures}>{moreDepartures ? 'Show fewer' : 'Show all departures'}</button></div>}
      </section>
    </div>
    <div className="field-action-row">
      <PipelineRing leads={leads} ready={leadsReady} error={!!loadError}/>
      <section className={'field-progress' + (allTasksDone ? ' is-complete' : '')}>
        <header><PageArt object="checklist" size={42}/><h2>Today’s tasks</h2><Link to="/reminders" className="field-route-arrow" aria-label="View all tasks"><ArrowUpRight size={17} aria-hidden="true"/></Link></header>
        {dueToday.length ? <>
          <div className="field-progress-value"><strong>{done}</strong><span>of {dueToday.length} complete</span></div>
          <progress value={done} max={dueToday.length} aria-label="Tasks due today completed"/>
          {allTasksDone ? <div className="field-completion" role="status">
            <PageArt object="trophy" size={42}/>
            <span>All tasks due today are complete.</span>
          </div> : <p>{dueToday.length - done} remaining today</p>}
        </> : <Link to="/reminders" className="hz-clear">
          <img src="/atlas-art/trophy.webp" alt=""/><span>No tasks due today<small>View all tasks <ArrowRight size={13}/></small></span>
        </Link>}
      </section>
    </div></div>
    </div>
    <Suspense fallback={<p role="status" className="field-pending">Loading performance insights…</p>}><HomeInsights today={today}/></Suspense>
  </div>;
}
