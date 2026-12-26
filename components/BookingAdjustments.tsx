import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Plus, Receipt, Undo2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { supabase } from '../lib/supabase';
import { bookingTotals, refundPreview } from '../lib/bookingAdjustments';
import type { AdjustmentCategory, AdjustmentKind, BookingAdjustment } from '../lib/bookingAdjustments';
import type { Lead } from '../types';
import { cn } from '../utils/helpers';
import { Button } from './ui/Button';
import { Card } from './ui/Card';
import { Modal } from './ui/Modal';

const categories = { cancellation: 'Cancellation', modification: 'Modification', other: 'Other' };
const kinds = {
  customer_price: 'Customer price adjustment',
  vendor_cost: 'Vendor cost adjustment',
  customer_refund: 'Refund sent to customer',
  vendor_refund: 'Refund received from vendor',
};
const methods = ['Bank Transfer', 'UPI', 'Cash', 'Cheque', 'Other'];
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0, maximumFractionDigits: 2 });
const showMoney = (value: number | null) => value === null ? '—' : money.format(value);
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const initialForm = () => ({
  id: crypto.randomUUID(), category: 'cancellation' as AdjustmentCategory, kind: 'customer_price' as AdjustmentKind,
  settle: false, charge: '', direction: 'decrease', amount: '', date: today(), method: methods[0], reference: '', reason: '',
});

export function BookingAdjustments({ lead, collected }: { lead: Lead; collected: number | null }) {
  const { user, users } = useAuth();
  const { getInputClass, getSecondaryTextColor } = useTheme();
  const [entries, setEntries] = useState<BookingAdjustment[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState(initialForm);
  const access = !!user && (user.role === 'admin' || user.role === 'finance' || lead.assignedTo === user.name);

  useEffect(() => {
    if (!access) return;
    const controller = new AbortController();
    setLoadError(false);
    void supabase.from('booking_adjustments')
      .select('*').eq('lead_id', lead.id)
      .order('recorded_at', { ascending: false }).order('id', { ascending: false })
      .abortSignal(controller.signal).then(({ data, error: failure }) => {
        if (controller.signal.aborted) return;
        if (failure) setLoadError(true);
        else setEntries(data as BookingAdjustment[]);
      });
    return () => controller.abort();
  }, [access, lead.id, refresh]);

  if (!access) return null;
  const refund = form.kind === 'customer_refund' || form.kind === 'vendor_refund';
  const vendorPaid = (lead.vendors ?? []).reduce((sum, vendor) =>
    sum + (vendor.payments ?? []).reduce((subtotal, payment) => subtotal + payment.amount, 0), 0);
  const totals = entries && bookingTotals(
    lead.commercials?.sellingPrice ?? null, lead.commercials?.netCost ?? null, collected, vendorPaid, entries,
  );
  const input = cn('mt-1 w-full min-w-0 rounded-lg border px-3 py-2 text-sm', getInputClass());

  const customer = form.kind === 'customer_refund';
  const cancellation = customer && form.category === 'cancellation';
  const settle = cancellation && form.settle;
  const preview = customer && totals ? refundPreview(totals.price, totals.netCollected, Number(form.amount), settle ? form.charge : null) : null;
  function startRefund() {
    setForm({ ...initialForm(), kind: 'customer_refund', amount: totals?.refundPending ? String(totals.refundPending) : '' });
    setError(''); setOpen(true);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    const amount = Number(form.amount);
    if (!/^\d+(\.\d{1,2})?$/.test(form.amount) || amount <= 0 || amount > 100000000 ||
      !form.reason.trim() || (refund && !form.reference.trim())) {
      setError('Enter a positive amount with up to two decimals, a reason, and a transaction ID for refunds.');
      return;
    }
    if (customer && (!preview || form.date > today())) {
      setError('Check the refund date, available collection and final charge. Refunds cannot exceed the net collected amount.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const entry = {
        id: form.id, lead_id: lead.id, category: form.category, kind: form.kind,
        amount: !refund && form.direction === 'decrease' ? -amount : amount,
        effective_date: form.date, reason: form.reason.trim(),
        method: refund ? form.method : null, transaction_reference: refund ? form.reference.trim() : null,
      };
      // One database statement so a duplicate refund also rolls back the price change.
      const batch = [entry];
      if (preview?.change) batch.push({
        ...entry, id: crypto.randomUUID(), kind: 'customer_price', amount: preview.change,
        method: null, transaction_reference: null,
      });
      const { data, error: failure } = await supabase.from('booking_adjustments').insert(batch).select();
      if (failure) {
        if (failure.code === '23505') {
          const { data: saved } = await supabase.from('booking_adjustments').select('*').eq('id', form.id).maybeSingle();
          if (saved) {
            setEntries(null); setRefresh(v => v + 1);
            setOpen(false);
          } else {
            setError('This refund transaction ID is already recorded on the lead.');
          }
          return;
        }
        setError('Could not save this entry. Check the history before retrying.');
        return;
      }
      setEntries(previous => [...(data as BookingAdjustment[]), ...(previous ?? [])]);
      setOpen(false);
    } catch {
      setError('Could not confirm the save. Refresh the lead and check the history before retrying.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="mt-3 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-bold"><Receipt size={16} aria-hidden /> Booking Adjustments</h3>
        <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" disabled={!entries || loadError} onClick={startRefund}><Undo2 size={14} aria-hidden /> Record customer refund</Button>
        <Button type="button" size="sm" variant="secondary" disabled={entries === null || loadError} onClick={() => {
          setForm(initialForm()); setError(''); setOpen(true);
        }}><Plus size={14} aria-hidden /> Add entry</Button></div>
      </div>
      {loadError ? <p role="alert" className="text-sm">Could not load adjustments. <button className="underline" onClick={() => setRefresh(v => v + 1)}>Retry</button></p>
        : entries === null ? <p className="text-sm" role="status">Loading adjustments…</p>
        : entries.length === 0 ? <p className={cn('text-sm', getSecondaryTextColor())}>Record cancellation fees, booking changes, other charges or refunds.</p> : (
        <>
          <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
            {Object.entries({
              'Adjusted booking price': totals?.price, 'Net collected': totals?.netCollected,
              'Refunded to customer': entries.reduce((sum, e) => sum + (e.kind === 'customer_refund' ? Math.round(e.amount * 100) : 0), 0) / 100,
              'Refund pending': totals?.refundPending, 'Balance due': totals?.balanceDue,
              'Net vendor cost': totals?.cost, 'Net paid to vendors': totals?.netVendorPaid,
              'Adjusted margin': totals?.margin,
            }).map(([label, value]) => <div key={label} className="rounded-lg border border-current/15 p-2">
              <dt className={cn('text-xs', getSecondaryTextColor())}>{label}</dt>
              <dd className="break-words font-semibold tabular-nums">{showMoney(value ?? null)}</dd>
            </div>)}
          </dl>
          {collected === null && <p className={cn('text-xs', getSecondaryTextColor())}>
            A confirmed collection total is required to show the balance or refund pending.
          </p>}
          <ul className="divide-y divide-current/15">
            {entries.map(entry => <li key={entry.id} className="flex justify-between gap-2 py-2 text-sm">
              <div className="min-w-0">
                <p className="font-semibold">{categories[entry.category]} · {kinds[entry.kind]}</p>
                <p className={cn('break-words text-xs', getSecondaryTextColor())}>{entry.effective_date} · {entry.reason}</p>
                {entry.transaction_reference && <p className="break-all text-xs">{entry.method} · {entry.transaction_reference}</p>}
                <p className={cn('text-xs', getSecondaryTextColor())}>{users.find(u => u.id === entry.recorded_by)?.name || 'Staff'}</p>
              </div>
              <strong className="shrink-0 tabular-nums">{showMoney(entry.kind === 'customer_refund' ? -entry.amount : entry.amount)}</strong>
            </li>)}
          </ul>
        </>
      )}
      <Modal isOpen={open} onClose={() => !saving && setOpen(false)} title={customer ? 'Record customer refund' : 'Record booking adjustment'}>
        <form onSubmit={save} className="space-y-3 text-sm">
          <div className="grid gap-3 sm:grid-cols-2">
            <label>Category<select className={input} value={form.category} onChange={e => setForm({ ...form, settle: false, charge: '', category: e.target.value as AdjustmentCategory })}>
              {Object.entries(categories).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select></label>
            <label>Entry type<select className={input} value={form.kind} onChange={e => setForm({ ...form, settle: false, charge: '', kind: e.target.value as AdjustmentKind })}>
              {Object.entries(kinds).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select></label>
          </div>
          <p className={getSecondaryTextColor()}>{refund ? 'Record a refund that has already moved. This entry will not send money.'
            : form.kind === 'customer_price' ? 'Enter the change to the booking price. For a full cancellation, decrease it by the original price minus the fee you keep.'
            : 'Enter the change in what you owe the vendor. Record any money returned by the vendor as a separate refund.'}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <label>Amount (₹)<input required type="number" min=".01" max="100000000" step=".01" className={input} value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })}/></label>
            <label>Date<input required type="date" className={input} value={form.date} onChange={e => setForm({ ...form, date: e.target.value })}/></label>
            {refund ? <>
              <label>Method<select className={input} value={form.method} onChange={e => setForm({ ...form, method: e.target.value })}>
                {methods.map(method => <option key={method}>{method}</option>)}
              </select></label>
              <label>Transaction ID, UTR or cash voucher no.<input required maxLength={120} className={input} value={form.reference} onChange={e => setForm({ ...form, reference: e.target.value })}/></label>
            </> : <label>Direction<select className={input} value={form.direction} onChange={e => setForm({ ...form, direction: e.target.value })}>
              <option value="decrease">Decrease</option><option value="increase">Increase</option>
            </select></label>}
          </div>
          {customer && totals && <section className="rounded-xl border border-current/15 p-3 space-y-2">
            <p>Net collected <b>{showMoney(totals.netCollected)}</b> · Current price <b>{showMoney(totals.price)}</b></p>
            {totals.netCollected === null && <p role="status">Collection total unavailable. Verify the payment history manually before recording this refund.</p>}
            {cancellation && totals.price !== null && totals.price > 0 &&
              <label className="flex items-center gap-2"><input type="checkbox" checked={form.settle}
                onChange={e => setForm({ ...form, settle: e.target.checked, charge: '' })}/> Also adjust the cancelled booking price</label>}
            {settle ? <label className="block">Final charge to customer (₹)
              <input className={input} type="number" min="0" max={totals.price ?? undefined} step="0.01" required
                placeholder="0 for a full waiver, or enter the fee you keep" value={form.charge}
                onChange={e => setForm({ ...form, charge: e.target.value })}/>
              <span className="text-xs">Enter 0 for no fee. Vendor costs remain separate.</span>
            </label> : <p className="text-xs">Refund only. The booking price stays unchanged. Use this if the price was already adjusted.</p>}
            {preview && <div aria-live="polite" className="text-xs tabular-nums">
              <b>After refund</b> · Net {showMoney(preview.net)} · Balance due {showMoney(preview.due)} · Refund pending {showMoney(preview.pending)}
              {preview.change !== 0 && <p>Booking price change {showMoney(preview.change)}</p>}
            </div>}
          </section>}
          <label className="block">Reason<textarea required maxLength={500} rows={2} className={input} value={form.reason} onChange={e => setForm({ ...form, reason: e.target.value })}/></label>
          {error && <p role="alert" className="crm-text-danger">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" disabled={saving} onClick={() => setOpen(false)}>Close</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Saving…' : customer ? preview?.change ? 'Save refund and price change' : 'Save refund' : 'Save entry'}</Button>
          </div>
        </form>
      </Modal>
    </Card>
  );
}
