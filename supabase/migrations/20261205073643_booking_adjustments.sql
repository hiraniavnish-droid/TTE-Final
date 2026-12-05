create table public.booking_adjustments (
  id uuid primary key default gen_random_uuid(),
  -- Retain the original lead ID when a lead is deleted, as with customer payments.
  lead_id uuid not null,
  category text not null check (category in ('cancellation', 'modification', 'other')),
  kind text not null check (kind in ('customer_price', 'vendor_cost', 'customer_refund', 'vendor_refund')),
  amount numeric not null check (
    abs(amount) between 0.01 and 100000000 and amount = round(amount, 2)
    and (kind in ('customer_price', 'vendor_cost') or amount > 0)
  ),
  effective_date date not null,
  reason text not null check (length(btrim(reason)) between 1 and 500),
  method text,
  transaction_reference text,
  recorded_by text not null default (auth.jwt()->>'app_user_id'),
  recorded_at timestamptz not null default now(),
  check (
    (kind in ('customer_price', 'vendor_cost') and method is null and transaction_reference is null)
    or (kind in ('customer_refund', 'vendor_refund')
      and method is not null and method in ('Cash', 'Cheque', 'Bank Transfer', 'UPI', 'Other')
      and transaction_reference is not null and length(btrim(transaction_reference)) between 1 and 120)
  )
);

create index booking_adjustments_lead_history on public.booking_adjustments (lead_id, recorded_at desc, id);
create unique index booking_adjustments_refund_reference on public.booking_adjustments
  (lead_id, kind, lower(btrim(transaction_reference))) where transaction_reference is not null;

alter table public.booking_adjustments enable row level security;
revoke all on public.booking_adjustments from public, anon, authenticated;
grant select on public.booking_adjustments to authenticated;
grant insert (id, lead_id, category, kind, amount, effective_date, reason, method, transaction_reference)
  on public.booking_adjustments to authenticated;

create policy booking_adjustments_staff on public.booking_adjustments
  for all to authenticated
  using (exists (
    select 1 from public.users employee
    left join public.leads lead on lead.id = booking_adjustments.lead_id
    where employee.id = (select auth.jwt()->>'app_user_id')
      and employee.session_version::text = (select auth.jwt()->>'session_version')
      and employee.role = (select auth.jwt()->>'app_role')
      and (employee.role in ('admin', 'finance')
        or (employee.role = 'agent' and lead.assigned_to = employee.name))
  ))
  with check (exists (
    select 1 from public.users employee join public.leads lead on lead.id = booking_adjustments.lead_id
    where employee.id = (select auth.jwt()->>'app_user_id')
      and employee.session_version::text = (select auth.jwt()->>'session_version')
      and employee.role = (select auth.jwt()->>'app_role')
      and (employee.role in ('admin', 'finance')
        or (employee.role = 'agent' and lead.assigned_to = employee.name))
  ));
