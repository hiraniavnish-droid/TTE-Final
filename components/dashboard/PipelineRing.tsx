import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { openStages } from '../../lib/dashboardInsights';
import type { Lead } from '../../types';

export function PipelineRing({leads, ready, error}: {leads: Lead[], ready:boolean, error:boolean}) {
  const [active, highlight] = useState<number | null>(null);
  const counts = useMemo(() => {
    const totals = new Map<string, number>();
    for (const lead of leads) totals.set(lead.status, (totals.get(lead.status) || 0) + 1);
    return openStages.map(stage => totals.get(stage) || 0);
  }, [leads]);
  const total = counts.reduce((sum,v) => sum+v,0);
  let edge = 0;
  const stops = counts.map((count,i) => {
    const start = edge;
    edge += count / (total || 1) * 100;
    return 'var(--stage-'+i+') '+start+'% '+edge+'%';
  });
  return <section className="hz-pipeline" aria-label="Open pipeline">
    <header><h2>Open pipeline</h2><Link className="field-route-arrow" aria-label="Open lead board" to="/leads"><ArrowUpRight size={16}/></Link></header>
    {!ready ? <p role="status" className="field-pending">{error ? 'Pipeline unavailable' : 'Loading pipeline…'}</p> :
      <div className="hz-breakdown">
        <div className="hz-ring" style={{background: total ? 'conic-gradient('+stops.join(',')+')' : 'var(--crm-border)'}}>
          <div><strong key={active??-1}>{(active===null?total:counts[active]).toLocaleString('en-IN')}</strong>
            <small>{active===null?'Active':Math.round(counts[active]*100/(total || 1))+'%'}</small></div>
        </div>
        <div>{openStages.map((stage,i)=><Link key={stage} to={'/leads?status='+encodeURIComponent(stage)}
          onFocus={()=>highlight(i)} onBlur={()=>highlight(null)} onMouseEnter={()=>highlight(i)} onMouseLeave={()=>highlight(null)}>
          <i style={{background:'var(--stage-'+i+')'}}/>{stage}<b>{counts[i].toLocaleString('en-IN')}</b>
        </Link>)}</div>
      </div>}
  </section>;
}
