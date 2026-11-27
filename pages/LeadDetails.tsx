import './lead-detail.css';
import { LeadAvatar } from '../components/ui/UserAvatar';
import { LeadAvatarPicker } from '../components/leads/LeadAvatarPicker';
import { sessionStore } from '../lib/browserStorage';

import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useLeadHistory, useLeads } from '../contexts/LeadContext';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { WorkspaceTabs, TabPanel, DateField, SearchSelect, SaveChangesBar } from '../components/ui/WorkspaceControls';
import { ActivityTimeline, EmptyState } from '../components/ui/WorkspaceVisuals';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { DialButton } from '../components/ui/DialButton';
import { ServiceSelector } from '../components/ServiceSelector';
import { PaxSelector } from '../components/PaxSelector';
import { TravelPreferences } from '../components/TravelPreferences';
import { WorkflowStepper } from '../components/WorkflowStepper';
import { VendorManagementModal } from '../components/VendorManagementModal'; // NEW
import { VendorPaymentModal } from '../components/VendorPaymentModal';
import { QuoteEngineCostingPanel } from '../components/leads/QuoteEngineCostingPanel';
import { DocumentsPanel } from '../components/leads/DocumentsPanel';
import { LeadCodeChip } from '../components/ui/LeadCodeChip';
import { PaymentLinkWidget } from '../components/PaymentLinkWidget';
import { WhatsAppChatWidget } from '../components/WhatsAppChatWidget';
import { InteractionType, Interaction, Reminder, LeadStatus, Commercials, Lead, VendorDetail, VendorPayment, Sentiment } from '../types';
import { formatCurrency, formatCompactCurrency, formatDate, generateId, cn } from '../utils/helpers';
import { triggerConfetti } from '../utils/celebration';
import toast from 'react-hot-toast';
import {
  Phone,
  Mail,
  MapPin,
  Calendar,
  Users,
  Tag,
  ArrowLeft,
  Clock,
  MessageCircle,
  PhoneCall,
  AlertCircle,
  Pencil,
  Save,
  X,
  ClipboardList,
  CheckCircle2,
  User,
  History,
  CheckSquare,
  Trash2,
  AlertTriangle,
  Briefcase,
  Copy,
  Calculator,
  TrendingUp,
  TrendingDown,
  DollarSign,
  BarChart3,
  Trophy,
  ExternalLink,
  Ellipsis,
  Send,
  XCircle,
  RefreshCw,
  ThumbsUp,
  ThumbsDown,
  Minus
} from 'lucide-react';

const WORKFLOW_ORDER: LeadStatus[] = ['New', 'Contacted', 'Proposal Sent', 'Discussion', 'Won'];

const generateVendorBrief = (lead: Lead): string => {
    const nights = lead.tripDetails.nights || 5;
    const startDate = new Date(lead.tripDetails.startDate);
    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + nights);

    const services = lead.interestedServices && lead.interestedServices.length > 0
      ? lead.interestedServices.join(', ')
      : 'Not Specified';

    const paxString = `${lead.tripDetails.paxConfig.adults} Adults, ${lead.tripDetails.paxConfig.children} Children ${lead.tripDetails.paxConfig.children > 0 ? `(${lead.tripDetails.paxConfig.childAges.join(', ')} yrs)` : ''}`;

    const prefs = lead.preferences || {};
    const prefString = [
        prefs.hotel ? `🏨 ${prefs.hotel}` : '',
        prefs.mealPlan ? `🍽 ${prefs.mealPlan}` : ''
    ].filter(Boolean).join(' | ');

    return `📢 *New Quotation Request*
📍 *Dest:* ${lead.tripDetails.destination}
📅 *Dates:* ${formatDate(lead.tripDetails.startDate)} to ${formatDate(endDate.toISOString())}
🌙 *Duration:* ${nights} Nights
👥 *Pax:* ${paxString}
💰 *Budget:* ${formatCurrency(lead.tripDetails.budget)}
🛠 *Services:* ${services}
✨ *Prefs:* ${prefString || 'Standard'}
🏷 *Tags:* ${lead.tags.length > 0 ? lead.tags.join(', ') : 'None'}`;
};

// --- Sub-Component: Commercials View (NOW READ-ONLY OVERVIEW) ---

interface CommercialsViewProps {
    lead: Lead;
    commercials: Commercials;
    onEdit: () => void;
    onSaveVendor: (vendor: VendorDetail) => void;
    onLogNote: (content: string) => void;
}

const CommercialsView: React.FC<CommercialsViewProps> = ({ lead, commercials, onEdit, onSaveVendor, onLogNote }) => {
    const { theme, getTextColor, getSecondaryTextColor } = useTheme();
    const { updateLead } = useLeads();
    const [payingVendor, setPayingVendor] = useState<VendorDetail | null>(null);

    const handleSaveVendorPayment = (vendorId: string, payments: VendorPayment[]) => {
        const updatedVendors = (lead.vendors || []).map(v =>
            v.id === vendorId ? { ...v, payments } : v
        );
        updateLead(lead.id, { vendors: updatedVendors });
        // Keep the open modal's snapshot in sync so edits/deletes reflect immediately.
        setPayingVendor(prev => prev && prev.id === vendorId ? { ...prev, payments } : prev);
    };

    const totalVendorPaid = (lead.vendors || []).reduce(
        (sum, v) => sum + (v.payments || []).reduce((s, p) => s + p.amount, 0), 0
    );
    const totalVendorOwed = (lead.vendors || []).reduce((sum, v) => sum + (v.cost || 0), 0);

    const sellingPrice = commercials.sellingPrice || 0;
    const netCost = commercials.netCost || 0;

    const grossProfit = sellingPrice - netCost;
    const marginPercent = sellingPrice > 0 ? (grossProfit / sellingPrice) * 100 : 0;

    let marginColor = "text-gray-500";
    let marginBg = "";
    if (sellingPrice > 0) {
        if (grossProfit < 0) {
            marginColor = "text-red-500";
            marginBg = "bg-red-500/10 border-red-500/20";
        } else if (marginPercent < 5) {
            marginColor = "text-orange-500";
            marginBg = "bg-orange-500/10 border-orange-500/20";
        } else if (marginPercent >= 15) {
            marginColor = "text-emerald-500";
            marginBg = "bg-emerald-500/10 border-emerald-500/20";
        } else {
            marginColor = "text-blue-500";
        }
    }

    return (
        <div className="space-y-3 animate-in fade-in slide-in-from-bottom-2 duration-300">
            <Card>
                <div className="flex items-center justify-between mb-3 border-b border-gray-500/10 pb-3">
                    <div className="flex items-center gap-2.5">
                        <div className={cn("p-2 rounded-lg", theme === 'light' ? 'bg-slate-100 text-slate-700' : 'bg-white/10 text-white')}>
                            <Calculator size={18} strokeWidth={2.5} />
                        </div>
                        <h3 className={cn("text-base font-bold font-serif", getTextColor())}>Costing Sheet</h3>
                    </div>
                    <Button size="sm" variant="secondary" onClick={onEdit}>
                        <Pencil size={14} strokeWidth={2.5} /> Edit Vendors
                    </Button>
                </div>

                <div className="space-y-3">
                    <QuoteEngineCostingPanel lead={lead} onSaveVendor={onSaveVendor} onLogNote={onLogNote} />

                    {/* Vendors List Summary */}
                    {lead.vendors && lead.vendors.length > 0 ? (
                        <div className="space-y-2">
                            {lead.vendors.map((v) => {
                                const paid = (v.payments || []).reduce((s, p) => s + p.amount, 0);
                                const owed = Math.max((v.cost || 0) - paid, 0);
                                const payStatus = !v.cost || v.cost <= 0 ? null : paid <= 0 ? 'unpaid' : owed > 0 ? 'partial' : 'paid';
                                const payChip = payStatus === 'paid'
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : payStatus === 'partial'
                                    ? 'bg-amber-50 text-amber-700 border-amber-200'
                                    : 'bg-rose-50 text-rose-700 border-rose-200';
                                return (
                                <div key={v.id} className={cn(
                                    "px-3 py-2.5 rounded-lg border",
                                    theme === 'light' ? 'bg-slate-50 border-slate-100' : 'bg-white/5 border-white/10'
                                )}>
                                    <div className="flex justify-between items-center text-sm">
                                        <div className="min-w-0 flex-1 pr-3">
                                            <span className={cn("font-semibold", getTextColor())}>{v.name}</span>
                                            {v.serviceDetails && <p className={cn("text-xs mt-0.5 whitespace-pre-wrap break-words", getSecondaryTextColor())}>{v.serviceDetails}</p>}
                                        </div>
                                        <div className="flex gap-4 font-mono text-xs">
                                            <span className={cn(getSecondaryTextColor())}>Buy: {formatCompactCurrency(v.cost)}</span>
                                            <span className={cn("font-bold", getTextColor())}>Sell: {formatCompactCurrency(v.price)}</span>
                                        </div>
                                    </div>
                                    {payStatus && (
                                        <div className="flex items-center justify-between gap-2 mt-2 pt-2 border-t border-gray-500/10">
                                            <span className={cn('inline-flex items-center gap-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full border', payChip)}>
                                                {payStatus === 'paid' ? 'Vendor Paid' : payStatus === 'partial' ? `Partial · ${formatCompactCurrency(paid)} of ${formatCompactCurrency(v.cost)}` : 'Vendor Unpaid'}
                                            </span>
                                            <button
                                                onClick={() => setPayingVendor(v)}
                                                className="text-[10px] font-bold underline opacity-70 hover:opacity-100"
                                            >
                                                Record Payment
                                            </button>
                                        </div>
                                    )}
                                </div>
                                );
                            })}
                            {totalVendorOwed > 0 && (
                                <div className={cn("flex justify-between items-center text-xs font-semibold px-1 pt-1", getSecondaryTextColor())}>
                                    <span>Vendor Payments</span>
                                    <span className="font-mono">₹{totalVendorPaid.toLocaleString('en-IN')} paid of {formatCurrency(totalVendorOwed)} owed</span>
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className={cn("text-center py-6 text-sm opacity-50 italic border-dashed border-2 rounded-lg border-gray-500/20", getSecondaryTextColor())}>
                            No vendors added yet.
                        </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                        <div className="space-y-1">
                            <label className={cn("text-xs font-bold uppercase tracking-wider", getTextColor())}>
                                Total Selling Price
                            </label>
                            <div className={cn("text-2xl font-mono font-bold", getTextColor())}>
                                {formatCurrency(sellingPrice)}
                            </div>
                        </div>

                        <div className="space-y-1">
                            <label className={cn("text-xs font-bold uppercase tracking-wider", getTextColor())}>
                                Total Net Cost
                            </label>
                            <div className={cn("text-2xl font-mono font-medium opacity-70", getTextColor())}>
                                {formatCurrency(netCost)}
                            </div>
                        </div>
                    </div>
                </div>
            </Card>

            <Card className={cn("transition-all duration-500 border", marginBg || "border-transparent")}>
                <div className="flex items-center gap-2.5 mb-3 border-b border-gray-500/10 pb-3">
                    <div className={cn("p-2 rounded-lg", theme === 'light' ? 'crm-tint-success' : 'bg-emerald-500/20 text-emerald-300')}>
                        <TrendingUp size={18} strokeWidth={2.5} />
                    </div>
                    <h3 className={cn("text-base font-bold font-serif", getTextColor())}>Profit Analysis</h3>
                </div>

                <div className="grid grid-cols-2 gap-8 items-center">
                    <div>
                        <p className={cn("text-xs font-bold uppercase tracking-wider mb-1", getTextColor())}>Gross Profit</p>
                        <div className={cn("text-4xl font-bold font-mono tracking-tight", marginColor)}>
                            {formatCurrency(grossProfit)}
                        </div>
                        {grossProfit < 0 && (
                            <div className="flex items-center gap-1 text-red-500 text-xs font-bold mt-2">
                                <TrendingDown size={14} /> Loss detected
                            </div>
                        )}
                    </div>

                    <div className="flex flex-col items-end">
                        <p className={cn("text-xs font-bold uppercase tracking-wider mb-1", getTextColor())}>Margin</p>
                        <div className={cn("text-3xl font-bold font-mono flex items-center gap-1", marginColor)}>
                            {marginPercent.toFixed(1)}%
                        </div>
                        <div className="mt-2 text-xs opacity-50 italic">Target: &gt;15%</div>
                    </div>
                </div>
            </Card>

            <VendorPaymentModal
                isOpen={!!payingVendor}
                onClose={() => setPayingVendor(null)}
                vendor={payingVendor}
                onSave={handleSaveVendorPayment}
            />
        </div>
    );
};

export const LeadDetails = ({ leadId, embedded = false, onClose, onDirtyChange }: {leadId?:string;embedded?:boolean;onClose?:()=>void;onDirtyChange?:(dirty:boolean)=>void} = {}) => {
  const { id: routeId } = useParams<{ id: string }>();
  const id=leadId || routeId;
  const navigate = useNavigate();
  const { leads, updateLead, updateLeadStatus, deleteLead, getLeadInteractions, getLeadReminders, addInteraction, addReminder, isLoading, loadError, retryLoad } = useLeadHistory();
  const { user, users } = useAuth();
  const { theme, getTextColor, getSecondaryTextColor, getInputClass } = useTheme();

  const [interactionText, setInteractionText] = useState('');
  const [interactionType, setInteractionType] = useState<InteractionType>('Note');
  const [interactionSentiment, setInteractionSentiment] = useState<Sentiment>('Neutral');
  const [isReminderModalOpen, setReminderModalOpen] = useState(false);
  // toast handled by react-hot-toast globally

  // Gatekeeper States
  const [isVendorModalOpen, setIsVendorModalOpen] = useState(false);
  const [pendingStatus, setPendingStatus] = useState<LeadStatus | null>(null);

  const [detailTab, setDetailTab] = useState('overview');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const lead = leads.find(l => l.id === id);
  const [formData, setFormData] = useState<Lead | undefined>(lead);

  useEffect(() => {
    if (lead && !isEditing) setFormData(lead);
  }, [lead, isEditing]);

  useEffect(() => { setIsEditing(false); setProfileError(''); setDetailTab('overview'); }, [id]);

  useEffect(() => { onDirtyChange?.(isEditing && !!lead && !!formData && JSON.stringify(formData)!==JSON.stringify(lead)); }, [isEditing,formData,lead,onDirtyChange]);

  if (!lead && isLoading) return <div className="p-8 text-center" role="status">Loading lead details…</div>;
  if (!lead && loadError) return <div className="p-8 text-center">{loadError} <button onClick={retryLoad}>Retry</button></div>;
  if (!lead || !formData) return <div className={cn("p-8 text-center opacity-50 font-mono", getTextColor())}>Lead not found</div>;

  const interactions = getLeadInteractions(lead.id);
  const reminders = getLeadReminders(lead.id);
  const upcoming = reminders.filter(reminder => !reminder.isCompleted)
      .sort((first, second) => new Date(first.dueDate).getTime() - new Date(second.dueDate).getTime());
  const [nextFollowUp] = upcoming;

  const handleStepClick = (status: LeadStatus, stepName: string, isRevert: boolean) => {
      if (isRevert) {
          const clickedIndex = WORKFLOW_ORDER.indexOf(status);
          const previousStatus = clickedIndex > 0 ? WORKFLOW_ORDER[clickedIndex - 1] : 'New';
          if (lead.status === previousStatus) return;
          const logMessage = `System: Status reverted to ${previousStatus} (undid ${stepName}).`;
          updateLeadStatus(lead.id, previousStatus, logMessage);
      } else {
          if (lead.status === status) return;

          // --- Gatekeeper Check for Workflow ---
          if (status === 'Proposal Sent') {
              if (!lead.vendors || lead.vendors.length === 0) {
                  setPendingStatus(status);
                  setIsVendorModalOpen(true);
                  return; // HALT
              }
          }

          let logMessage = `System: Status moved to ${status} via Workflow.`;

          if (status === 'Lost') {
              logMessage = `System: Lead marked as Lost.`;
              updateLeadStatus(lead.id, status, logMessage);
              return;
          }

          if (status === 'New') {
              logMessage = `System: Lead reactivated.`;
              updateLeadStatus(lead.id, status, logMessage);
              return;
          }

          if (status === 'Proposal Sent') {
                  toast.success('Quote shared! Status updated.');
          } else if (status === 'Won') {
              triggerConfetti();
          }
          updateLeadStatus(lead.id, status, logMessage);
      }
  };

  const handleVendorSave = (leadId: string, vendors: VendorDetail[], overrideTotalPrice?: number) => {
      // 1. Update vendors & commercials
      const totalCost = vendors.reduce((acc, v) => acc + (v.cost || 0), 0);
      // overrideTotalPrice lets you buy from several vendors but quote the
      // guest one combined lump sum instead of the sum of per-vendor prices.
      const totalPrice = overrideTotalPrice !== undefined ? overrideTotalPrice : vendors.reduce((acc, v) => acc + (v.price || 0), 0);

      const newCommercials = {
          sellingPrice: totalPrice,
          netCost: totalCost,
          vendorId: vendors[0].id,
          taxAmount: 0
      };

      const updatedLead = { ...formData!, vendors, commercials: newCommercials };
      setFormData(updatedLead); // Update local state
      updateLead(leadId, { vendors, commercials: newCommercials }); // Update context

      // 2. Resume Status Change
      if (pendingStatus) {
          updateLeadStatus(leadId, pendingStatus);

          if (pendingStatus === 'Proposal Sent') {
                  toast.success('Proposal prepared & status updated!');
          }
      } else {
          toast.success('Commercials saved.');
      }

      setPendingStatus(null);
  };

  // Appends one auto-generated vendor row (from the rate-engine costing panel)
  // to the existing vendor list, reusing handleVendorSave's total recompute.
  const handleSaveGeneratedVendor = (vendor: VendorDetail) => {
      handleVendorSave(lead.id, [...(lead.vendors || []), vendor]);
  };

  // Timestamped, permanent record of exactly what was quoted (room/category, plan, dates,
  // pricing) — logged to Interaction History so it's referenceable later, independent of
  // whatever the vendor row's cost/price fields get edited to afterwards.
  const handleLogQuoteNote = (content: string) => {
      addInteraction({ id: generateId(), leadId: lead.id, type: 'Note', content, timestamp: new Date().toISOString() });
  };

  const handleLogInteraction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!interactionText.trim()) return;
    const newInteraction: Interaction = {
      id: generateId(),
      leadId: lead.id,
      type: interactionType,
      content: interactionText,
      timestamp: new Date().toISOString(),
      sentiment: interactionSentiment
    };
    addInteraction(newInteraction);
    setInteractionText('');
    setInteractionSentiment('Neutral');
  };

  const handleAddReminder = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const newReminder: Reminder = {
      id: generateId(),
      leadId: lead.id,
      task: fd.get('task') as string,
      dueDate: fd.get('dueDate') as string,
      isCompleted: false
    };
    addReminder(newReminder);
    setReminderModalOpen(false);
  };

  const discardProfile = () => { setFormData(lead); setIsEditing(false); setProfileError(''); };
  const handleSaveProfile = async () => {
      if (!formData || profileSaving) return;
      if (!formData.name.trim()) { setProfileError('Please enter the client name.'); return; }
      setProfileSaving(true); setProfileError('');
      try { await updateLead(lead.id, formData, { throwOnError: true }); setIsEditing(false); toast.success('Lead changes saved'); }
      catch (error: any) { setProfileError(error?.message || 'Changes could not be saved. Your edits are still here.'); }
      finally { setProfileSaving(false); }
  };

  const handleDeleteLead = async () => {
      if (!window.confirm("Are you sure? This cannot be undone.")) return;
      try {
          // Must await: migration 007's ON DELETE RESTRICT can legitimately refuse
          // this (lead has payments or an issued invoice). Navigating away first
          // would show the user a success-looking redirect on a failed delete.
          await deleteLead(lead.id);
          if(embedded) onClose?.(); else navigate('/leads');
      } catch (err: any) {
          toast.error(err?.message || 'Could not delete this lead.', { duration: 6000 });
      }
  };

  const handleCopyBrief = async () => {
      const brief = generateVendorBrief(lead);
      try {
          await navigator.clipboard.writeText(brief);
          toast.success('Vendor brief copied!');
      } catch (err) {
          console.error("Failed to copy brief", err);
      }
  };

  const editInputClass = cn(
      "bg-transparent border-b border-gray-500/30 focus:border-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--crm-accent)] w-full transition-colors pb-1 text-sm font-medium",
      getTextColor()
  );

  const profileContent = (
<fieldset disabled={profileSaving}><Card>
                  <div className="flex items-center gap-2.5 mb-3 border-b border-gray-500/10 pb-3">
                      <div className={cn("p-2 rounded-lg", theme === 'light' ? 'bg-slate-100 text-slate-700' : 'bg-white/10 text-white')}>
                          <User size={18} strokeWidth={2.5} />
                      </div>
                      <h3 className={cn("text-base font-bold font-serif", getTextColor())}>Trip Profile</h3>

                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
                      {/* Contact */}
                      <div className="space-y-4">
                          <h4 className={cn("text-xs font-bold uppercase tracking-wider", getTextColor())}>Contact Info</h4>
                          <div className="space-y-3">
                              {isEditing && <LeadAvatarPicker lead={formData}
                                  onChange={portraitId => setFormData({
                                      ...formData, contact: { ...formData.contact, portraitId },
                                  })}/>}
                              <div>
                                  <label className="text-[10px] text-[color:var(--crm-muted)] block mb-1">Name</label>
                                  {isEditing ? (
                                      <input
                                          aria-label="Name" value={formData.name}
                                          onChange={e => setFormData({...formData, name: e.target.value})}
                                          className={editInputClass}
                                          placeholder="Client name"
                                      />
                                  ) : (
                                      <span className="text-sm font-semibold">{lead.name}</span>
                                  )}
                              </div>
                              <div>
                                  <label className="text-[10px] text-[color:var(--crm-muted)] block mb-1">Phone</label>
                                  {isEditing ? (
                                      <input
                                          aria-label="Phone" value={formData.contact.phone}
                                          onChange={e => setFormData({...formData, contact: {...formData.contact, phone: e.target.value}})}
                                          className={editInputClass}
                                      />
                                  ) : (
                                      <div className="flex items-center justify-between">
                                          <span className="font-mono text-sm">{lead.contact.phone}</span>
                                          <div className="flex gap-2">
                                              <DialButton phoneNumber={lead.contact.phone} className="w-8 h-8" />
                                              <a aria-label={`Message ${lead.name} on WhatsApp`} href={`https://wa.me/${lead.contact.phone.replace(/[^0-9]/g, '')}`} target="_blank" rel="noreferrer" className={cn("w-8 h-8 flex items-center justify-center rounded-full bg-green-50 text-green-600 hover:bg-green-100 transition-all active:scale-90")}>
                                                  <MessageCircle size={14} strokeWidth={2.5} />
                                              </a>
                                          </div>
                                      </div>
                                  )}
                              </div>
                              <div>
                                  <label className="text-[10px] text-[color:var(--crm-muted)] block mb-1">Email</label>
                                  {isEditing ? (
                                      <input
                                          aria-label="Email" value={formData.contact.email}
                                          onChange={e => setFormData({...formData, contact: {...formData.contact, email: e.target.value}})}
                                          className={editInputClass}
                                      />
                                  ) : (
                                      <span className="text-sm">{lead.contact.email || '-'}</span>
                                  )}
                              </div>
                              <div>
                                  <label className="text-[10px] text-[color:var(--crm-muted)] block mb-1">Assigned To</label>
                                  {isEditing && user?.role === 'admin' ? (
                                      <SearchSelect label="Assigned employee" value={formData.assignedTo || 'Unassigned'} allowClear={false} disabled={profileSaving} options={[{ value: 'Unassigned', label: 'Unassigned' }, ...users.filter(u => u.role === 'agent').map(u => ({ value: u.name, label: u.name }))]} onChange={value => setFormData({...formData, assignedTo: value === 'Unassigned' ? null : value})} />
                                  ) : (
                                      <span className="text-sm font-medium">{(!lead.assignedTo || lead.assignedTo === 'System' || lead.assignedTo === 'Unassigned') ? 'Admin' : lead.assignedTo}</span>
                                  )}
                              </div>
                              <div>
                                  <label className="text-[10px] text-[color:var(--crm-muted)] block mb-1">Lead Source</label>
                                  <span className="text-sm font-medium">{lead.source || 'Manual CRM entry'}</span>
                              </div>
                          </div>
                      </div>

                      {/* Key Details */}
                      <div className="space-y-4">
                          <h4 className={cn("text-xs font-bold uppercase tracking-wider", getTextColor())}>Trip Basics</h4>
                          <div className="space-y-3">
                              <div className="grid grid-cols-2 gap-4">
                                  <div>
                                      <label className="text-[10px] text-[color:var(--crm-muted)] block mb-1">Destination</label>
                                      {isEditing ? (
                                          <input
                                              aria-label="Destination" value={formData.tripDetails.destination}
                                              onChange={e => setFormData({...formData, tripDetails: {...formData.tripDetails, destination: e.target.value}})}
                                              className={editInputClass}
                                          />
                                      ) : (
                                          <span className="text-sm font-medium">{lead.tripDetails.destination}</span>
                                      )}
                                  </div>
                                  <div className="ui-trip-date">
                                      <label className="text-[10px] text-[color:var(--crm-muted)] block mb-1">Start Date</label>
                                      {isEditing ? (
                                          <DateField label="Trip start date"
                                              value={formData.tripDetails.startDate}
                                              onValueChange={value => setFormData({...formData, tripDetails: {...formData.tripDetails, startDate: value}})}

                                          />
                                      ) : (
                                          <span className="text-sm font-mono">{formatDate(lead.tripDetails.startDate)}</span>
                                      )}
                                  </div>
                              </div>
                              <div className="grid grid-cols-2 gap-4">
                                  <div>
                                      <label className="text-[10px] text-[color:var(--crm-muted)] block mb-1">Nights</label>
                                      {isEditing ? (
                                          <input
                                              type="number"
                                              min={1}
                                              aria-label="Nights" value={formData.tripDetails.nights ?? ''}
                                              onChange={e => setFormData({...formData, tripDetails: {...formData.tripDetails, nights: e.target.value ? Number(e.target.value) : undefined}})}
                                              className={editInputClass}
                                          />
                                      ) : (
                                          <span className="text-sm font-mono">{lead.tripDetails.nights ? `${lead.tripDetails.nights} Nights` : '—'}</span>
                                      )}
                                  </div>
                                  <div>
                                      <label className="text-[10px] text-[color:var(--crm-muted)] block mb-1">Budget</label>
                                      {isEditing ? (
                                          <input
                                              type="number"
                                              aria-label="Budget" value={formData.tripDetails.budget}
                                              onChange={e => setFormData({...formData, tripDetails: {...formData.tripDetails, budget: Number(e.target.value)}})}
                                              className={editInputClass}
                                          />
                                      ) : (
                                          <span className="text-sm font-mono font-bold crm-text-success">{formatCurrency(lead.tripDetails.budget)}</span>
                                      )}
                                  </div>
                              </div>
                          </div>
                      </div>
                  </div>

                  <div className="mt-8 pt-6 border-t border-gray-500/10">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                          <div className="space-y-2">
                              <PaxSelector
                                  value={formData.tripDetails.paxConfig}
                                  onChange={(p) => setFormData({...formData, tripDetails: {...formData.tripDetails, paxConfig: p}})}
                                  readOnly={!isEditing}
                              />
                          </div>
                          <div className="space-y-2">
                              <TravelPreferences
                                  value={formData.preferences}
                                  onChange={(p) => setFormData({...formData, preferences: p})}
                                  readOnly={!isEditing}
                              />
                          </div>
                      </div>
                  </div>

                  {Object.keys(lead.tripDetails.websiteFields || {}).length > 0 && (
                      <div className="mt-6 pt-5 border-t border-gray-500/10">
                          <p className={cn("text-xs font-bold uppercase tracking-wider mb-3", getTextColor())}>Website Enquiry Details</p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-3">
                              {Object.entries(lead.tripDetails.websiteFields || {}).map(([label, value]) => (
                                  <div key={label} className="min-w-0">
                                      <p className="text-[10px] uppercase tracking-wide opacity-45 mb-0.5">{label}</p>
                                      <p className="text-sm font-medium break-words">{value}</p>
                                  </div>
                              ))}
                          </div>
                      </div>
                  )}
              </Card></fieldset>
  );

  return (
    <div className={cn("max-w-[1680px] mx-auto relative pb-10", !embedded && "animate-in fade-in slide-in-from-right-8 duration-500")}>


      {/* --- Gatekeeper Modal --- */}
      <VendorManagementModal
          isOpen={isVendorModalOpen}
          onClose={() => setIsVendorModalOpen(false)}
          leadId={lead.id}
          onSave={handleVendorSave}
      />

      <header className="travel-lead-header lead-identity-card atlas-heading">
        <div className="lead-identity">
          {!embedded && <Button disabled={profileSaving} variant="ghost"
            onClick={() => {
              const target = sessionStore.getItem(`tte-lead-workspace:${user?.id || 'anonymous'}:return`);
              navigate(target?.startsWith('/leads?') ? target : '/leads');
            }} aria-label="Back to lead workspace" className="lead-back">
            <ArrowLeft size={18} aria-hidden="true"/>
          </Button>}
          <LeadAvatar lead={isEditing ? formData : lead} size={40}/>
          <div className="lead-identity-name">
            <h1>{lead.name}</h1>
            <div className="lead-identity-meta">
              <LeadCodeChip code={lead.leadCode}/>
              <span className="lead-identity-stage" data-stage={lead.status}>{lead.status}</span>
              {lead.assignedTo && <span title="Lead owner">{lead.assignedTo}</span>}
            </div>
          </div>
        </div>
        <div className="lead-fact-strip">
          {lead.tripDetails.destination && <span><MapPin size={14} aria-hidden="true"/>{lead.tripDetails.destination}</span>}
          {lead.tripDetails.startDate && <span><Calendar size={14} aria-hidden="true"/>{formatDate(lead.tripDetails.startDate)}</span>}
          <span><Users size={14} aria-hidden="true"/>{lead.tripDetails.paxConfig.adults} adults{lead.tripDetails.paxConfig.children ? ` · ${lead.tripDetails.paxConfig.children} kids` : ''}</span>
          {lead.tripDetails.budget > 0 && <span className="lead-budget" title="Budget">{formatCurrency(lead.tripDetails.budget)}</span>}
        </div>
        <div className="lead-quick-actions">
          {lead.contact?.phone && /[0-9]/.test(lead.contact.phone) && <>
            <a className="lead-call" href={`tel:${lead.contact.phone}`}><Phone size={16} aria-hidden="true"/>Call</a>
            <a className="lead-message" href={`https://wa.me/${lead.contact.phone.replace(/\D/g, '')}`} target="_blank" rel="noreferrer"><MessageCircle size={16} aria-hidden="true"/>WhatsApp</a>
          </>}
          <button type="button" onClick={() => setReminderModalOpen(true)}><Clock size={16} aria-hidden="true"/>Follow-up</button>
          <button type="button" disabled={profileSaving} aria-label={isEditing ? 'Cancel Edit' : 'Edit Lead'}
            onClick={() => { if (isEditing) discardProfile(); else { setIsEditing(true); setDetailTab('trip'); } }}>
            {isEditing ? <X size={16} aria-hidden="true"/> : <Pencil size={16} aria-hidden="true"/>}
            {isEditing ? 'Cancel' : 'Edit'}
          </button>
          <details className="lead-quick-more">
            <summary aria-label="More actions" title="More actions"><Ellipsis size={19} aria-hidden="true"/><span>More</span></summary>
            <div className="lead-menu-actions">
              <Button variant="secondary" onClick={handleCopyBrief}><ClipboardList size={16}/>Copy brief</Button>
              {lead.contact.email && <a href={`mailto:${lead.contact.email}`}><Mail size={16} aria-hidden="true"/>Email</a>}
              {lead.status === 'Lost' ? <Button variant="secondary" onClick={() => handleStepClick('New', 'Reactivate', false)}><RefreshCw size={16}/>Reactivate</Button>
                : <Button variant="secondary" onClick={() => handleStepClick('Lost', 'Lost', false)}><XCircle size={16}/>Mark as lost</Button>}
              <Button aria-label="Delete lead" variant="danger" onClick={handleDeleteLead}><Trash2 size={16}/>Delete lead</Button>
            </div>
          </details>
        </div>
      </header>

      <WorkspaceTabs id="lead-detail" label="Lead sections" value={detailTab} onChange={setDetailTab} options={[
        { value: 'overview', label: 'Overview' }, { value: 'activity', label: 'Activity & chat' },
        { value: 'trip', label: 'Trip details' }, { value: 'quotes', label: 'Quotations' },
        { value: 'payments', label: 'Payments' }, { value: 'documents', label: 'Documents' },
      ]}/>
      <TabPanel id="lead-detail" value="overview" active={detailTab}>{detailTab === 'overview' && <>
        <section className="lead-overview-progress" aria-label="Pipeline">
          <WorkflowStepper currentStatus={lead.status} onStepClick={handleStepClick}/>
        </section>
        <div className="lead-overview-grid">
          <section className="lead-overview-card">
            <header><Clock size={16} aria-hidden="true"/><h2>Next follow-up</h2>{upcoming.length > 0 && <span className="lead-overview-count" title="Open follow-ups">{upcoming.length}</span>}</header>
            {nextFollowUp ? <>
              <strong className="lead-next-task">{nextFollowUp.task}</strong>
              <div className="lead-overview-meta">
                {new Date(nextFollowUp.dueDate) < new Date() && <span className="crm-tint-danger">Overdue</span>}
                <time dateTime={nextFollowUp.dueDate}>{new Date(nextFollowUp.dueDate).toLocaleString('en-IN', { day:'numeric', month:'short', hour:'numeric', minute:'2-digit', timeZone:'Asia/Kolkata' })}</time>
              </div>
              {upcoming.length > 1 && <details className="lead-remaining-tasks"><summary>{upcoming.length - 1} more follow-ups</summary>
                <ul>{upcoming.slice(1).map(reminder => <li key={reminder.id}>{reminder.task} · {formatDate(reminder.dueDate)}</li>)}</ul>
              </details>}
            </> : <p>No follow-up scheduled.</p>}
          </section>
          <section className="lead-overview-card">
            <header><History size={16} aria-hidden="true"/><h2>Recent activity</h2>
              <button type="button" className="lead-activity-link" onClick={() => setDetailTab('activity')}>View all</button>
            </header>
            <ActivityTimeline events={interactions.slice(0, 2)}/>
          </section>
        </div>
      </>}</TabPanel>
      <TabPanel id="lead-detail" value="trip" active={detailTab}>{detailTab === 'trip' && profileContent}</TabPanel>
      <TabPanel id="lead-detail" value="quotes" active={detailTab}>{detailTab === 'quotes' && <CommercialsView
                  lead={lead}
                  commercials={formData.commercials || { sellingPrice: 0, netCost: 0, vendorId: '' }}
                  onEdit={() => setIsVendorModalOpen(true)}
                  onSaveVendor={handleSaveGeneratedVendor}
                  onLogNote={handleLogQuoteNote}
              />}</TabPanel>
      <TabPanel id="lead-detail" value="payments" active={detailTab}>{detailTab === 'payments' && <div className="max-w-3xl"><PaymentLinkWidget lead={lead}/></div>}</TabPanel>
      <TabPanel id="lead-detail" value="activity" active={detailTab}>{detailTab === 'activity' && <div className="lead-conversation-layout"><WhatsAppChatWidget lead={lead}/><div className="space-y-3"><Card noPadding className="p-3">
                      <form onSubmit={handleLogInteraction}>
                          <label className="lead-activity-kind">Log activity <select value={interactionType} onChange={event => setInteractionType(event.target.value as InteractionType)}><option>Note</option><option>Call</option><option>Email</option></select></label>
                          <div className="relative">
                              <input
                                  aria-label="Log a call, note or update" placeholder="Log a call, note, or update..."
                                  className={cn("w-full bg-transparent text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--crm-accent)] pr-10", getInputClass(), "border-none shadow-none focus:ring-0")}
                                  value={interactionText}
                                  onChange={(e) => setInteractionText(e.target.value)}
                              />
                              <button
                                  aria-label="Save interaction" type="submit"
                                  disabled={!interactionText.trim()}
                                  className={cn(
                                      "absolute right-0 top-1/2 -translate-y-1/2 p-1.5 rounded-full disabled:opacity-30 disabled:hover:bg-transparent transition-all active:scale-90",
                                      theme === 'light' ? 'text-slate-900 hover:bg-slate-100' : 'text-white hover:bg-white/10'
                                  )}
                              >
                                  <Send size={14} strokeWidth={2.5} />
                              </button>
                          </div>
                          {interactionText.trim() && (
                              <div className="flex items-center gap-1.5 mt-2 pt-2 border-t border-gray-100/50">
                                  <span className={cn("text-[10px] font-semibold opacity-40 mr-0.5", getTextColor())}>Sentiment:</span>
                                  {(['Positive', 'Neutral', 'Negative'] as Sentiment[]).map(s => (
                                      <button
                                          key={s}
                                          type="button"
                                          aria-pressed={interactionSentiment === s}
                                          onClick={() => setInteractionSentiment(s)}
                                          className={cn(
                                              "text-[10px] font-bold px-2 py-0.5 rounded-full border transition-all inline-flex items-center gap-1 active:scale-95",
                                              interactionSentiment === s
                                                  ? s === 'Positive' ? 'bg-emerald-100 text-emerald-700 border-emerald-300'
                                                  : s === 'Negative' ? 'bg-rose-100 text-rose-700 border-rose-300'
                                                  : 'bg-slate-100 text-slate-600 border-slate-300'
                                                  : 'border-transparent text-gray-400 hover:border-gray-200'
                                          )}
                                      >
                                          {s === 'Positive' ? <ThumbsUp size={11} strokeWidth={2.5} /> : s === 'Negative' ? <ThumbsDown size={11} strokeWidth={2.5} /> : <Minus size={11} strokeWidth={2.5} />}
                                          {s}
                                      </button>
                                  ))}
                              </div>
                          )}
                      </form>
                  </Card><Card><ActivityTimeline events={interactions.map(interaction => ({ ...interaction, content: interaction.content, type: interaction.sentiment && interaction.sentiment !== 'Neutral' ? `${interaction.type} · ${interaction.sentiment}` : interaction.type }))}/></Card></div></div>}</TabPanel>
      <TabPanel id="lead-detail" value="documents" active={detailTab}>{detailTab === 'documents' && <div className="max-w-3xl"><DocumentsPanel leadId={lead.id} uploadedBy={user?.name || 'Unknown'}/></div>}</TabPanel>
      <SaveChangesBar dirty={isEditing && JSON.stringify(formData) !== JSON.stringify(lead)} saving={profileSaving} error={profileError} onSave={handleSaveProfile} onDiscard={discardProfile}/>

      {/* Reminder Modal */}
      <Modal isOpen={isReminderModalOpen} onClose={() => setReminderModalOpen(false)} title="Set Follow-up">
          <form onSubmit={handleAddReminder} className="space-y-4">
              <div className="space-y-1.5">
                  <label className={cn("text-xs font-bold uppercase tracking-wider", getTextColor())}>Task</label>
                  <input name="task" aria-label="Task" required placeholder="e.g. Call to discuss budget" className={cn("w-full p-3 rounded-lg border focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--crm-accent)]", getInputClass())} data-autofocus />
              </div>
              <div className="space-y-1.5">
                  <label className={cn("text-xs font-bold uppercase tracking-wider", getTextColor())}>Due Date</label>
                  <input name="dueDate" aria-label="Due date" type="datetime-local" required className={cn("w-full p-3 rounded-lg border focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--crm-accent)] font-mono", getInputClass())} />
              </div>
              <div className="flex justify-end pt-2">
                  <Button type="submit">Save Task</Button>
              </div>
          </form>
      </Modal>

    </div>
  );
};
