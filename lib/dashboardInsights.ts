import type { Lead } from '../types';
import { businessDate, dateBoundary } from './dashboardPeriods';
import { isFinancialLead } from './financialLeadFilter';
import { attendanceStatus, hours, lateMinutes, monthDays, type AttendanceDay, type AttendanceSnapshot } from './attendance';

export const openStages = ['New', 'Contacted', 'Proposal Sent', 'Discussion'] as const;
type OpenStage = typeof openStages[number];
const dayMs = 86_400_000;

export function recentLeadInsights(leads: Lead[], through: string, days: number) {
  const end = dateBoundary(through).getTime();
  const trend = new Map<string, {day:string; enquiries:number; wins:number}>(Array.from({length: days}, (_, index) => {
    const day = businessDate(new Date(end - (days - index - 1) * dayMs));
    return [day, {day, enquiries: 0, wins: 0}];
  }));
  const from = trend.keys().next().value ?? through;
  const start = dateBoundary(from);
  const finish = dateBoundary(through, true);
  const pipeline: Record<OpenStage, number> = {New: 0, Contacted: 0, 'Proposal Sent': 0, Discussion: 0};
  const destinations = new Map<string, number>();
  for (const lead of leads) {
    if (openStages.some(stage => stage === lead.status)) pipeline[lead.status as OpenStage]++;
    const created = new Date(lead.createdAt);
    if (created >= start && created <= finish) {
      trend.get(businessDate(created))!.enquiries++;
      const destination = lead.tripDetails.destination;
      if (destination) destinations.set(destination, (destinations.get(destination) || 0) + 1);
    }
    if (isFinancialLead(lead, start, finish)) trend.get(businessDate(new Date(lead.wonAt || lead.createdAt)))!.wins++;
  }
  return {
    from, trend: [...trend.values()], pipeline,
    destinations: [...destinations].sort(([a, first], [b, second]) => second - first || a.localeCompare(b)).slice(0, 5),
  };
}

export function monthlySalesByOwner(leads: Lead[], month: string, through: string) {
  const days = monthDays(month);
  const end = days[days.length - 1];
  const start = dateBoundary(days[0]);
  const finish = dateBoundary(end < through ? end : through, true);
  const totals = new Map<string, {enquiries: number; wins: number; revenue: number}>();
  for (const lead of leads) {
    const created = new Date(lead.createdAt);
    const enquiry = created >= start && created <= finish;
    const won = isFinancialLead(lead, start, finish);
    if (!enquiry && !won) continue;
    const owner = lead.assignedTo || '';
    const row = totals.get(owner) ?? {enquiries: 0, wins: 0, revenue: 0};
    if (enquiry) row.enquiries++;
    if (won) {
      row.wins++;
      row.revenue += lead.commercials?.sellingPrice || 0;
    }
    totals.set(owner, row);
  }
  return totals;
}

const reviewStatuses = new Set(['Missing', 'Missing checkout', 'Late · review', 'Short hours', 'Absent']);
const recordHours = (record?: AttendanceDay) => record?.clock_out ? hours(record) : 0;

export function monthlyAttendance(data: AttendanceSnapshot, month: string) {
  const days = monthDays(month).filter(day => day <= data.today);
  const employees = data.users.map(person => {
    const records = data.records.filter(row => row.user_id === person.id && row.day.startsWith(month));
    const requests = data.requests.filter(row => row.user_id === person.id);
    const scoped = {...data, records, requests};
    const byDay = new Map(records.map(record => [record.day, record]));
    const cells = days.map(day => {
      const record = byDay.get(day);
      const status = attendanceStatus(record, day, person.id, scoped);
      const leave = requests.find(request => request.kind === 'leave' && request.status === 'approved' && request.dates.includes(day));
      return {
        day, record, status,
        checkedIn: Boolean(record?.clock_in),
        late: Boolean(record && !record.override && lateMinutes(record, requests) > 0),
        review: reviewStatuses.has(status.label),
        hours: recordHours(record),
        leave: leave ? (leave.portion === 'full' ? 1 : .5) : 0,
      };
    });
    return {person, cells, pending: requests.filter(request => request.status === 'pending' && request.dates.some(day => day.startsWith(month))).length};
  });
  return {days, employees};
}
