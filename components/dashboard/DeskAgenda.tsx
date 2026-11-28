import React, { useState } from 'react';
import { ArrowRight, CalendarDays, CheckSquare } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Reminder } from '../../types';

export function DeskAgenda({ reminders, ready }: { reminders: Reminder[]; ready: boolean }) {
  const [dayOffset, setDayOffset] = useState(0);
  const now = new Date();
  const days = [0, 1, 2, 3, 4].map(offset => new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset));
  const start = days[dayOffset];
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1);
  const items = reminders.filter(task => {
    const due = new Date(task.dueDate);
    return !task.isCompleted && due < end && (dayOffset === 0 || due >= start);
  }).sort((a,b) => Date.parse(a.dueDate) - Date.parse(b.dueDate));
  return <aside className="desk-agenda">
    <header><div><CalendarDays size={17}/><h3>Your agenda</h3></div><Link to="/reminders" aria-label="View all tasks"><ArrowRight size={17}/></Link></header>
    <div className="desk-agenda-week" aria-label="Day to view">
      {days.map((day,i) => <button type="button" key={day.toDateString()} aria-label={day.toLocaleDateString('en-IN',{weekday:'long',month:'long',day:'numeric'})} aria-pressed={i === dayOffset} onClick={() => setDayOffset(i)}>
        <span>{day.toLocaleDateString('en-IN',{weekday:'short'})}</span><strong>{day.getDate()}</strong>
      </button>)}
    </div>
    {!ready ? <p className="desk-agenda-pending">Awaiting your tasks…</p> : items.length ? <>
      <ul>{items.slice(0,5).map(task => <li key={task.id}><Link to="/reminders"><span aria-hidden="true" className="desk-task-dot"/>
        <span>{task.task}<small>{new Date(task.dueDate) < now ? 'Overdue' : new Date(task.dueDate).toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit'})}</small></span><ArrowRight size={14}/>
      </Link></li>)}</ul>
      {items.length > 5 && <Link className="desk-more-tasks" to="/reminders">View all {items.length} tasks <ArrowRight size={15}/></Link>}
    </> : <div className="desk-agenda-empty"><CheckSquare size={23}/><p>No open tasks due {dayOffset === 0 ? 'today' : 'on this date'}.</p></div>}
  </aside>;
}
