import {useRememberGuest} from '../components/QuickDesk';
import './lead-detail.css';
import { LeadAvatar } from '../components/ui/UserAvatar';
import { LeadAvatarPicker } from '../components/leads/LeadAvatarPicker';
import { sessionStore } from '../lib/browserStorage';

import React, { useEffect, useId, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useLeadHistory, useLeads } from '../contexts/LeadContext';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { DateField, SearchSelect, SaveChangesBar } from '../components/ui/WorkspaceControls';
import { ActivityTimeline } from '../components/ui/WorkspaceVisuals';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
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
import { InteractionType, Interaction, Reminder, LeadStatus, Commercials, Lead, VendorDetail, Sentiment } from '../types';
import { formatCurrency, formatDate, generateId, cn } from '../utils/helpers';
import { triggerConfetti } from '../utils/celebration';
import toast from 'react-hot-toast';
import type { Icon } from '@phosphor-icons/react';
import { CalculatorIcon } from '@phosphor-icons/react/dist/csr/Calculator';
import { ChatCircleDotsIcon } from '@phosphor-icons/react/dist/csr/ChatCircleDots';
import { ClipboardTextIcon } from '@phosphor-icons/react/dist/csr/ClipboardText';
import { ClockIcon } from '@phosphor-icons/react/dist/csr/Clock';
import { CreditCardIcon } from '@phosphor-icons/react/dist/csr/CreditCard';
import { FolderOpenIcon } from '@phosphor-icons/react/dist/csr/FolderOpen';
import { LayoutIcon } from '@phosphor-icons/react/dist/csr/Layout';
import { MapPinIcon } from '@phosphor-icons/react/dist/csr/MapPin';
import { WhatsappLogoIcon } from '@phosphor-icons/react/dist/csr/WhatsappLogo';
import {
  Phone,
  Mail,
  Calendar,
  Users,
  Tag,
  ArrowLeft,
  PhoneCall,
  AlertCircle,
  Pencil,
  Save,
  X,
  CheckCircle2,
  User,
  CheckSquare,
  Trash2,
  AlertTriangle,
  Briefcase,
  Copy,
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
  Minus,
  ChevronRight,
  ChevronDown
} from 'lucide-react';

const vendorCurrency = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
});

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
    const { saveVendorPayment } = useLeads();
    const [payingVendorId, setPayingVendorId] = useState<string | null>(null);
    const payingVendor = lead.vendors?.find(vendor => vendor.id === payingVendorId) ?? null;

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
                            <CalculatorIcon size={18} weight="duotone" aria-hidden="true"/>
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
                                    <div className="flex flex-wrap justify-between items-center gap-y-1 text-sm">
                                        <div className="min-w-0 flex-1 basis-32 pr-3">
                                            <span className={cn("font-semibold", getTextColor())}>{v.name}</span>
                                            {v.serviceDetails && <p className={cn("text-xs mt-0.5 whitespace-pre-wrap break-words", getSecondaryTextColor())}>{v.serviceDetails}</p>}
                                        </div>
                                        <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs tabular-nums">
                                            <span className={cn(getSecondaryTextColor())}>Buy: {vendorCurrency.format(v.cost)}</span>
                                            <span className={cn("font-bold", getTextColor())}>Sell: {vendorCurrency.format(v.price)}</span>
                                        </div>
                                    </div>
                                    {payStatus && (
                                        <div className="flex items-center justify-between gap-2 mt-2 pt-2 border-t border-gray-500/10">
                                            <span className={cn('inline-flex items-center gap-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full border', payChip)}>
                                                {payStatus === 'paid' ? 'Vendor Paid' : payStatus === 'partial' ? `Partial · ${vendorCurrency.format(paid)} of ${vendorCurrency.format(v.cost)}` : 'Vendor Unpaid'}
                                            </span>
                                            <button
                                                onClick={() => setPayingVendorId(v.id)}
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
                                    <span className="font-mono">{vendorCurrency.format(totalVendorPaid)} paid of {vendorCurrency.format(totalVendorOwed)} owed</span>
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
                                {vendorCurrency.format(sellingPrice)}
                            </div>
                        </div>

                        <div className="space-y-1">
                            <label className={cn("text-xs font-bold uppercase tracking-wider", getTextColor())}>
                                Total Net Cost
                            </label>
                            <div className={cn("text-2xl font-mono font-medium opacity-70", getTextColor())}>
                                {vendorCurrency.format(netCost)}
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
                            {vendorCurrency.format(grossProfit)}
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
                onClose={() => setPayingVendorId(null)}
                vendor={payingVendor}
                onSave={(vendor, change) => saveVendorPayment(lead.id, vendor, change)}
            />
        </div>
    );
};

const LEAD_SECTIONS = [
  { key: 'overview', label: 'Overview', icon: LayoutIcon },
  { key: 'trip', label: 'Trip details', icon: MapPinIcon },
  { key: 'activity', label: 'Activity & chat', icon: ChatCircleDotsIcon },
  { key: 'payments', label: 'Payments', icon: CreditCardIcon },
  { key: 'documents', label: 'Documents', icon: FolderOpenIcon },
  { key: 'quotes', label: 'Quotations', icon: CalculatorIcon },
] as const;

type LeadSectionKey = typeof LEAD_SECTIONS[number]['key'];

function LeadRecordSection({ id, title, icon: Icon, action, defer = false, children }: {
  id: string; title: string; icon: Icon; action?: React.ReactNode; defer?: boolean; children: React.ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const [ready, setReady] = useState(!defer);
  useEffect(() => {
    if (ready || !ref.current) return;
    if (typeof IntersectionObserver !== 'function') { setReady(true); return; }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        setReady(true);
        observer.disconnect();
      }
    }, { rootMargin: '240px 0px' });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [ready]);

  return <section ref={ref} id={id} className="lead-record-section" aria-labelledby={id + '-title'}>
    <header className="lead-record-section-head">
      <span className="lead-record-icon"><Icon size={19} weight="duotone" aria-hidden="true"/></span>
      <h2 id={id + '-title'} tabIndex={-1}>{title}</h2>
      {action}
    </header>
    {ready ? children : <div className="lead-record-placeholder" aria-hidden="true"/>}
  </section>;
}

export const LeadDetails = ({ leadId, embedded = false, onClose, onDirtyChange }: {leadId?:string;embedded?:boolean;onClose?:()=>void;onDirtyChange?:(dirty:boolean)=>void} = {}) => {
  const { id: routeId } = useParams<{ id: string }>();
  const id=leadId || routeId;
  const navigate = useNavigate();
  const { leads, updateLead, updateLeadStatus, deleteLead, getLeadInteractions, getLeadReminders, addInteraction, addReminder, isLoading, loadError, retryLoad } = useLeadHistory();
  const { user, users } = useAuth();
  const { theme, getTextColor, getSecondaryTextColor, getInputClass } = useTheme();

  const [interactionText, setInteractionText] = useState('');
  const [notesOpen, setNotesOpen] = useState(false);
  const [interactionType, setInteractionType] = useState<InteractionType>('Note');
  const [interactionSentiment, setInteractionSentiment] = useState<Sentiment>('Neutral');
  const [isReminderModalOpen, setReminderModalOpen] = useState(false);
  // toast handled by react-hot-toast globally

  // Gatekeeper States
  const [isVendorModalOpen, setIsVendorModalOpen] = useState(false);
  const [pendingStatus, setPendingStatus] = useState<LeadStatus | null>(null);

  const recordId = useId();
  const sectionId = (key: LeadSectionKey) => recordId + '-' + key;
  const jumpToSection = (key: LeadSectionKey) => {
    const section = document.getElementById(sectionId(key));
    if (!section) return;
    if (document.documentElement.dataset.motion === 'full' && typeof section.animate === 'function') {
      section.animate([{boxShadow:'0 0 0 2px var(--crm-accent)'},{boxShadow:'0 0 0 5px transparent'}],{duration:720,easing:'ease-out'});
    }
    section.querySelector<HTMLElement>('h1, h2')?.focus({ preventScroll: true });
    section.scrollIntoView({ block: 'start' });
    const sidebar = section.parentElement;
    if (sidebar?.classList.contains('lead-record-sidebar') && sidebar.scrollHeight > sidebar.clientHeight) {
      const navigation = sidebar.closest('.lead-record')?.querySelector('.lead-section-nav');
      const visibleTop = Math.max(
        sidebar.getBoundingClientRect().top + sidebar.clientTop,
        (navigation?.getBoundingClientRect().bottom ?? 0) + 4
      );
      sidebar.scrollTop += section.getBoundingClientRect().top - visibleTop;
    }
  };
  const openFollowUp = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.currentTarget.focus({ preventScroll: true });
    setReminderModalOpen(true);
  };
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const lead = leads.find(l => l.id === id);
  useRememberGuest(lead?.id);
  const [formData, setFormData] = useState<Lead | undefined>(lead);

  useEffect(() => {
    if (lead && !isEditing) setFormData(lead);
  }, [lead, isEditing]);

  useEffect(() => {
    setIsEditing(false);
    setProfileError('');
    setNotesOpen(false);
    setInteractionText('');
    setInteractionType('Note');
    setInteractionSentiment('Neutral');
  }, [id]);

  useEffect(() => { onDirtyChange?.(isEditing && !!lead && !!formData && JSON.stringify(formData)!==JSON.stringify(lead)); }, [isEditing,formData,lead,onDirtyChange]);

  if (!lead && isLoading) return <div className="p-8 text-center" role="status">Loading lead details…</div>;
  if (!lead && loadError) return <div className="p-8 text-center">{loadError} <button onClick={retryLoad}>Retry</button></div>;
  if (!lead || !formData) return <div className={cn("p-8 text-center opacity-50 font-mono", getTextColor())}>Lead not found</div>;

  const activity = getLeadInteractions(lead.id).filter(interaction => interaction.type !== 'WhatsApp');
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
  const editProfile = () => {
    setIsEditing(true);
    jumpToSection('trip');
  };
  const handleSaveProfile = async () => {
      if (!formData || profileSaving) return;
      if (!formData.name.trim()) { setProfileError('Please enter the client name.'); return; }
      setProfileSaving(true); setProfileError('');
      try {
          const { name, contact, tripDetails, preferences, assignedTo } = formData;
          await updateLead(lead.id, {
              name, contact, tripDetails, preferences,
              ...(user?.role === 'admin' ? { assignedTo } : {}),
          }, { throwOnError: true });
          setIsEditing(false);
          toast.success('Lead changes saved');
      }
      catch (error: any) { setProfileError(error?.message || 'Changes could not be saved. Your edits are still here.'); }
      finally { setProfileSaving(false); }
  };

  const handleDeleteLead = async () => {
      if (!window.confirm("Are you sure? This cannot be undone.")) return;
      try {
          // Must await: migration 007's ON DELETE RESTRICT can legitimately refuse
          // this (lead has payments or an issued receipt). Navigating away first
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

  const enquiryFacts: [string, string][] = [];
  const enquiryMessages: [string, string][] = [];
  for (const field of Object.entries(lead.tripDetails.websiteFields ?? {})) {
    const label = field[0].toLowerCase().replace(/[^a-z]/g, '');
    const isMessage = /^(message|yourmessage|comments|enquiry|inquiry|additionaldetails)$/.test(label);
    (isMessage ? enquiryMessages : enquiryFacts).push(field);
  }

  const profileContent = (
    <fieldset className="lead-profile" disabled={profileSaving}>
      {isEditing ? <Card>
                  <div className="lead-profile-edit-head">
                      <h3>Edit trip profile</h3>
                      <Button size="sm" variant="secondary" onClick={discardProfile}>Cancel edit</Button>
                  </div>
                  <div className="lead-profile-columns">
                      {/* Contact */}
                      <div className="space-y-4">
                          <h4 className="lead-profile-subhead">Contact info</h4>
                          <div className="space-y-3">
                              <LeadAvatarPicker lead={formData} onChange={portraitId => setFormData({
                                  ...formData, contact: { ...formData.contact, portraitId },
                              })}/>
                              <label className="lead-profile-field">Name
                                  <input aria-label="Name" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} className={editInputClass} placeholder="Client name"/>
                              </label>
                              <label className="lead-profile-field">Phone
                                  <input aria-label="Phone" value={formData.contact.phone} onChange={e => setFormData({...formData, contact: {...formData.contact, phone: e.target.value}})} className={editInputClass}/>
                              </label>
                              <label className="lead-profile-field">Email
                                  <input aria-label="Email" value={formData.contact.email} onChange={e => setFormData({...formData, contact: {...formData.contact, email: e.target.value}})} className={editInputClass}/>
                              </label>
                              <div className="lead-profile-field">Assigned to
                                  {user?.role === 'admin' ? (
                                      <SearchSelect label="Assigned employee" value={formData.assignedTo || 'Unassigned'} allowClear={false} disabled={profileSaving} options={[{ value: 'Unassigned', label: 'Unassigned' }, ...users.filter(u => u.role === 'agent').map(u => ({ value: u.name, label: u.name }))]} onChange={value => setFormData({...formData, assignedTo: value === 'Unassigned' ? null : value})} />
                                  ) : <strong>{lead.assignedTo || 'Unassigned'}</strong>}
                              </div>
                          </div>
                      </div>

                      <div className="space-y-4">
                          <h4 className="lead-profile-subhead">Trip basics</h4>
                          <div className="lead-profile-facts">
                              <label className="lead-profile-field">Destination
                                  <input aria-label="Destination" value={formData.tripDetails.destination} onChange={e => setFormData({...formData, tripDetails: {...formData.tripDetails, destination: e.target.value}})} className={editInputClass}/>
                              </label>
                              <div className="lead-profile-field">Start date
                                  <DateField label="Trip start date" value={formData.tripDetails.startDate} onValueChange={value => setFormData({...formData, tripDetails: {...formData.tripDetails, startDate: value}})}/>
                              </div>
                              <label className="lead-profile-field">Nights
                                  <input type="number" min={1} aria-label="Nights" value={formData.tripDetails.nights ?? ''} onChange={e => setFormData({...formData, tripDetails: {...formData.tripDetails, nights: e.target.value ? Number(e.target.value) : undefined}})} className={editInputClass}/>
                              </label>
                              <label className="lead-profile-field">Budget
                                  <input type="number" aria-label="Budget" value={formData.tripDetails.budget} onChange={e => setFormData({...formData, tripDetails: {...formData.tripDetails, budget: Number(e.target.value)}})} className={editInputClass}/>
                              </label>
                          </div>
                          <PaxSelector value={formData.tripDetails.paxConfig} onChange={paxConfig => setFormData({...formData, tripDetails: {...formData.tripDetails, paxConfig}})}/>
                          <TravelPreferences value={formData.preferences} onChange={preferences => setFormData({...formData, preferences})}/>
                      </div>
                  </div>
              </Card> : <Card className="lead-profile-summary">
                  <div className="lead-profile-columns">
                      <div>
                          <h3 className="lead-profile-subhead"><User size={15} aria-hidden="true"/> Contact</h3>
                          <dl className="lead-profile-facts">
                              <div><dt>Phone</dt><dd>{lead.contact.phone || '—'}</dd></div>
                              <div><dt>Email</dt><dd>{lead.contact.email ? <a href={`mailto:${lead.contact.email}`}>{lead.contact.email}</a> : '—'}</dd></div>
                              <div><dt>Assigned to</dt><dd>{lead.assignedTo || 'Unassigned'}</dd></div>
                              <div><dt>Lead source</dt><dd>{lead.source || 'Manual CRM entry'}</dd></div>
                          </dl>
                      </div>
                      <div>
                          <h3 className="lead-profile-subhead"><MapPinIcon weight="duotone" size={15} aria-hidden="true"/> Trip profile</h3>
                          <dl className="lead-profile-facts">
                              <div><dt>Destination</dt><dd>{lead.tripDetails.destination || '—'}</dd></div>
                              <div><dt>Start date</dt><dd>{lead.tripDetails.startDate ? formatDate(lead.tripDetails.startDate) : '—'}</dd></div>
                              <div><dt>Nights</dt><dd>{lead.tripDetails.nights || '—'}</dd></div>
                              <div><dt>Budget</dt><dd>{lead.tripDetails.budget > 0 ? formatCurrency(lead.tripDetails.budget) : '—'}</dd></div>
                              <div className="lead-profile-wide"><dt>Travellers</dt><dd>{lead.tripDetails.paxConfig.adults} adults{lead.tripDetails.paxConfig.children > 0 && ` · ${lead.tripDetails.paxConfig.children} kids${lead.tripDetails.paxConfig.childAges?.length ? ` (ages ${lead.tripDetails.paxConfig.childAges.join(', ')})` : ''}`}</dd></div>
                              {!!lead.interestedServices?.length && <div className="lead-profile-wide"><dt>Services</dt><dd>{lead.interestedServices.join(', ')}</dd></div>}
                          </dl>
                          {Object.values(lead.preferences || {}).some(Boolean) && <div className="lead-profile-preferences"><TravelPreferences value={lead.preferences} onChange={() => {}} readOnly/></div>}
                      </div>
                  </div>
              </Card>}
              <SaveChangesBar dirty={isEditing && JSON.stringify(formData) !== JSON.stringify(lead)} saving={profileSaving} error={profileError} onSave={handleSaveProfile} onDiscard={discardProfile}/>
      {!!(enquiryFacts.length || enquiryMessages.length) && (
        <Card className="lead-website-enquiry">
          <h4 className="lead-profile-subhead">Website enquiry details</h4>
          {!!enquiryFacts.length && <dl className="lead-website-facts lead-profile-facts">
            {enquiryFacts.map(([label, value]) => (
              <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
            ))}
          </dl>}
          {enquiryMessages.map(([label, value]) => (
            <details key={lead.id + ':' + label} className="lead-website-message">
              <summary>
                <ChatCircleDotsIcon size={17} weight="duotone" aria-hidden="true"/>
                <span className="lead-website-message-show">Show {label.toLowerCase()}</span>
                <span className="lead-website-message-hide">Hide {label.toLowerCase()}</span>
                <ChevronDown size={16} aria-hidden="true"/>
              </summary>
              <p>{value}</p>
            </details>
          ))}
        </Card>
      )}
    </fieldset>
  );

  return (
    <div className="lead-record">


      {/* --- Gatekeeper Modal --- */}
      <VendorManagementModal
          isOpen={isVendorModalOpen}
          onClose={() => setIsVendorModalOpen(false)}
          leadId={lead.id}
          onSave={handleVendorSave}
      />

      <header id={sectionId('overview')} className="travel-lead-header lead-identity-card atlas-heading">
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
            <h1 tabIndex={-1}>{lead.name}</h1>
            <div className="lead-identity-meta">
              <LeadCodeChip code={lead.leadCode}/>
              <span className="lead-identity-stage" data-stage={lead.status}>{lead.status}</span>
              {lead.assignedTo && <span title="Lead owner">{lead.assignedTo}</span>}
            </div>
          </div>
        </div>
        <div className="lead-fact-strip">
          {lead.tripDetails.destination && <span><MapPinIcon weight="duotone" size={14} aria-hidden="true"/>{lead.tripDetails.destination}</span>}
          {lead.tripDetails.startDate && <span><Calendar size={14} aria-hidden="true"/>{formatDate(lead.tripDetails.startDate)}</span>}
          <span><Users size={14} aria-hidden="true"/>{lead.tripDetails.paxConfig.adults} adults{lead.tripDetails.paxConfig.children ? ` · ${lead.tripDetails.paxConfig.children} kids` : ''}</span>
          {lead.tripDetails.budget > 0 && <span className="lead-budget" title="Budget">{formatCurrency(lead.tripDetails.budget)}</span>}
        </div>
        <div className="lead-quick-actions">
          {lead.contact?.phone && /[0-9]/.test(lead.contact.phone) && <>
            <a className="lead-call" href={`tel:${lead.contact.phone}`}><Phone size={16} aria-hidden="true"/>Call</a>
            <a className="lead-message" href={`https://wa.me/${lead.contact.phone.replace(/\D/g, '')}`} target="_blank" rel="noreferrer"><WhatsappLogoIcon size={18} weight="fill" aria-hidden="true"/>WhatsApp</a>
          </>}
          <button type="button" onClick={openFollowUp}><ClockIcon size={17} weight="duotone" aria-hidden="true"/>Follow-up</button>
          <button type="button" disabled={profileSaving} aria-label={isEditing ? 'Cancel Edit' : 'Edit Lead'}
            onClick={isEditing ? discardProfile : editProfile}>
            {isEditing ? <X size={16} aria-hidden="true"/> : <Pencil size={16} aria-hidden="true"/>}
            {isEditing ? 'Cancel' : 'Edit'}
          </button>
          <details className="lead-quick-more">
            <summary aria-label="More actions" title="More actions"><Ellipsis size={19} aria-hidden="true"/><span>More</span></summary>
            <div className="lead-menu-actions">
              <Button variant="secondary" onClick={handleCopyBrief}><ClipboardTextIcon size={17} weight="duotone" aria-hidden="true"/>Copy brief</Button>
              {lead.contact.email && <a href={`mailto:${lead.contact.email}`}><Mail size={16} aria-hidden="true"/>Email</a>}
              {lead.status === 'Lost' ? <Button variant="secondary" onClick={() => handleStepClick('New', 'Reactivate', false)}><RefreshCw size={16}/>Reactivate</Button>
                : <Button variant="secondary" onClick={() => handleStepClick('Lost', 'Lost', false)}><XCircle size={16}/>Mark as lost</Button>}
              <Button aria-label="Delete lead" variant="danger" onClick={handleDeleteLead}><Trash2 size={16}/>Delete lead</Button>
            </div>
          </details>
        </div>
      </header>

      <nav className="lead-section-nav" aria-label="Lead sections">
        {LEAD_SECTIONS.map(({key, label, icon: Icon}) => (
          <button type="button" key={key} aria-controls={sectionId(key)} onClick={() => jumpToSection(key)}>
            <Icon size={16} weight="duotone" aria-hidden="true"/>{label}
          </button>
        ))}
      </nav>

      <section className="lead-overview-progress" aria-label="Pipeline">
        <WorkflowStepper currentStatus={lead.status} onStepClick={handleStepClick}/>
      </section>
      <div className="lead-record-columns">
        <LeadRecordSection id={sectionId('trip')} title="Trip details" icon={MapPinIcon}
          action={!isEditing && <Button variant="secondary" size="sm" className="lead-section-action" onClick={editProfile}><Pencil size={14} aria-hidden="true"/>Edit trip details</Button>}>
          {profileContent}
        </LeadRecordSection>
        <aside className="lead-record-sidebar" aria-label="Lead actions">
          <section className="lead-follow-up" aria-labelledby={recordId + '-follow-up'}>
            <span className="lead-record-icon"><ClockIcon size={19} weight="duotone" aria-hidden="true"/></span>
            <div className="lead-follow-up-body">
              <h2 id={recordId + '-follow-up'}>Next follow-up</h2>
              {nextFollowUp ? <>
                <strong className="lead-next-task">{nextFollowUp.task}</strong>
                <div className="lead-overview-meta">
                  {new Date(nextFollowUp.dueDate) < new Date() && <span className="crm-tint-danger">Overdue</span>}
                  <time dateTime={nextFollowUp.dueDate}>{new Date(nextFollowUp.dueDate).toLocaleString('en-IN', { day:'numeric', month:'short', hour:'numeric', minute:'2-digit', timeZone:'Asia/Kolkata' })}</time>
                </div>
              </> : <p>No follow-up scheduled.</p>}
            </div>
            {upcoming.length > 1 && <details className="lead-remaining-tasks"><summary>{upcoming.length - 1} more follow-ups</summary>
              <ul>{upcoming.slice(1).map(reminder => <li key={reminder.id}>{reminder.task} · {formatDate(reminder.dueDate)}</li>)}</ul>
            </details>}
          </section>
          <LeadRecordSection id={sectionId('activity')} title="Activity & chat" icon={ChatCircleDotsIcon}>
            <div className="lead-activity-launchers">
              <WhatsAppChatWidget key={lead.id} lead={lead}/>
              <button type="button" className="lead-activity-launcher" aria-haspopup="dialog" onClick={event => {
                event.currentTarget.focus({preventScroll: true});
                setNotesOpen(true);
              }}>
                <span className="lead-record-icon"><ClipboardTextIcon size={19} weight="duotone" aria-hidden="true"/></span>
                <span><strong>Notes & activity</strong><small>{interactionText.trim() ? 'Draft note' : activity.length === 1 ? '1 recorded entry' : activity.length ? `${activity.length} recorded entries` : 'Log a note or call'}</small></span>
                <ChevronRight size={16} aria-hidden="true"/>
              </button>
            </div>
          </LeadRecordSection>
          <LeadRecordSection id={sectionId('payments')} title="Payments" icon={CreditCardIcon} defer>
            <PaymentLinkWidget key={lead.id} lead={lead}/>
          </LeadRecordSection>
          <LeadRecordSection id={sectionId('documents')} title="Documents" icon={FolderOpenIcon} defer>
            <DocumentsPanel key={lead.id} leadId={lead.id} uploadedBy={user?.name || 'Unknown'}/>
          </LeadRecordSection>
        </aside>
        <div className="lead-record-continuation">
          <LeadRecordSection id={sectionId('quotes')} title="Quotations" icon={CalculatorIcon}>
            <CommercialsView key={lead.id} lead={lead}
              commercials={formData.commercials || { sellingPrice: 0, netCost: 0, vendorId: '' }}
              onEdit={() => setIsVendorModalOpen(true)} onSaveVendor={handleSaveGeneratedVendor} onLogNote={handleLogQuoteNote}/>
          </LeadRecordSection>
        </div>
      </div>

      <Modal isOpen={notesOpen} onClose={() => setNotesOpen(false)} title="Notes & activity" size="wide">
        <div className="lead-notes-content">
          <Card noPadding className="p-3">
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
                            "absolute right-0 top-1/2 -translate-y-1/2 p-1.5 rounded-full disabled:opacity-30 disabled:hover:bg-transparent transition-colors active:scale-90",
                            theme === 'light' ? 'text-slate-900 hover:bg-slate-100' : 'text-white hover:bg-white/10'
                        )}
                    >
                        <Send size={14} strokeWidth={2.5} />
                    </button>
                </div>
                {interactionText.trim() && (
                    <div className="lead-activity-sentiment flex flex-wrap items-center gap-1.5 mt-2 pt-2 border-t border-[var(--crm-border)]">
                        <span className={cn("text-[10px] font-semibold opacity-40 mr-0.5", getTextColor())}>Sentiment:</span>
                        {(['Positive', 'Neutral', 'Negative'] as Sentiment[]).map(s => (
                            <button
                                key={s}
                                type="button"
                                aria-pressed={interactionSentiment === s}
                                onClick={() => setInteractionSentiment(s)}
                                className={cn(
                                    "text-[10px] font-bold px-2 py-0.5 rounded-full border transition-colors inline-flex items-center gap-1 active:scale-95",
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
          </Card>
          <Card><ActivityTimeline events={activity.map(interaction => ({
            ...interaction,
            type: interaction.sentiment && interaction.sentiment !== 'Neutral' ? `${interaction.type} · ${interaction.sentiment}` : interaction.type,
          }))}/></Card>
        </div>
      </Modal>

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
