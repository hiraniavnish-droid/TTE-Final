import React, {useEffect, useMemo, useState} from 'react';
import {ArrowUpRight, CalendarCheck, ChevronLeft, ChevronRight, Clock3, RefreshCw, TriangleAlert, Users} from 'lucide-react';
import {Link} from 'react-router-dom';
import {useAuth} from '../../contexts/AuthContext';
import {useLeads} from '../../contexts/LeadContext';
import {attendanceApi, dateLabel, duration, indiaDate, timeLabel, type AttendanceSnapshot, type Staff} from '../../lib/attendance';
import {monthlyAttendance, monthlySalesByOwner} from '../../lib/dashboardInsights';
import {formatCurrency} from '../../utils/helpers';
import {DataTable, MetricCard, TrendChart} from '../ui/WorkspaceVisuals';
import {SegmentedControl} from '../ui/WorkspaceControls';
import {UserAvatar} from '../ui/UserAvatar';
import './insights.css';

type SalesRow = Staff & {enquiries:number; wins:number; revenue:number};
type AttendanceEmployee = ReturnType<typeof monthlyAttendance>['employees'][number];
type DailyAttendanceRow = {person:Staff; cell:AttendanceEmployee['cells'][number]};
type MonthlyAttendanceRow = AttendanceEmployee & {checkIns:number; late:number; review:number; hours:number; leave:number};
type AttendanceMetric = 'check-ins' | 'late' | 'review';
const metricLabels: Record<AttendanceMetric, string> = {'check-ins':'Check-ins', late:'Late arrivals', review:'Needs review'};
const metricDescriptions: Record<AttendanceMetric, string> = {
  'check-ins':'Recorded check-ins by day', late:'Check-ins after the applicable shift start',
  review:'Missing punches, short hours, late reviews and explicit absences',
};
const monthLabel = (month: string) => new Date(month+'-01T12:00:00Z').toLocaleDateString('en-IN', {month:'long',year:'numeric',timeZone:'Asia/Kolkata'});

function StaffName({person}: {person:{name:string}}) {
  return <span className="insights-staff"><UserAvatar name={person.name} size={30}/><strong>{person.name}</strong></span>;
}

export function TeamInsights() {
  const {user, users} = useAuth();
  const {allLeads, isLoading, loadError, retryLoad} = useLeads();
  const today = indiaDate();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [employee, setEmployee] = useState('');
  const [selectedDay, setSelectedDay] = useState('');
  const [metric, setMetric] = useState<AttendanceMetric>('check-ins');
  const [refresh, setRefresh] = useState(0);
  const [result, setResult] = useState<{month:string; data?:AttendanceSnapshot; error?:string}>();
  const adminId = user?.role === 'admin' ? user.id : undefined;

  useEffect(() => {
    if (!adminId) return;
    let current = true;
    setResult(undefined);
    attendanceApi('snapshot', {month}).then((data: AttendanceSnapshot) => {
      if (!current) return;
      if (data.viewer?.role !== 'admin' || data.viewer.id !== adminId) {
        setResult({month,error:'Team attendance is only available to administrators.'});
        return;
      }
      setResult({month,data});
    }).catch((error: Error) => {
      if (current) setResult({month,error:error.message});
    });
    return () => { current = false; };
  }, [adminId, month, refresh]);

  const snapshot = result?.month === month ? result.data : undefined;
  const attendance = useMemo<ReturnType<typeof monthlyAttendance> | null>(() => snapshot ? monthlyAttendance(snapshot, month) : null, [snapshot, month]);
  const sales = useMemo<ReturnType<typeof monthlySalesByOwner>>(() => monthlySalesByOwner(adminId ? allLeads : [], month, today), [adminId, allLeads, month, today]);
  if (!adminId) return null;

  const roster = snapshot?.users || users;
  const selectedPerson = roster.find(person => person.id === employee);
  const rosterNames = new Set(roster.map(person=>person.name));
  const salesRows: SalesRow[] = roster.filter(person=>!selectedPerson || person.id===selectedPerson.id).map(person=>({
    ...person, ...(sales.get(person.name) ?? {enquiries:0,wins:0,revenue:0}),
  }));
  if (!selectedPerson) {
    const unassigned = sales.get('');
    if (unassigned) salesRows.push({id:'unassigned',name:'Unassigned',role:'agent',...unassigned});
    const former = [...sales].filter(([owner])=>owner && !rosterNames.has(owner));
    if (former.length) salesRows.push({id:'other',name:'Other owners',role:'agent',...former.reduce((sum,[,row])=>({
      enquiries:sum.enquiries+row.enquiries,wins:sum.wins+row.wins,revenue:sum.revenue+row.revenue,
    }),{enquiries:0,wins:0,revenue:0})});
  }
  const attendanceRows = (attendance?.employees || []).filter(row=>!selectedPerson || row.person.id===selectedPerson.id);
  const attendanceDays = attendance?.days || [];
  const changeMonth = (offset: number) => {
    const date = new Date(month + '-01T12:00:00Z');
    date.setUTCMonth(date.getUTCMonth() + offset);
    setMonth(date.toISOString().slice(0,7));
  };
  const selectableDays = attendanceDays.filter(day=>!snapshot?.startedOn || day>=snapshot.startedOn);
  const day = selectableDays.includes(selectedDay) ? selectedDay : selectableDays[selectableDays.length-1];
  const selectedIndex = attendanceDays.indexOf(day);
  const loggedHours = attendanceRows.reduce((total, row)=>total+row.cells.reduce((sum,cell)=>sum+cell.hours,0),0);
  const attendanceTrend = selectableDays.map(day => {
    const dateIndex = attendanceDays.indexOf(day);
    const value = attendanceRows.reduce((sum,row)=>{
      const cell = row.cells[dateIndex];
      return sum + Number(metric === 'check-ins' ? cell.checkedIn : metric === 'late' ? cell.late : cell.review);
    },0);
    return {label:dateLabel(day),value};
  });
  const reviewDays = attendanceRows.reduce((total,row)=>total+row.cells.filter(cell=>cell.review).length,0);
  const lateDays = attendanceRows.reduce((total,row)=>total+row.cells.filter(cell=>cell.late).length,0);
  const pending = attendanceRows.reduce((sum,row)=>sum+row.pending,0);
  const enquiryPeak = Math.max(1,...salesRows.map(row=>row.enquiries));
  const totalWins = salesRows.reduce((sum,row)=>sum+row.wins,0);

  return <section className="insights team-insights" aria-labelledby="team-insights-title">
    <header className="insights-heading">
      <span className="insights-icon"><Users size={19} aria-hidden="true"/></span>
      <div><h2 id="team-insights-title">Team insights</h2><p>{monthLabel(month)} · {selectedPerson?.name || 'All employees'}</p></div>
      <Link className="insights-link" to="/attendance">Open attendance <ArrowUpRight size={15} aria-hidden="true"/></Link>
    </header>
    <div className="insights-card insights-admin-filters">
      <div className="insights-month-control">
        <button type="button" className="insights-refresh" disabled={month <= '2020-01'} onClick={()=>changeMonth(-1)} aria-label="Previous team report month"><ChevronLeft size={16} aria-hidden="true"/></button>
        <label>Report month<input type="month" min="2020-01" max={today.slice(0,7)} value={month} onChange={event=>{
          const value=event.target.value;
          if (/^\d{4}-(0[1-9]|1[0-2])$/.test(value) && value>='2020-01' && value<=today.slice(0,7)) setMonth(value);
        }}/></label>
        <button type="button" className="insights-refresh" disabled={month >= today.slice(0,7)} onClick={()=>changeMonth(1)} aria-label="Next team report month"><ChevronRight size={16} aria-hidden="true"/></button>
      </div>
      <label>Employee<select value={employee} onChange={event=>setEmployee(event.target.value)}>
        <option value="">All employees</option>{roster.map(person=><option key={person.id} value={person.id}>{person.name}</option>)}
      </select></label>
      <button type="button" className="insights-refresh" onClick={()=>setRefresh(value=>value+1)} aria-label="Refresh team attendance"><RefreshCw size={16} aria-hidden="true"/></button>
    </div>

    <div className="insights-team-metrics" aria-label="Team report summary">
      <MetricCard label="Bookings won" icon={CalendarCheck} featured value={!isLoading && !loadError ? totalWins : null} caption="Current owners · booking date"/>
      <MetricCard label="Recorded hours" icon={Clock3} value={selectableDays.length ? loggedHours : null} format={duration} caption="Completed check-ins and check-outs"/>
      <MetricCard label="Late arrivals" icon={Clock3} value={selectableDays.length ? lateDays : null} caption="Includes arrivals within the allowance"/>
      <MetricCard label="Attendance days to review" icon={TriangleAlert} value={selectableDays.length ? reviewDays : null} caption={snapshot ? pending+' pending requests' : undefined}/>
    </div>

    <div className="insights-admin-grid">
      <section className="insights-card" aria-labelledby="team-sales-title">
        <div className="insights-card-head"><Users size={17} aria-hidden="true"/><div><h3 id="team-sales-title">Sales by owner</h3><p>Enquiries created and bookings won in {monthLabel(month)}</p></div></div>
        {loadError ? <p role="status" className="insights-empty">Lead data is unavailable. <button onClick={retryLoad}>Retry</button></p>
          : isLoading ? <p role="status" className="insights-empty">Loading lead figures…</p>
          : <DataTable<SalesRow> label="Sales by owner" rows={salesRows} rowKey={row=>row.id} columns={[
            {key:'name',label:'Owner',render:row=><StaffName person={row}/>,sortValue:row=>row.name},
            {key:'enquiries',label:'Enquiries',render:row=><span className="insights-table-bar"><b>{row.enquiries}</b><span className="insights-bar" aria-hidden="true"><i style={{width:row.enquiries / enquiryPeak * 100+'%'}}/></span></span>,sortValue:row=>row.enquiries,align:'right'},
            {key:'wins',label:'Won',render:row=>row.wins,sortValue:row=>row.wins,align:'right'},
            {key:'revenue',label:'Booked value',render:row=>row.wins ? formatCurrency(row.revenue) : '₹0',sortValue:row=>row.revenue,align:'right'},
          ]}/>}
      </section>

      <section className="insights-card insights-trend" aria-label="Attendance trend">
        <div className="insights-card-tools"><SegmentedControl label="Attendance metric" value={metric} onChange={value=>setMetric(value as AttendanceMetric)}
          options={Object.entries(metricLabels).map(([value,label])=>({value,label}))}/></div>
        {!snapshot ? <p role="status" className="insights-empty">{result?.month===month && result.error ? <>{result.error} <button onClick={()=>setRefresh(value=>value+1)}>Retry</button></> : 'Loading team attendance…'}</p>
          : <TrendChart title="Attendance by day" description={metricDescriptions[metric]} valueLabel={metricLabels[metric]} data={attendanceTrend}/>}
      </section>
    </div>

    {snapshot && <>
      <section className="insights-card" aria-labelledby="attendance-month-title">
        <div className="insights-card-head"><CalendarCheck size={17} aria-hidden="true"/><div><h3 id="attendance-month-title">Attendance by employee</h3><p>{attendanceDays.length ? 'Through '+dateLabel(attendanceDays[attendanceDays.length-1])+' · excludes future dates' : 'No elapsed dates in this month'}</p></div></div>
        <DataTable<MonthlyAttendanceRow> label="Attendance by employee" emptyTitle="No tracked attendance dates" emptyDescription="Choose a month with recorded attendance." rows={(selectableDays.length ? attendanceRows : []).map(row=>({
          ...row, checkIns:row.cells.filter(cell=>cell.checkedIn).length, late:row.cells.filter(cell=>cell.late).length,
          review:row.cells.filter(cell=>cell.review).length, hours:row.cells.reduce((sum,cell)=>sum+cell.hours,0),
          leave:row.cells.reduce((sum,cell)=>sum+cell.leave,0),
        }))} rowKey={row=>row.person.id} columns={[
          {key:'name',label:'Employee',render:row=><StaffName person={row.person}/>,sortValue:row=>row.person.name},
          {key:'checkins',label:'Check-ins',render:row=>row.checkIns,sortValue:row=>row.checkIns,align:'right'},
          {key:'hours',label:'Recorded hours',render:row=>duration(row.hours),sortValue:row=>row.hours,align:'right'},
          {key:'late',label:'Late arrivals',render:row=>row.late,sortValue:row=>row.late,align:'right'},
          {key:'leave',label:'Approved leave days',render:row=>row.leave,sortValue:row=>row.leave,align:'right'},
          {key:'review',label:'Days to review',render:row=><span className="insights-status" data-tone={row.review?'amber':'neutral'}>{row.review}</span>,sortValue:row=>row.review,align:'right'},
        ]}/>
      </section>
      <section className="insights-card" aria-labelledby="attendance-day-title">
        <div className="insights-card-head"><Clock3 size={17} aria-hidden="true"/><div><h3 id="attendance-day-title">Daily attendance</h3><p>Recorded punches and attendance status in IST</p></div>
          {day && <label className="insights-date-field"><span className="sr-only">Attendance date</span><input type="date" value={day} min={selectableDays[0]} max={selectableDays[selectableDays.length-1]} onChange={event=>setSelectedDay(event.target.value)}/></label>}
        </div>
        {day ? <DataTable<DailyAttendanceRow> label="Daily attendance" rows={attendanceRows.map(row=>({person:row.person,cell:row.cells[selectedIndex]}))} rowKey={row=>row.person.id} columns={[
          {key:'name',label:'Employee',render:row=><StaffName person={row.person}/>},
          {key:'status',label:'Status',render:row=><span className="insights-status" data-tone={row.cell.status.tone}>{row.cell.status.label}</span>},
          {key:'in',label:'Check in',render:row=>timeLabel(row.cell.record?.clock_in)},
          {key:'out',label:'Check out',render:row=>timeLabel(row.cell.record?.clock_out)},
          {key:'hours',label:'Recorded hours',render:row=>row.cell.record?.clock_out ? duration(row.cell.hours) : '—'},
        ]}/> : <p className="insights-empty">No tracked attendance dates in this month.</p>}
      </section>
    </>}
  </section>;
}
