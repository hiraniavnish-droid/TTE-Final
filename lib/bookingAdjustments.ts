export type AdjustmentCategory = 'cancellation' | 'modification' | 'other';
export type AdjustmentKind = 'customer_price' | 'vendor_cost' | 'customer_refund' | 'vendor_refund';

export interface BookingAdjustment {
  id: string;
  category: AdjustmentCategory;
  kind: AdjustmentKind;
  amount: number;
  effective_date: string;
  reason: string;
  method: string | null;
  transaction_reference: string | null;
  recorded_by: string;
}

export function bookingTotals(
  originalPrice: number | null, originalCost: number | null,
  collected: number | null, vendorPaid: number, entries: readonly BookingAdjustment[],
) {
  const paise = (amount: number) => Math.round(amount * 100);
  const sum = (kind: AdjustmentKind) => entries.reduce((n, e) => n + (e.kind === kind ? paise(e.amount) : 0), 0);
  const price = originalPrice === null ? null : paise(originalPrice) + sum('customer_price');
  const cost = originalCost === null ? null : paise(originalCost) + sum('vendor_cost');
  const netCollected = collected === null ? null : paise(collected) - sum('customer_refund');
  return {
    price: price === null ? null : price / 100,
    cost: cost === null ? null : cost / 100,
    netCollected: netCollected === null ? null : netCollected / 100,
    netVendorPaid: (paise(vendorPaid) - sum('vendor_refund')) / 100,
    refundPending: price === null || netCollected === null ? null : Math.max(netCollected - price, 0) / 100,
    balanceDue: price === null || netCollected === null ? null : Math.max(price - netCollected, 0) / 100,
    margin: price === null || cost === null ? null : (price - cost) / 100,
  };
}
