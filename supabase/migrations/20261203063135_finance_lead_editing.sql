-- Dhruv may edit operational details of existing leads across the team.
alter policy crm_finance_cannot_edit_leads on public.leads
  using ((select exists (
    select 1 from public.users as employee
    where employee.id = (select auth.jwt()->>'app_user_id')
      and employee.session_version::text = (select auth.jwt()->>'session_version')
      and (employee.role in ('admin', 'agent')
        or (employee.role = 'finance' and employee.id = 'fim6wqplz'))
  )))
  with check ((select exists (
    select 1 from public.users as employee
    where employee.id = (select auth.jwt()->>'app_user_id')
      and employee.session_version::text = (select auth.jwt()->>'session_version')
      and (employee.role in ('admin', 'agent')
        or (employee.role = 'finance' and employee.id = 'fim6wqplz'))
  )));

create function public.crm_guard_dhruv_lead_update()
returns trigger language plpgsql security invoker set search_path = ''
as $$
declare
  editable constant text[] := array[
    'name','contact','phone','email','trip_details','destination','pax','travel_date','budget',
    'preferences','vendors','commercials','status','last_status_update','won_at',
    'temperature','notes','tags','interested_services','reference_name','updated_at'
  ];
  old_payments jsonb;
  new_payments jsonb;
begin
  if current_user <> 'authenticated' or (auth.jwt()->>'app_user_id') is distinct from 'fim6wqplz' then
    return new;
  end if;

  if (to_jsonb(old) - editable) is distinct from (to_jsonb(new) - editable) then
    raise insufficient_privilege using message = 'This lead field requires administrator access.';
  end if;

  -- Costing edits preserve posted payments. The payment RPC handles changes to their records.
  if old.vendors is distinct from new.vendors then
    select coalesce(jsonb_agg(jsonb_build_array(v->>'id', v->'payments') order by v->>'id'), '[]'::jsonb)
      into old_payments
      from jsonb_array_elements(old.vendors) as v
      where jsonb_typeof(v->'payments') = 'array' and v->'payments' <> '[]'::jsonb;
    select coalesce(jsonb_agg(jsonb_build_array(v->>'id', v->'payments') order by v->>'id'), '[]'::jsonb)
      into new_payments
      from jsonb_array_elements(new.vendors) as v
      where jsonb_typeof(v->'payments') = 'array' and v->'payments' <> '[]'::jsonb;
    if old_payments is distinct from new_payments then
      raise insufficient_privilege using message = 'Use Record Payment to edit posted vendor payments.';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.crm_guard_dhruv_lead_update() from public, anon, authenticated;
create trigger crm_dhruv_lead_update_guard
before update on public.leads
for each row execute function public.crm_guard_dhruv_lead_update();
