import type { User } from '../types';
import { staffAuthorization } from './supabase';

export interface PaymentSnapshot {
  paymentId: string;
  leadId: string;
  tteId: string;
  customer: string;
  amount: number;
  paidAt: string;
  method: string;
  reference: string;
  destination: string;
}

export interface ReceiptRecord {
  id: string;
  payment_id: string;
  lead_id: string;
  number: string | null;
  status: 'pending' | 'issued' | 'rejected' | 'cancelled';
  requested_by: string;
  requested_at: string;
  approved_by: string | null;
  approved_at: string | null;
  rejected_by: string | null;
  rejection_reason: string | null;
  cancelled_by: string | null;
  cancellation_reason: string | null;
  receipt_snapshot: PaymentSnapshot;
}

export function canIssue(user?: User | null) {
  return user?.role === 'admin' || (user?.role === 'finance' && user.id === 'fim6wqplz');
}

export const money = (amount: number) => amount.toLocaleString('en-IN', {
  style: 'currency', currency: 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2,
});
export const receiptDate = (date: string) => new Date(date).toLocaleDateString('en-IN', {
  day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata',
});

export type ReceiptAction = 'issue' | 'request' | 'approve' | 'reject' | 'cancel';

async function call<T>(path: string, body?: object): Promise<T> {
  const response = await fetch('/api/documents' + path, {
    method: body ? 'POST' : 'GET', cache: 'no-store',
    headers: { ...staffAuthorization(), 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error || 'Could not load receipts. Please refresh.');
  return data;
}

export const listReceipts = (leadId?: string) =>
  call<{documents: ReceiptRecord[]}>(leadId ? '?leadId=' + encodeURIComponent(leadId) : '');
export const previewReceipt = (paymentId: string) =>
  call<{snapshot: PaymentSnapshot}>('', { action: 'preview', paymentId });
export const saveReceipt = (action: ReceiptAction, snapshot: PaymentSnapshot, id?: string, reason?: string) =>
  call<{document: ReceiptRecord}>('', { action, paymentId: snapshot.paymentId, snapshot, id, reason });
