import React, { useEffect, useState } from 'react';
import { staffAuthorization, supabase } from '../lib/supabase';
import { User } from '../types';
import { Button } from './ui/Button';
import { Card } from './ui/Card';

type Settings = {
  sou_timed_enabled: boolean;
  sou_timed_minutes: number;
  sou_timed_employee_ids: string[];
  sou_whatsapp_destinations: Record<string, string>;
};

const normalise = (value: string) => {
  const digits = value.replace(/[^0-9]/g, '');
  return /^[6-9][0-9]{9}$/.test(digits) ? '91' + digits : digits;
};

export function SouTimedRouting({ agents }: { agents: User[] }) {
  const [draft, setDraft] = useState<Settings | null>(null);
  const [status, setStatus] = useState('');
  const [saving, setSaving] = useState(false);
  const roster = [...agents].sort((a,b) => {
    const order = draft?.sou_timed_employee_ids || [];
    const ai = order.indexOf(a.id), bi = order.indexOf(b.id);
    return ai >= 0 || bi >= 0 ? (ai < 0 ? Infinity : ai) - (bi < 0 ? Infinity : bi) : a.name.localeCompare(b.name);
  });

  useEffect(() => {
    let active = true;
    supabase.from('app_settings')
      .select('sou_timed_enabled,sou_timed_minutes,sou_timed_employee_ids,sou_whatsapp_destinations')
      .eq('id', true).single()
      .then(({ data, error }) => {
        if (!active) return;
        if (error || !data) setStatus('Could not load SOU routing settings.');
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
        sou_timed_employee_ids: roster.filter(agent => draft.sou_timed_employee_ids.includes(agent.id))
          .map(agent => agent.id),
      };
      next.sou_whatsapp_destinations = Object.fromEntries(Object.entries(draft.sou_whatsapp_destinations).map(([id, phone]) => [id, normalise(String(phone))]));
      if (!/^91[6-9][0-9]{9}$/.test(next.sou_whatsapp_destinations.shared || '') ||
        (next.sou_timed_enabled && (!next.sou_timed_employee_ids.length || next.sou_timed_employee_ids.some(id => !/^91[6-9][0-9]{9}$/.test(next.sou_whatsapp_destinations[id] || ''))))) {
        setStatus('Enter a valid shared number and select SOU staff with valid business WhatsApp numbers before enabling.');
        return;
      }
      const { data, error } = await supabase.from('app_settings').update(next)
        .eq('id', true).select('id').single();
      if (error || !data) throw new Error('Settings were not saved.');
      setDraft(next);
      setStatus('SOU routing saved.');
    } catch {
      setStatus('Could not save SOU routing. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  async function copyTicketsTeam() {
    if (saving) return;
    setSaving(true); setStatus('Copying Tickets team…');
    try {
      const response = await fetch('/api/leads', {method:'POST', headers:{...staffAuthorization(), 'Content-Type':'application/json'}, body:JSON.stringify({action:'copy_sou_tickets_team'})});
      if (!response.ok || !(await response.json()).ok) throw Error();
      const {data,error} = await supabase.from('app_settings').select('sou_timed_enabled,sou_timed_minutes,sou_timed_employee_ids,sou_whatsapp_destinations').eq('id',true).single();
      if (error || !data) throw Error();
      setDraft(data); setStatus('Tickets team copied into independent SOU settings.');
    } catch { setStatus('Could not copy Tickets team. Please check the existing Tickets routing configuration.'); }
    finally { setSaving(false); }
  }

  return (
    <Card className="space-y-3">
      <h2 className="font-bold">Statue of Unity · WhatsApp routing</h2>
      <Button type="button" size="sm" disabled={saving} onClick={copyTicketsTeam}>Copy Rann Utsav Tickets team to SOU</Button>
      {draft && (
        <form onSubmit={save}>
          <fieldset disabled={saving} className="space-y-3">
            <label className="flex items-center gap-2 min-h-[44px]">
              <input type="checkbox" checked={draft.sou_timed_enabled}
                onChange={event => setDraft({ ...draft, sou_timed_enabled: event.target.checked })} />
              Enable timed routing
            </label>
            <label className="flex flex-wrap items-center gap-2">
              Rotation interval (IST)
              <select value={draft.sou_timed_minutes} className="rounded-lg border border-[var(--crm-control-border)] p-2 text-[color:var(--crm-text)] bg-[var(--crm-surface)]"
                onChange={event => setDraft({ ...draft, sou_timed_minutes: Number(event.target.value) })}>
                <option value={30}>Every 30 minutes</option>
                <option value={60}>Every hour</option>
              </select>
            </label>
            <fieldset>
              <legend className="font-semibold text-sm">SOU sales team (rotation follows the order below)</legend>
              {roster.map(agent => (
                <div key={agent.id} className="flex flex-wrap items-center gap-3 py-2"><label className="flex items-center gap-2 min-h-[44px]">
                  <input type="checkbox" checked={draft.sou_timed_employee_ids.includes(agent.id)}
                    onChange={event => setDraft({
                      ...draft,
                      sou_timed_employee_ids: event.target.checked
                        ? [...draft.sou_timed_employee_ids, agent.id]
                        : draft.sou_timed_employee_ids.filter(id => id !== agent.id),
                    })} />
                  {agent.name}
                </label>
                <input type="tel" aria-label={agent.name + ' SOU business WhatsApp number'} placeholder="Business WhatsApp (+91)" value={draft.sou_whatsapp_destinations[agent.id] || ''}
                  className="rounded-lg border border-[var(--crm-control-border)] p-2 text-base text-[color:var(--crm-text)] bg-[var(--crm-surface)]"
                  onChange={event => setDraft({...draft, sou_whatsapp_destinations: {...draft.sou_whatsapp_destinations, [agent.id]: event.target.value}})} />
                </div>
              ))}
            </fieldset>
            <label className="flex flex-wrap items-center gap-2">Shared SOU WhatsApp
              <input type="tel" value={draft.sou_whatsapp_destinations.shared || ''} aria-label="Shared SOU WhatsApp number"
                className="rounded-lg border border-[var(--crm-control-border)] p-2 text-base text-[color:var(--crm-text)] bg-[var(--crm-surface)]"
                onChange={event => setDraft({...draft, sou_whatsapp_destinations: {...draft.sou_whatsapp_destinations, shared: event.target.value}})} />
            </label>
            <p className="text-sm text-[color:var(--crm-muted)]">Only SOU enquiries use this team. Returning customers keep their existing SOU owner. Keep that owner’s business number configured even if removed from rotation.</p>
            <Button type="submit" size="sm">Save SOU routing</Button>
          </fieldset>
        </form>
      )}
      <p role="status" className="text-sm">{status}</p>
    </Card>
  );
}
