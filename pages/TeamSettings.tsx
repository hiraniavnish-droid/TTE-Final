import {AdminPasskeys} from '../components/AdminPasskeys';
import { PageArt } from '../components/ui/AtlasArt';
import '../styles/work-areas.css';
import { SouTimedRouting } from '../components/SouTimedRouting';
import { TicketsTimedRouting } from '../components/TicketsTimedRouting';
import TeamRannWebhookSettings from '../components/TeamRannWebhookSettings';
import SonaliWebhookSettings from '../components/SonaliWebhookSettings';
import GoogleContactsSettings from '../components/GoogleContactsSettings';
import MaxAutomationSettings from '../components/MaxAutomationSettings';
import { WordPressLandingConnection } from '../components/WordPressLandingConnection';

import React, { lazy, Suspense, useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { staffAuthorization, supabase } from '../lib/supabase';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { TabPanel, WorkspaceTabs } from '../components/ui/WorkspaceControls';
import { User, Shield, Key, Trash2, Plus, UserPlus, LogOut, UserCog, Check } from 'lucide-react';
import { cn } from '../utils/helpers';
import { User as UserType } from '../types';
import { StaffAvatar } from '../components/ui/UserAvatar';

const TeamInsights = lazy(() => import('../components/dashboard/TeamInsights').then(module => ({default:module.TeamInsights})));

interface LeadRoutingRule {
  source_key: 'rannutsav_website' | 'rannutsav_tickets' | 'soubooking';
  source_label: string;
  enabled: boolean;
  assign_to: string | null;
}

interface StoredAutoAssignSettings {
  auto_assign_enabled: boolean;
  auto_assign_to: string | null;
  rannutsav_round_robin_enabled: boolean;
  rannutsav_round_robin_employee_ids: string[];
}

type RoundRobinSettings = { enabled: boolean; employeeIds: string[] };

interface LeadRoutingConfig {
  kind: 'lead-routing-v1';
  fallback: { enabled: boolean; assignTo: string | null };
  routes: Record<LeadRoutingRule['source_key'], { enabled: boolean; assignTo: string | null }>;
}

const WEBSITE_ROUTES: Array<Pick<LeadRoutingRule, 'source_key' | 'source_label'> & { subtitle: string }> = [
  { source_key: 'soubooking', source_label: 'SOU Booking website', subtitle: 'Leads submitted on soubooking.in' },
  { source_key: 'rannutsav_website', source_label: 'Rann Utsav website', subtitle: 'Leads submitted on rannutsav.in' },
];

const toConfig = (settings: StoredAutoAssignSettings): LeadRoutingConfig => {
  const legacy = {
    enabled: settings.auto_assign_enabled,
    assignTo: settings.auto_assign_to && !settings.auto_assign_to.trim().startsWith('{') ? settings.auto_assign_to : null,
  };
  try {
    const stored = JSON.parse(settings.auto_assign_to || '');
    if (stored?.kind !== 'lead-routing-v1') throw new Error('legacy settings');
    const rule = (key: LeadRoutingRule['source_key']) => ({
      enabled: typeof stored.routes?.[key]?.enabled === 'boolean' ? stored.routes[key].enabled : legacy.enabled,
      assignTo: typeof stored.routes?.[key]?.assignTo === 'string' && stored.routes[key].assignTo.trim() ? stored.routes[key].assignTo : null,
    });
    return {
      kind: 'lead-routing-v1',
      fallback: {
        enabled: typeof stored.fallback?.enabled === 'boolean' ? stored.fallback.enabled : legacy.enabled,
        assignTo: typeof stored.fallback?.assignTo === 'string' && stored.fallback.assignTo.trim() ? stored.fallback.assignTo : legacy.assignTo,
      },
      routes: { soubooking: stored.routes?.soubooking ? rule('soubooking') : {
        enabled: typeof stored.fallback?.enabled === 'boolean' ? stored.fallback.enabled : legacy.enabled,
        assignTo: typeof stored.fallback?.assignTo === 'string' && stored.fallback.assignTo.trim() ? stored.fallback.assignTo : legacy.assignTo,
      }, rannutsav_website: rule('rannutsav_website'), rannutsav_tickets: rule('rannutsav_tickets') },
    };
  } catch {
    return { kind: 'lead-routing-v1', fallback: legacy, routes: { soubooking: legacy, rannutsav_website: legacy, rannutsav_tickets: legacy } };
  }
};

// Each website keeps its own routing rule. The API reads the exact same source
// key at lead creation time, so a pause or employee change takes effect on the
// very next inbound lead without touching either website.
const LeadRoutingCard: React.FC<{ agents: UserType[] }> = ({ agents }) => {
  const { theme, getTextColor, getInputClass } = useTheme();
  const [config, setConfig] = useState<LeadRoutingConfig | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [savedRule, setSavedRule] = useState<string | null>(null);
  const [rotation, setRotation] = useState<RoundRobinSettings>({ enabled: false, employeeIds: [] });
  const [rotationDraft, setRotationDraft] = useState<RoundRobinSettings | null>(null);
  const editedRotation = rotationDraft ?? rotation;
  const rotationOptions = [...agents, { id: "__unassigned__", name: "Unassigned" }];
  const selectedAgents = editedRotation.employeeIds.flatMap(id => {
    const agent = rotationOptions.find(employee => employee.id === id);
    return agent ? [agent] : [];
  });

  useEffect(() => {
    let cancelled = false;
    supabase.from('app_settings')
      .select('auto_assign_enabled, auto_assign_to, rannutsav_round_robin_enabled, rannutsav_round_robin_employee_ids')
      .eq('id', true).single()
      .then(({ data, error }) => {
        if (cancelled || error || !data) return;
        setConfig(toConfig(data as StoredAutoAssignSettings));
        setRotation({
          enabled: data.rannutsav_round_robin_enabled === true,
          employeeIds: [...new Set<string>(data.rannutsav_round_robin_employee_ids || [])],
        });
      });
    return () => { cancelled = true; };
  }, []);

  const save = async (next: LeadRoutingConfig) => {
    if (saving) return;
    const previous = config;
    setConfig(next);
    setSaving(true);
    setSaveError('');
    setSavedRule(null);
    try {
      const { data, error } = await supabase.from('app_settings').update({
        auto_assign_enabled: next.fallback.enabled,
        auto_assign_to: JSON.stringify(next),
      }).eq('id', true).select('id').single();
      if (error || !data) throw error || new Error('Settings were not saved');
      setSavedRule('saved');
      setTimeout(() => setSavedRule(null), 2000);
    } catch {
      setConfig(previous);
      setSaveError('Could not save routing. Please try again.');
    } finally { setSaving(false); }
  };

  const saveRotation = async () => {
    if (saving || !rotationDraft || (editedRotation.enabled && !selectedAgents.length)) return;
    const next = { enabled: editedRotation.enabled, employeeIds: selectedAgents.map(agent => agent.id) };
    setSaving(true);
    setSaveError('');
    setSavedRule(null);
    try {
      const { data, error } = await supabase.from('app_settings').update({
        rannutsav_round_robin_enabled: next.enabled,
        rannutsav_round_robin_employee_ids: next.employeeIds,
      }).eq('id', true).select('id').single();
      if (error || !data) throw error || new Error('Settings were not saved');
      setRotation(next);
      setRotationDraft(null);
      setSavedRule('saved');
      setTimeout(() => setSavedRule(null), 2000);
    } catch {
      setSaveError('Could not save round robin. Please try again.');
    } finally { setSaving(false); }
  };

  if (!config) return null;

  return (
    <Card className="space-y-4">
      <div className="flex items-center gap-3">
        <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center shrink-0', theme === 'light' ? 'bg-slate-100 text-slate-700' : 'bg-white/10 text-white')}>
          <UserCog size={18} strokeWidth={2} />
        </div>
        <div>
          <h2 className={cn('font-bold', getTextColor())}>Website Lead Routing</h2>
          <p className={cn('text-[12px] opacity-60', getTextColor())}>Choose how new leads are assigned for each website.</p>
        </div>
        {savedRule && (
          <span className="ml-auto flex items-center gap-1 text-[11px] font-bold text-emerald-500">
            <Check size={13} strokeWidth={3} /> Saved
          </span>
        )}
      </div>

      {saveError && <p role="alert" className="text-xs text-rose-500">{saveError}</p>}
      <fieldset disabled={saving} aria-busy={saving} className="grid gap-3 lg:grid-cols-2 disabled:opacity-60">
        {WEBSITE_ROUTES.map(route => {
          const rule = config.routes[route.source_key];
          const supportsRotation = route.source_key === 'rannutsav_website';
          const rotates = supportsRotation && rotation.enabled;
          const updateRule = (patch: Partial<typeof rule>) => save({
            ...config,
            routes: { ...config.routes, [route.source_key]: { ...rule, ...patch } },
          });
          return (
            <div key={route.source_key} className={cn('rounded-xl border p-4 space-y-3', theme === 'light' ? 'border-slate-200 bg-slate-50/60' : 'border-white/10 bg-white/[0.03]')}>
              <div>
                <p className={cn('text-[13px] font-bold', getTextColor())}>{route.source_label}</p>
                <p className={cn('text-[11px] opacity-55 mt-0.5', getTextColor())}>{route.subtitle}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className={cn('flex rounded-lg border overflow-hidden', theme === 'light' ? 'border-slate-200' : 'border-white/10')}>
                  <button
                    onClick={() => updateRule({ enabled: true })}
                    className={cn('px-3 py-1.5 text-[11px] font-bold transition', rule.enabled ? 'bg-slate-900 text-white' : (theme === 'light' ? 'bg-white text-slate-500' : 'bg-white/5 text-white/50'))}
                  >
                    Enabled
                  </button>
                  <button
                    onClick={() => updateRule({ enabled: false })}
                    className={cn('px-3 py-1.5 text-[11px] font-bold transition', !rule.enabled ? 'bg-slate-900 text-white' : (theme === 'light' ? 'bg-white text-slate-500' : 'bg-white/5 text-white/50'))}
                  >
                    Paused
                  </button>
                </div>
                <select
                  disabled={!rule.enabled || rotates}
                  value={rule.assignTo || ''}
                  onChange={e => updateRule({ assignTo: e.target.value || null })}
                  className={cn('min-w-[140px] flex-1 rounded-lg p-1.5 text-[12px] outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 border transition-colors disabled:opacity-40', getInputClass())}
                  aria-label={`${route.source_label} assignee`}
                >
                  <option value="">Leave unassigned</option>
                  {agents.map(a => <option key={a.id} value={a.name}>{a.name}</option>)}
                </select>
              </div>
              <p className={cn('text-[11px] opacity-55', getTextColor())}>
                {rule.enabled
                  ? (rotates ? 'Round robin is active for new leads.' : rule.assignTo ? `New leads go directly to ${rule.assignTo}.` : 'New leads will remain unassigned.')
                  : 'Paused — new leads from this website remain unassigned.'}
              </p>
              {supportsRotation && (
                <div className="border-t border-slate-500/20 pt-3 space-y-3">
                  <label className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
                    Assignment method
                    <select
                      value={editedRotation.enabled ? 'round-robin' : 'single'}
                      onChange={event => setRotationDraft({
                        ...editedRotation,
                        enabled: event.target.value === 'round-robin',
                      })}
                      className={cn('rounded-lg border p-2 text-xs', getInputClass())}
                    >
                      <option value="single">Single employee</option>
                      <option value="round-robin">Round robin</option>
                    </select>
                  </label>
                  {editedRotation.enabled && (
                    <fieldset className="space-y-1">
                      <legend className="text-xs font-semibold mb-1">Include in rotation</legend>
                      {rotationOptions.map(agent => (
                        <label key={agent.id} className="flex items-center gap-2 py-2 text-xs cursor-pointer">
                          <input
                            type="checkbox"
                            checked={editedRotation.employeeIds.includes(agent.id)}
                            onChange={event => setRotationDraft({
                              ...editedRotation,
                              employeeIds: event.target.checked
                                ? [...editedRotation.employeeIds, agent.id]
                                : editedRotation.employeeIds.filter(id => id !== agent.id),
                            })}
                          />
                          {agent.name}
                        </label>
                      ))}
                      <p className="text-xs text-[color:var(--crm-muted)]">
                        {selectedAgents.length
                          ? `Rotation order: ${selectedAgents.map(agent => agent.name).join(' → ')}`
                          : 'Select at least one employee to enable round robin.'}
                      </p>
                    </fieldset>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    disabled={!rotationDraft || (editedRotation.enabled && !selectedAgents.length)}
                    onClick={saveRotation}
                  >
                    Save assignment method
                  </Button>
                </div>
              )}
            </div>
          );
        })}
      </fieldset>

      <p className={cn('text-[11px] opacity-50', getTextColor())}>Changes apply to new enquiries only. Existing lead owners stay unchanged.</p>
    </Card>
  );
};

export const TeamSettings = () => {
  const { user, users, addUser, removeUser, updateUserPasscode, updateUserPhone, logoutAllDevices } = useAuth();
  const { theme, getTextColor, getInputClass } = useTheme();

  const [params, setParams] = useSearchParams();
  const selectedSection = params.get('section');
  const section = selectedSection && ['insights','routing','integrations','passkeys'].includes(selectedSection) ? selectedSection : 'people';
  const setSection = (value: string) => setParams(previous => {
      const next = new URLSearchParams(previous);
      if (value === 'people') next.delete('section');
      else next.set('section', value);
      return next;
  }, {replace:true});

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  
  // State for actions
  const [selectedUser, setSelectedUser] = useState<UserType | null>(null);
  
  // Form States
  const [newName, setNewName] = useState('');
  const [newPasscode, setNewPasscode] = useState('');
  const [editPasscode, setEditPasscode] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [shownPasscode, setShownPasscode] = useState<string | null>(null);
  const [revealState, setRevealState] = useState<'idle' | 'loading' | 'error'>('idle');
  const revealRequest = React.useRef<AbortController | null>(null);

  useEffect(() => () => revealRequest.current?.abort(), []);

  // Protect the route logic (Optional strictly here since Layout handles it, but good practice)
  if (user?.role !== 'admin') {
      return <div className="p-8 text-center opacity-50">Access Denied</div>;
  }

  const handleAddUser = (e: React.FormEvent) => {
      e.preventDefault();
      if (newName && newPasscode) {
          addUser(newName, newPasscode);
          setNewName('');
          setNewPasscode('');
          setIsAddModalOpen(false);
      }
  };

  const closeEditModal = () => {
      revealRequest.current?.abort();
      setShownPasscode(null);
      setRevealState('idle');
      setEditPasscode('');
      setIsEditModalOpen(false);
  };

  const revealPasscode = async () => {
      if (!selectedUser || revealState === 'loading') return;
      if (shownPasscode !== null) {
          setShownPasscode(null);
          return;
      }
      const request = new AbortController();
      revealRequest.current = request;
      setRevealState('loading');
      try {
          const response = await fetch('/api/login', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', ...staffAuthorization() },
              body: JSON.stringify({ action: 'reveal_employee_passcode', employeeId: selectedUser.id }),
              signal: request.signal,
          });
          if (!response.ok) throw new Error('Could not reveal passcode');
          const data = await response.json();
          if (!request.signal.aborted) {
              setShownPasscode(String(data.passcode ?? ''));
              setRevealState('idle');
          }
      } catch {
          if (!request.signal.aborted) setRevealState('error');
      }
  };

  const openEditModal = (u: UserType) => {
      setSelectedUser(u);
      setEditPasscode('');
      setEditPhone(u.phone || '');
      setIsEditModalOpen(true);
  };

  const handleUpdatePasscode = (e: React.FormEvent) => {
      e.preventDefault();
      if (selectedUser) {
          if (editPasscode.trim()) updateUserPasscode(selectedUser.id, editPasscode);
          if ((selectedUser.phone || '') !== editPhone.trim()) {
              updateUserPhone(selectedUser.id, editPhone.trim());
          }
          closeEditModal();
          setSelectedUser(null);
      }
  };

  const handleRemoveUser = (id: string) => {
      if (window.confirm('Are you sure you want to remove this user? They will no longer be able to log in.')) {
          removeUser(id);
      }
  };

  const handleLogoutEverywhere = (u: UserType) => {
      const msg = u.id === user.id
          ? 'Log yourself out of every browser/device where you\'re currently signed in? This will also log you out here.'
          : `Log ${u.name} out of every browser/device they're currently signed in on?`;
      if (window.confirm(msg)) {
          logoutAllDevices(u.id);
      }
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
        
        <div className="work-heading atlas-heading flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div className="atlas-title-line"><PageArt object="gears"/><div>
                <h1 className={cn("text-2xl font-bold tracking-tight", getTextColor())}>Team settings</h1>
                <p className="text-sm text-[color:var(--crm-muted)] mt-0.5">Manage access and permissions for your agency.</p>
            </div></div>
            <Button onClick={() => setIsAddModalOpen(true)} className="shadow-sm">
                <Plus size={18} strokeWidth={2.5} /> Add New Agent
            </Button>
        </div>

        <WorkspaceTabs id="team-settings" label="Team settings sections" value={section} onChange={setSection}
            options={[{value:'people', label:'People'}, {value:'insights', label:'Team insights'}, {value:'routing', label:'Lead routing'}, {value:'integrations', label:'Integrations'},{value:'passkeys',label:'Passkeys'}]} />

        <TabPanel id="team-settings" value="passkeys" active={section}>
          {section==='passkeys' && <AdminPasskeys/>}
        </TabPanel>
        <TabPanel id="team-settings" value="insights" active={section}>
            {section === 'insights' && <Suspense fallback={<p role="status">Opening team insights…</p>}><TeamInsights/></Suspense>}
        </TabPanel>
        <TabPanel id="team-settings" value="routing" active={section}>
            <div className="space-y-4">
                <LeadRoutingCard agents={users.filter(u => u.role === 'agent')} />
                <TicketsTimedRouting agents={users.filter(u => u.role === 'agent')} />
                <SouTimedRouting agents={users.filter(u => u.role === 'agent')} />
            </div>
        </TabPanel>
        <TabPanel id="team-settings" value="integrations" active={section}>
            <div className="space-y-4">
                {section === 'integrations' && <WordPressLandingConnection />}
                <GoogleContactsSettings />
                <MaxAutomationSettings />
                <SonaliWebhookSettings />
                <TeamRannWebhookSettings name="Jigar" slug="jigar" />
                <TeamRannWebhookSettings name="Prakash" slug="prakash" />
            </div>
        </TabPanel>

        <TabPanel id="team-settings" value="people" active={section}>
            <Card noPadding className="overflow-hidden shadow-[0_8px_30px_-8px_rgba(15,23,42,0.12)]">
                <div className="overflow-x-auto">
                    <table className={cn("team-roster w-full text-left", getTextColor())}>
                        <thead>
                            <tr className={cn("text-xs font-bold uppercase tracking-wider text-[color:var(--crm-muted)] border-b", theme === 'light' ? 'border-slate-200 bg-slate-50' : 'border-white/10 bg-white/5')}>
                                <th className="p-5">Name</th>
                                <th className="p-5">Role</th>
                                <th className="p-5">WhatsApp Alerts</th>
                                <th className="p-5 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className={cn("divide-y", theme === 'light' ? 'divide-slate-100' : 'divide-white/5')}>
                            {users.map((u) => (
                                <tr key={u.id} className={cn("group transition-colors", theme === 'light' ? 'hover:bg-slate-50' : 'hover:bg-white/5')}>
                                    <td data-label="Name" className="p-5 font-bold flex items-center gap-3">
                                        <StaffAvatar name={u.name} size={32} />
                                        {u.name}
                                        {u.id === user.id && <span className="text-[10px] px-2 py-0.5 rounded-full crm-tint-success border border-emerald-500/20 ml-2">You</span>}
                                    </td>
                                    <td data-label="Role" className="p-5">
                                        <span className={cn(
                                            "px-2.5 py-1 rounded-md text-xs font-bold uppercase tracking-wider border flex w-fit items-center gap-1.5",
                                            u.role === 'admin'
                                                ? (theme === 'light' ? 'bg-slate-900 text-white border-slate-900' : 'bg-white/90 text-slate-900 border-white/90')
                                                : (theme === 'light' ? 'bg-slate-100 text-slate-600 border-slate-200' : 'bg-white/5 text-white/60 border-white/10')
                                        )}>
                                            {u.role === 'admin' ? <Shield size={12} strokeWidth={2.5} /> : <User size={12} strokeWidth={2.5} />}
                                            {u.role}
                                        </span>
                                    </td>
                                    <td data-label="WhatsApp alerts" className="p-5 text-sm">
                                        {u.phone
                                            ? <span className="font-mono">{u.phone}</span>
                                            : <span className="text-[color:var(--crm-muted)] italic text-xs">not set — no alerts</span>}
                                    </td>
                                    <td data-label="Actions" className="p-5 text-right">
                                        <div className="flex justify-end gap-2">
                                            <button
                                                onClick={() => openEditModal(u)}
                                                className={cn("p-2 rounded-lg transition-colors", theme === 'light' ? 'hover:bg-slate-100 text-slate-600' : 'hover:bg-white/10 text-white/70')}
                                                title="Change Passcode"
                                            >
                                                <Key size={16} strokeWidth={2.5} />
                                            </button>
                                            <button
                                                onClick={() => handleLogoutEverywhere(u)}
                                                className={cn("p-2 rounded-lg transition-colors", theme === 'light' ? 'hover:bg-amber-50 text-amber-600' : 'hover:bg-amber-500/15 text-amber-400')}
                                                title="Log out of all devices"
                                            >
                                                <LogOut size={16} strokeWidth={2.5} />
                                            </button>
                                            {u.role !== 'admin' && (
                                                <button
                                                    onClick={() => handleRemoveUser(u.id)}
                                                    className={cn("p-2 rounded-lg transition-colors", theme === 'light' ? 'hover:bg-red-50 text-red-600' : 'hover:bg-white/10 text-red-400')}
                                                    title="Remove User"
                                                >
                                                    <Trash2 size={16} />
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Card>
        </TabPanel>

        {/* Add User Modal */}
        <Modal isOpen={isAddModalOpen} onClose={() => setIsAddModalOpen(false)} title="Add New Agent">
            <form onSubmit={handleAddUser} className="space-y-5">
                <div className="flex flex-col items-center justify-center py-4 text-center">
                    <div className={cn("w-16 h-16 rounded-full flex items-center justify-center mb-3", theme === 'light' ? 'bg-slate-100 text-slate-700 ring-1 ring-slate-200/70' : 'bg-white/10 text-white')}>
                        <UserPlus size={32} strokeWidth={2} />
                    </div>
                    <p className={cn("text-sm text-[color:var(--crm-muted)]", getTextColor())}>Create a new profile for a team member.</p>
                </div>

                <div className="space-y-1.5">
                    <label className={cn("text-xs font-bold uppercase opacity-60", getTextColor())}>Name</label>
                    <input 
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        required
                        placeholder="e.g. Amit"
                        className={cn("w-full rounded-lg p-3 outline-none border transition-all", getInputClass())}
                    />
                </div>
                
                <div className="space-y-1.5">
                    <label className={cn("text-xs font-bold uppercase opacity-60", getTextColor())}>Access Passcode</label>
                    <input 
                        value={newPasscode}
                        onChange={(e) => setNewPasscode(e.target.value)}
                        required
                        placeholder="e.g. amit2024"
                        className={cn("w-full rounded-lg p-3 outline-none border transition-all", getInputClass())}
                    />
                </div>

                <div className="flex justify-end pt-2">
                    <Button type="submit" className="w-full">Create Account</Button>
                </div>
            </form>
        </Modal>

        {/* Edit Passcode Modal */}
        <Modal isOpen={isEditModalOpen} onClose={closeEditModal} title="Update employee">
            <form onSubmit={handleUpdatePasscode} className="space-y-5">
                <p className={cn("text-sm opacity-70", getTextColor())}>
                    Update the details for <span className="font-bold">{selectedUser?.name}</span>. Leave the passcode blank to keep it.
                </p>

                <div className="flex flex-wrap items-center gap-3">
                    <Button type="button" variant="secondary" size="sm" onClick={() => void revealPasscode()} disabled={revealState === 'loading'}>
                        {shownPasscode !== null ? 'Hide passcode' : 'Show current passcode'}
                    </Button>
                    {shownPasscode !== null && <span className="font-mono break-all">{shownPasscode || 'No passcode set'}</span>}
                    {revealState === 'error' && <span role="alert">Could not show the passcode. Sign in again and retry.</span>}
                </div>
                <div className="space-y-1.5">
                    <label className={cn("text-xs font-bold uppercase opacity-60", getTextColor())}>New Passcode</label>
                    <input
                        value={editPasscode}
                        onChange={(e) => setEditPasscode(e.target.value)}
                        autoComplete="new-password"
                        type="password"
                        className={cn("w-full rounded-lg p-3 outline-none border transition-all font-mono", getInputClass())}
                    />
                </div>

                <div className="space-y-1.5">
                    <label className={cn("text-xs font-bold uppercase opacity-60", getTextColor())}>WhatsApp Number <span className="opacity-50 font-normal normal-case">(for team lead-update alerts — leave blank to opt out)</span></label>
                    <input
                        value={editPhone}
                        onChange={(e) => setEditPhone(e.target.value)}
                        placeholder="10-digit mobile number"
                        className={cn("w-full rounded-lg p-3 outline-none border transition-all font-mono", getInputClass())}
                    />
                </div>

                <div className="flex justify-end pt-2">
                    <Button type="submit" className="w-full">Update Credentials</Button>
                </div>
            </form>
        </Modal>

    </div>
  );
};
