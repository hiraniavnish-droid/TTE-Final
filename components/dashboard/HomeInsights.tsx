import React, { useMemo, useState } from 'react';
import { ArrowUpRight, ChartNoAxesCombined, MapPin, Workflow } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useLeads } from '../../contexts/LeadContext';
import { openStages, recentLeadInsights } from '../../lib/dashboardInsights';
import { dateLabel } from '../../lib/attendance';
import { AnimatedNumber, TrendChart } from '../ui/WorkspaceVisuals';
import { SegmentedControl } from '../ui/WorkspaceControls';
import './insights.css';

export function HomeInsights({today}: {today: string}) {
  const {user} = useAuth();
  const {leads, isLoading, loadError, retryLoad} = useLeads();
  const [period, setPeriod] = useState('7');
  const [metric, setMetric] = useState<'enquiries' | 'wins'>('enquiries');
  const {from, trend, pipeline, destinations} = useMemo<ReturnType<typeof recentLeadInsights>>(() => recentLeadInsights(leads, today, Number(period)), [leads, today, period]);
  const total = trend.reduce((sum, day) => sum + day[metric], 0);
  const open = openStages.reduce((sum, stage) => sum + pipeline[stage], 0);
  const range = '&from=' + from + '&to=' + today;
  const label = metric === 'enquiries' ? 'Enquiries' : 'Bookings won';
  return <section className="insights home-insights" aria-labelledby="home-insights-title">
    <header className="insights-heading">
      <span className="insights-icon"><ChartNoAxesCombined size={19} aria-hidden="true"/></span>
      <div><h2 id="home-insights-title">Performance at a glance</h2><p>{user?.role === 'admin' ? 'Team activity and current workload' : 'Your enquiry activity and current workload'}</p></div>
      {user?.role === 'admin' && <Link className="insights-link" to="/team-settings?section=insights">Team insights <ArrowUpRight size={15} aria-hidden="true"/></Link>}
    </header>
    {loadError ? <p role="status" className="insights-empty">Lead insights are unavailable. <button onClick={retryLoad}>Retry</button></p>
      : isLoading ? <p role="status" className="insights-empty">Loading lead insights…</p>
      : <div className="insights-home-grid">
        <section className="insights-card insights-trend" aria-label="Recent lead activity">
          <div className="insights-card-tools">
            <SegmentedControl label="Trend metric" value={metric} onChange={value=>setMetric(value as typeof metric)}
              options={[{value:'enquiries',label:'Enquiries'},{value:'wins',label:'Bookings won'}]}/>
            <SegmentedControl label="Activity period" value={period} onChange={setPeriod}
              options={[{value:'7',label:'7 days'},{value:'30',label:'30 days'}]}/>
          </div>
          <p className="insights-total"><AnimatedNumber value={total}/><span>{label} · {dateLabel(from)}–{dateLabel(today)}</span></p>
          <TrendChart title={metric === 'enquiries' ? 'Enquiries by day' : 'Bookings won by day'}
            description={metric === 'enquiries' ? 'Date each enquiry was created' : 'Same booking dates as the Performance report'}
            valueLabel={label} data={trend.map(day=>({label:dateLabel(day.day),value:day[metric]}))}/>
        </section>
        <div className="insights-home-side">
          <section className="insights-card" aria-labelledby="insights-pipeline-title">
            <div className="insights-card-head"><Workflow size={17} aria-hidden="true"/><div><h3 id="insights-pipeline-title">Open pipeline</h3><p>{open.toLocaleString('en-IN')} active now</p></div></div>
            <ul className="insights-bars">{openStages.map(stage=><li key={stage}>
              <Link to={'/leads?status='+encodeURIComponent(stage)}>
                <span>{stage}</span><span className="insights-bar" aria-hidden="true"><i style={{width: (open ? pipeline[stage] / open * 100 : 0)+'%'}}/></span>
                <b>{pipeline[stage].toLocaleString('en-IN')}</b><ArrowUpRight size={13} aria-hidden="true"/>
              </Link>
            </li>)}</ul>
          </section>
          <section className="insights-card" aria-labelledby="insights-destination-title">
            <div className="insights-card-head"><MapPin size={17} aria-hidden="true"/><div><h3 id="insights-destination-title">Most requested destinations</h3><p>New enquiries in the last {period} days</p></div></div>
            {destinations.length ? <ul className="insights-bars">{destinations.map(([destination,count])=><li key={destination}>
              <Link to={'/leads?destination='+encodeURIComponent(destination)+range}>
                <span>{destination}</span><span className="insights-bar" aria-hidden="true"><i style={{width: (count / destinations[0][1] * 100)+'%'}}/></span>
                <b>{count.toLocaleString('en-IN')}</b><ArrowUpRight size={13} aria-hidden="true"/>
              </Link>
            </li>)}</ul> : <p className="insights-empty">No named destinations in this period.</p>}
          </section>
        </div>
      </div>}
  </section>;
}
