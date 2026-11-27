import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { User } from '../types';
import { Button } from './ui/Button';
import { Card } from './ui/Card';

type Settings = {
  tickets_timed_enabled: boolean;
  tickets_timed_minutes: number;
  tickets_timed_employee_ids: string[];
};

const staffOrder = ['Sonali', 'Prakash', 'Jigar'];

export function TicketsTimedRouting({ agents }: { agents: User[] }) {
  const [draft, setDraft] = useState<Settings | null>(null);
  const [status, setStatus] = useState('');
  const [saving, setSaving] = useState(false);
  const roster = [
    ...staffOrder.flatMap(name => agents.filter(agent => agent.name.trim().toLowerCase() === name.toLowerCase())),
    { id: '__unassigned__', name: 'Unassigned (shared WhatsApp)' },
  ];

  useEffect(() => {
    let active = true;
    supabase.from('app_settings')
      .select('tickets_timed_enabled,tickets_timed_minutes,tickets_timed_employee_ids')
      .eq('id', true).single()
      .then(({ data, error }) => {
        if (!active) return;
        if (error || !data) setStatus('Could not load Tickets routing settings.');
        else setDraft(data);
      });
    return () => { active = false; };
  }, []);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!draft || saving) return;
    setSaving(true);
    setStatus('Saving…');
    try {
      const next = {
        ...draft,
        tickets_timed_employee_ids: roster.filter(agent => draft.tickets_timed_employee_ids.includes(agent.id))
          .map(agent => agent.id),
      };
      const { data, error } = await supabase.from('app_settings').update(next)
        .eq('id', true).select('id').single();
      if (error || !data) throw new Error('Settings were not saved.');
      setDraft(next);
      setStatus('Tickets routing saved.');
    } catch {
      setStatus('Could not save Tickets routing. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="space-y-3">
      <h2 className="font-bold">Rann Utsav Tickets · WhatsApp routing</h2>
      {draft && (
        <form onSubmit={save}>
          <fieldset disabled={saving} className="space-y-3">
            <label className="flex items-center gap-2 min-h-[44px]">
              <input type="checkbox" checked={draft.tickets_timed_enabled}
                onChange={event => setDraft({ ...draft, tickets_timed_enabled: event.target.checked })} />
              Enable timed routing
            </label>
            <label className="flex flex-wrap items-center gap-2">
              Rotation interval (IST)
              <select value={draft.tickets_timed_minutes} className="rounded-lg border border-[var(--crm-control-border)] p-2 text-[color:var(--crm-text)] bg-[var(--crm-surface)]"
                onChange={event => setDraft({ ...draft, tickets_timed_minutes: Number(event.target.value) })}>
                <option value={30}>Every 30 minutes</option>
                <option value={60}>Every hour</option>
              </select>
            </label>
            <fieldset>
              <legend className="font-semibold text-sm">Include in rotation</legend>
              {roster.map(agent => (
                <label key={agent.id} className="flex items-center gap-2 min-h-[44px]">
                  <input type="checkbox" checked={draft.tickets_timed_employee_ids.includes(agent.id)}
                    onChange={event => setDraft({
                      ...draft,
                      tickets_timed_employee_ids: event.target.checked
                        ? [...draft.tickets_timed_employee_ids, agent.id]
                        : draft.tickets_timed_employee_ids.filter(id => id !== agent.id),
                    })} />
                  {agent.name}
                </label>
              ))}
            </fieldset>
            <p className="text-sm text-[color:var(--crm-muted)]">An empty roster sends new enquiries to the shared queue.</p>
            <Button type="submit" size="sm">Save Tickets routing</Button>
          </fieldset>
        </form>
      )}
      <p role="status" className="text-sm">{status}</p>
    </Card>
  );
}
