create or replace function public.crm_route_main_whatsapp(
  p_request_id text, p_phone text, p_lead jsonb, p_destinations jsonb
) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  settings public.app_settings%rowtype;
  previous public.crm_main_whatsapp_requests%rowtype;
  lead public.leads%rowtype;
  owner_id text;
  owner_name text;
  destination text;
  response jsonb;
  reused boolean;
  failure text;
begin
  -- Permit an older server deployment to finish Indian requests during rollout.
  if p_phone ~ '^[6-9][0-9]{9}$' then p_phone := '+91'||p_phone; end if;
  if p_request_id is null or p_request_id !~ '^[A-Za-z0-9._:-]{1,128}$'
     or p_phone is null or p_phone !~ '^[+][1-9][0-9]{6,14}$'
     or (p_phone like '+91%' and p_phone !~ '^[+]91[6-9][0-9]{9}$')
     or nullif(btrim(p_lead->>'name'), '') is null then
    return jsonb_build_object('error','invalid_request');
  end if;

  -- Use the same lock and turn as the ordinary main-site insert trigger.
  select * into settings from public.app_settings where id = true for update;
  if not found then return jsonb_build_object('error','routing_disabled'); end if;

  select * into previous from public.crm_main_whatsapp_requests where request_id = p_request_id;
  if found then
    if (case when previous.phone ~ '^[6-9][0-9]{9}$' then '+91'||previous.phone
             else previous.phone end) <> p_phone
      or previous.name <> p_lead->>'name' then
      return jsonb_build_object('error','request_conflict');
    end if;
    return previous.result;
  end if;

  if not settings.rannutsav_round_robin_enabled then
    return jsonb_build_object('error','routing_disabled');
  end if;

  select * into lead from public.leads
  where tags @> array['rannutsav.in']::text[]
    and (
      -- New records carry their verified international number, including ambiguous lengths.
      case when trip_details->>'mainWhatsappPhoneE164' = phone then phone = p_phone
        when p_phone like '+91%' then
          regexp_replace(phone,'[^0-9]','','g') in (substring(p_phone from 2),substring(p_phone from 4))
        else btrim(phone) like '+%'
          and regexp_replace(phone,'[^0-9]','','g') = substring(p_phone from 2)
          -- Old form intake sometimes prefixed a bare Indian mobile with "+".
          and regexp_replace(phone,'[^0-9]','','g') !~ '^[6-9][0-9]{9}$'
      end
    )
  order by created_at desc, id desc limit 1 for update;
  reused := found;

  -- If the owner has no destination, undo the insert and the consumed turn.
  begin
    if not reused then
      lead := jsonb_populate_record(null::public.leads, p_lead);
      insert into public.leads (name, phone, email, status, temperature, source, destination, pax,
        travel_date, budget, trip_details, preferences, vendors, tags, interested_services, notes)
      values (lead.name, p_phone, lead.email, lead.status, lead.temperature,
        'WhatsApp Click - rannutsav.in', lead.destination, lead.pax, lead.travel_date,
        lead.budget, coalesce(lead.trip_details,'{}'::jsonb) || jsonb_build_object('mainWhatsappPhoneE164',p_phone),
        lead.preferences, lead.vendors,
        array['tte_whatsapp_click','rannutsav.in'], lead.interested_services, lead.notes)
      returning * into lead;
    end if;

    owner_name := nullif(btrim(lead.assigned_to),'');
    if lower(owner_name) = 'unassigned' then owner_name := null; end if;
    if owner_name is not null then
      select min(id) into owner_id from public.users
      where role = 'agent' and lower(btrim(name)) = lower(owner_name)
      having count(*) = 1;
      if owner_id is null then
        raise sqlstate 'PT901' using message = 'owner_unavailable';
      end if;
    end if;

    destination := p_destinations->>coalesce(owner_id, 'shared');
    if destination is null or destination !~ '^91[6-9][0-9]{9}$' then
      raise sqlstate 'PT901' using message = 'destination_unconfigured';
    end if;
  exception when sqlstate 'PT901' then
    get stacked diagnostics failure = message_text;
    return jsonb_build_object('error',failure);
  end;

  response := jsonb_build_object('ok',true,'leadId',lead.id,'created',not reused,
    'assignment',jsonb_build_object('kind',case when owner_id is null then 'shared' else 'employee' end,
      'whatsappNumber',destination));
  insert into public.crm_main_whatsapp_requests (request_id, phone, name, result)
    values (p_request_id,p_phone,p_lead->>'name',response);
  return response;
end;
$$;
