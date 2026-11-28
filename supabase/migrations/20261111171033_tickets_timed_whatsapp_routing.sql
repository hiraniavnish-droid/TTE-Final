alter table public.app_settings
  add column tickets_timed_enabled boolean not null default false,
  add column tickets_timed_minutes integer not null default 30 check (tickets_timed_minutes in (30,60)),
  add column tickets_timed_employee_ids text[] not null default '{}';

create table public.crm_tickets_routing_requests (
  request_id text primary key,
  phone text not null,
  name text not null,
  result jsonb not null
);
alter table public.crm_tickets_routing_requests enable row level security;
revoke all on public.crm_tickets_routing_requests from public, anon, authenticated;
grant select, insert on public.crm_tickets_routing_requests to service_role;

create function public.crm_route_tickets_whatsapp(
  p_request_id text, p_phone text, p_lead jsonb, p_destinations jsonb
) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  settings public.app_settings%rowtype;
  previous public.crm_tickets_routing_requests%rowtype;
  lead public.leads%rowtype;
  roster text[];
  owner_id text;
  owner_name text;
  destination text;
  response jsonb;
  reused boolean;
begin
  if p_request_id !~ '^[A-Za-z0-9._:-]{1,128}$' or p_phone !~ '^[6-9][0-9]{9}$'
     or nullif(trim(p_lead->>'name'), '') is null then
    return jsonb_build_object('error','invalid_request');
  end if;

  -- The lock covers ownership lookup, insert, and the idempotency record.
  select * into settings from public.app_settings where id = true for update;
  if not found then return jsonb_build_object('error','routing_disabled'); end if;
  select * into previous from public.crm_tickets_routing_requests where request_id = p_request_id;
  if found then
    if previous.phone <> p_phone or previous.name <> p_lead->>'name' then
      return jsonb_build_object('error','request_conflict');
    end if;
    return previous.result;
  end if;
  if not settings.tickets_timed_enabled then
    return jsonb_build_object('error','routing_disabled');
  end if;

  select * into lead from public.leads
  where tags @> array['rannutsavtickets.in']::text[]
    and regexp_replace(phone,'[^0-9]','','g') in (p_phone,'91'||p_phone)
  order by created_at desc, id desc limit 1 for update;
  reused := found;
  if reused then
    owner_name := nullif(trim(lead.assigned_to),'');
    if lower(owner_name) = 'unassigned' then owner_name := null; end if;
    if owner_name is not null then
      select min(id) into owner_id from public.users
      where role = 'agent' and lower(trim(name)) = lower(owner_name)
      having count(*) = 1;
      if owner_id is null then return jsonb_build_object('error','owner_unavailable'); end if;
    end if;
  else
    select array_agg(id order by first_position) into roster from (
      select selected.id, min(selected.position) as first_position
      from unnest(settings.tickets_timed_employee_ids) with ordinality as selected(id, position)
      group by selected.id
    ) as unique_roster;
    if cardinality(roster) > 0 then
      owner_id := roster[1 + mod(floor((extract(epoch from clock_timestamp()) + 19800) /
        (settings.tickets_timed_minutes * 60))::bigint, cardinality(roster))::integer];
      select name into owner_name from public.users where id = owner_id and role = 'agent';
      if owner_name is null then return jsonb_build_object('error','owner_unavailable'); end if;
    end if;
  end if;

  destination := p_destinations->>coalesce(owner_id, 'shared');
  if destination is null or destination !~ '^91[6-9][0-9]{9}$' then
    return jsonb_build_object('error','destination_unconfigured');
  end if;

  if not reused then
    lead := jsonb_populate_record(null::public.leads, p_lead);
    insert into public.leads (name, phone, status, temperature, source, destination, pax,
      travel_date, budget, trip_details, preferences, vendors, tags, interested_services, assigned_to)
    values (lead.name, '+91'||p_phone, lead.status, lead.temperature,
      'WhatsApp Click - rannutsavtickets.in', lead.destination, lead.pax, lead.travel_date,
      lead.budget, lead.trip_details, lead.preferences, lead.vendors,
      array['whatsapp_click','rannutsavtickets.in'], lead.interested_services, owner_name)
    returning * into lead;
  end if;
  response := jsonb_build_object('ok',true,'leadId',lead.id,'created',not reused,
    'assignment',jsonb_build_object('kind',case when owner_id is null then 'shared' else 'employee' end,
      'whatsappNumber',destination));
  insert into public.crm_tickets_routing_requests values (p_request_id,p_phone,p_lead->>'name',response);
  return response;
end;
$$;
revoke execute on function public.crm_route_tickets_whatsapp(text,text,jsonb,jsonb) from public, anon, authenticated;
grant execute on function public.crm_route_tickets_whatsapp(text,text,jsonb,jsonb) to service_role;
