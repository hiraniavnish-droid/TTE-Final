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

// A payout changes cash collected. Only an explicit cancellation settlement changes price.
export function refundPreview(price: number | null, net: number | null, amount: number, finalCharge: string | null) {
  const cents = (v: number) => Math.round(v * 100);
  const charge = finalCharge === null ? price : Number(finalCharge);
  if (finalCharge !== null && (price === null || !/^\d+(\.\d{1,2})?$/.test(finalCharge) ||
    charge === null || charge < 0 || charge > price || price - charge > 100000000)) return null;
  if (!Number.isFinite(amount) || amount <= 0 || amount > 100000000 ||
      (net !== null && cents(amount) > cents(net))) return null;
  const left = net === null ? null : cents(net) - cents(amount);
  const diff = charge === null || left === null ? null : cents(charge) - left;
  return {
    change: price === null || charge === null ? 0 : (cents(charge) - cents(price)) / 100,
    net: left === null ? null : left / 100,
    due: diff === null ? null : Math.max(0, diff) / 100,
    pending: diff === null ? null : Math.max(0, -diff) / 100,
  };
}
