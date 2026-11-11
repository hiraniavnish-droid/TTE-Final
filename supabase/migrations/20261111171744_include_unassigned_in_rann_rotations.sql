-- A selected Unassigned turn writes a null lead owner, like the shared queue.
create or replace function public.assign_rannutsav_website_lead()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  settings public.app_settings%rowtype;
  routing jsonb;
  next_employee_id text;
  next_employee_name text;
begin
  -- The website intake writes with the service role. Manual CRM inserts
  -- retain the employee chosen by the person creating the lead.
  if current_user <> 'service_role' then
    return new;
  end if;

  -- Lock only when round robin is enabled. The turn and lead insert commit
  -- together, so concurrent arrivals serialize and failed inserts cost no turn.
  select * into settings from public.app_settings
  where id = true and rannutsav_round_robin_enabled
  for update;

  if not found then
    return new;
  end if;

  -- Honour the existing per-site pause, including legacy settings rows.
  if settings.auto_assign_to is json object then
    routing := settings.auto_assign_to::jsonb;
  end if;

  if not coalesce(
    case when routing->>'kind' = 'lead-routing-v1' then
      case routing #> '{routes,rannutsav_website,enabled}'
        when 'true'::jsonb then true when 'false'::jsonb then false
        else case routing #> '{fallback,enabled}'
          when 'true'::jsonb then true when 'false'::jsonb then false
        end
      end
    end,
    settings.auto_assign_enabled
  ) then
    new.assigned_to := null;
    return new;
  end if;

  select roster.id, employee.name into next_employee_id, next_employee_name
  from (
    select id, min(position) as position
    from unnest(settings.rannutsav_round_robin_employee_ids) with ordinality as selected(id, position)
    group by id
  ) as roster
  left join public.users as employee on employee.id = roster.id and employee.role = 'agent'
  where roster.id = '__unassigned__' or employee.id is not null
  order by roster.position <= coalesce(
    array_position(settings.rannutsav_round_robin_employee_ids, settings.rannutsav_round_robin_last_employee_id), 0
  ), roster.position
  limit 1;

  -- An empty or obsolete roster leaves the lead in the unassigned queue.
  new.assigned_to := next_employee_name;
  if next_employee_id is not null then
    update public.app_settings
    set rannutsav_round_robin_last_employee_id = next_employee_id
    where id = true;
  end if;

  return new;
end;
$$;

create or replace function public.crm_route_tickets_whatsapp(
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
      if owner_id = '__unassigned__' then
        owner_id := null;
      else
        select name into owner_name from public.users where id = owner_id and role = 'agent';
        if owner_name is null then return jsonb_build_object('error','owner_unavailable'); end if;
      end if;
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
