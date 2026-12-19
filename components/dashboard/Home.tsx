import React, { lazy, Suspense } from 'react';
import { CalendarRange, Map, ChartNoAxesCombined, Sun } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { TravelDesk } from './TravelDesk';
import './field-workspace.css';

const Performance = lazy(() => import('../../pages/Dashboard').then(module => ({ default: module.Dashboard })));

export function Dashboard() {
  const [params, setParams] = useSearchParams();
  const reportParams = ['period', 'as', 'compare', 'from', 'to'];
  const performance = params.get('view') === 'performance' || reportParams.some(key => params.has(key));
  function selectView(showPerformance: boolean) {
    const next = new URLSearchParams(params);
    if (showPerformance) next.set('view', 'performance');
    else for (const key of ['view', ...reportParams]) next.delete(key);
    setParams(next);
  }
  return <div className="crm-dashboard field-workspace">
    <div className="field-mode">
      <div className="field-mode-switch" role="group" aria-label="Dashboard view">
        <button type="button" aria-pressed={!performance} onClick={() => selectView(false)}><Sun size={16}/>Today</button>
        <button type="button" aria-pressed={performance} onClick={() => selectView(true)}><ChartNoAxesCombined size={16}/>Performance</button>
      </div>
      <div className="hz-shortcuts">
        <Link to="/availability" aria-label="Availability"><CalendarRange size={16}/><span>Availability</span></Link>
        <Link to="/builder" aria-label="Build quote"><Map size={16}/><span>Build quote</span></Link>
      </div>
    </div>
    {performance ? <Suspense fallback={<p role="status" className="field-pending">Opening performance…</p>}><Performance/></Suspense> : <TravelDesk/>}
  </div>;
}
