-- Vendor payment edits must never grant Finance access to general lead updates.
create or replace function public.crm_save_vendor_payment(
  p_lead_id uuid, p_vendor_id text, p_expected jsonb,
  p_payment_id text, p_action text, p_details jsonb
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  employee public.users%rowtype;
  vendor_rows jsonb;
  vendor_index integer;
  payments jsonb;
  payment_index integer;
  payment jsonb;
  payment_date date;
begin
  select u.* into employee from public.users u
  where u.id = (auth.jwt()->>'app_user_id')
    and u.session_version::text = (auth.jwt()->>'session_version')
    and u.role = (auth.jwt()->>'app_role')
    and u.role in ('admin', 'agent', 'finance');

  if not found or (employee.role = 'finance' and p_action = 'delete') then
    raise insufficient_privilege using message = 'You do not have permission for this vendor payment action.';
  end if;

  if p_action is null or p_action not in ('add', 'edit', 'delete')
    or p_payment_id is null or length(p_payment_id) not between 1 and 100 then
    raise invalid_parameter_value using message = 'Invalid vendor payment action.';
  end if;

  select l.vendors into vendor_rows from public.leads l where l.id = p_lead_id for update;
  select (v.ordinality - 1)::integer into vendor_index
  from jsonb_array_elements(vendor_rows) with ordinality as v(value, ordinality)
  where v.value->>'id' = p_vendor_id;

  if vendor_index is null then
    raise no_data_found using message = 'The vendor is no longer on this lead.';
  end if;

  payments := coalesce(nullif(vendor_rows->vendor_index->'payments', 'null'::jsonb), '[]'::jsonb);
  if payments is distinct from p_expected then
    raise serialization_failure using message = 'Vendor payments changed. Refresh the lead and try again.';
  end if;

  select (p.ordinality - 1)::integer into payment_index
  from jsonb_array_elements(payments) with ordinality as p(value, ordinality)
  where p.value->>'id' = p_payment_id;

  if (p_action = 'add') <> (payment_index is null) then
    raise invalid_parameter_value using message = 'The payment no longer matches this action.';
  end if;

  if p_action = 'delete' then
    payments := payments - payment_index;
  else
    if jsonb_typeof(p_details->'amount') is distinct from 'number'
      or (p_details->>'amount')::numeric <= 0
      or coalesce(p_details->>'method', '') not in ('Cash', 'Cheque', 'Bank Transfer', 'UPI', 'Other')
      or coalesce(p_details->>'date', '') !~ '^\d{4}-\d{2}-\d{2}$'
      or coalesce(length(p_details->>'reference'), 0) > 500
      or coalesce(length(p_details->>'notes'), 0) > 5000 then
      raise invalid_parameter_value using message = 'Enter a valid amount, payment method, and date.';
    end if;
    payment_date := (p_details->>'date')::date;
    payment := jsonb_strip_nulls(jsonb_build_object(
      'id', p_payment_id, 'amount', p_details->'amount',
      'method', p_details->>'method', 'date', payment_date,
      'reference', nullif(btrim(p_details->>'reference'), ''),
      'notes', nullif(btrim(p_details->>'notes'), '')
    ));
    if p_action = 'add' then
      payment := payment || jsonb_build_object('recordedBy', employee.name, 'recordedAt', now());
      payments := payments || jsonb_build_array(payment);
    else
      payment := ((payments->payment_index) - array['reference', 'notes']) || payment;
      payments := jsonb_set(payments, array[payment_index::text], payment);
    end if;
  end if;

  vendor_rows := jsonb_set(vendor_rows, array[vendor_index::text, 'payments'], payments);
  update public.leads set vendors = vendor_rows where id = p_lead_id;
  return vendor_rows;
end;
$$;

revoke all on function public.crm_save_vendor_payment(uuid,text,jsonb,text,text,jsonb) from public, anon;
grant execute on function public.crm_save_vendor_payment(uuid,text,jsonb,text,text,jsonb) to authenticated;
