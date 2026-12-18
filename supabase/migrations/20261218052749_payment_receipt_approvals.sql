-- One transactional path for issuance. Never reset a counter during a deploy.
alter table public.documents
  add column receipt_snapshot jsonb,
  add column requester_id text,
  add column reviewer_id text,
  add column rejection_reason text,
  add constraint new_receipts_only check
    (doc_type='receipt' and source='system' and receipt_snapshot is not null and requester_id is not null)
    not valid;
create unique index one_active_receipt on public.documents(payment_id)
  where doc_type='receipt' and status in ('pending','issued');
create unique index distinct_receipt_numbers on public.documents(number)
  where doc_type='receipt' and number is not null;
insert into public.document_counters(doc_type,last_number) values ('receipt',0)
  on conflict (doc_type) do nothing;

-- The previous browser policies and legacy RPCs could bypass review.
revoke all on public.documents, public.document_counters from public, anon, authenticated;
drop policy if exists tte_authenticated_all on public.documents;
drop policy if exists tte_authenticated_all on public.document_counters;
alter table public.documents enable row level security;
alter table public.document_counters enable row level security;
drop function if exists public.approve_document(text,text);
drop function if exists public.increment_document_counter(text);

-- The server verifies the signed session first. Resolve the actor again at
-- commit time. Only the server role can call this invoker function.
create function public.payment_receipts(actor_id text, actor_version integer, payload jsonb)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  actor public.users%rowtype;
  p public.payments%rowtype;
  l public.leads%rowtype;
  d public.documents%rowtype;
  op text := payload->>'action';
  reviewer boolean;
  snapshot jsonb;
  n integer;
  reason text := nullif(btrim(left(payload->>'reason',300)),'');
  result jsonb;
begin
  select id,name,role into actor.id,actor.name,actor.role from public.users
    where id=actor_id and session_version=actor_version and role in ('agent','admin','finance') for share;
  if not found then raise exception 'Please sign in again.' using errcode='28000'; end if;
  reviewer := actor.role='admin' or (actor.role='finance' and actor.id='fim6wqplz');
  if op='list' then
    select coalesce(jsonb_agg(to_jsonb(r) order by r.created_at desc),'[]'::jsonb) into result
    from public.documents r
    left join public.leads b on b.id::text=r.lead_id
    where r.doc_type='receipt' and r.receipt_snapshot is not null
      and (reviewer or r.requester_id=actor.id or b.assigned_to=actor.name)
      and (payload->>'leadId' is null or r.lead_id=payload->>'leadId');
    return jsonb_build_object('documents',result);
  end if;
  if op is null or op not in ('preview','request','issue','approve','reject','cancel') then
    raise exception 'Unknown action.';
  end if;
  if (op in ('approve','issue','reject') and not reviewer)
     or (op='cancel' and actor.role <> 'admin') then
    raise exception 'You cannot perform this action.' using errcode='42501';
  end if;
  if op in ('approve','reject','cancel') then
    select * into d from public.documents where id=payload->>'id' and doc_type='receipt'
      and receipt_snapshot is not null for update;
    if not found or d.status is distinct from (case when op='cancel' then 'issued' else 'pending' end) then
      raise exception 'Receipt already processed. Refresh to see the latest status.';
    end if;
    if op='reject' then
      update public.documents set status='rejected', rejected_by=actor.name, rejected_at=now(),
        reviewer_id=actor.id,rejection_reason=reason where id=d.id returning * into d;
      return jsonb_build_object('document',d);
    elsif op='cancel' then
      if reason is null then raise exception 'Enter a cancellation reason.'; end if;
      update public.documents set status='cancelled', cancelled_by=actor.name,cancelled_at=now(),
        cancellation_reason=reason where id=d.id returning * into d;
      return jsonb_build_object('document',d);
    end if;
  end if;

  -- Serialize competing requests for the same payment. A separate unique
  -- index enforces this even if another writer is added later.
  select * into p from public.payments where id=coalesce(d.payment_id,payload->>'paymentId') for update;
  if not found or p.status is distinct from 'paid' or p.amount is null or p.amount<=0
    or p.amount<>round(p.amount,2) or p.paid_at is null or p.currency is distinct from 'INR' then
    raise exception 'A confirmed INR payment is required.';
  end if;
  select * into l from public.leads where id::text=p.lead_id for share;
  if not found or nullif(btrim(l.lead_code),'') is null then
    raise exception 'Link this payment to a lead with a TTE ID first.';
  end if;
  if not reviewer and (l.assigned_to is distinct from actor.name and p.created_by is distinct from actor.name) then
    raise exception 'This payment is outside your account.' using errcode='42501';
  end if;
  snapshot := jsonb_build_object(
    'paymentId',p.id,'leadId',p.lead_id,'tteId',l.lead_code,'amount',p.amount,
    'customer',coalesce(nullif(btrim(p.customer_name),''),l.name),
    'paidAt',p.paid_at,'method',coalesce(nullif(p.method,''),case when p.source='manual' then 'Manual' else 'Razorpay' end),
    'reference',coalesce(nullif(p.manual_reference,''),nullif(p.razorpay_payment_id,''),nullif(p.reference_id,''),p.id),
    'destination',coalesce(nullif(l.trip_details->>'destination',''),l.destination,'')
  );
  if nullif(btrim(snapshot->>'customer'),'') is null then raise exception 'Add the customer name before requesting a receipt.'; end if;
  if op='preview' then return jsonb_build_object('snapshot',snapshot); end if;
  if snapshot is distinct from (case when op='approve' then d.receipt_snapshot else payload->'snapshot' end) then
    raise exception 'Payment details changed. Refresh or reject the outdated request and request again.';
  end if;
  if op in ('request','issue') then
    if exists(select from public.documents where payment_id=p.id and doc_type='receipt' and status in ('pending','issued')) then
      raise exception 'This payment already has a receipt or a pending request. Refresh to continue.';
    end if;
    insert into public.documents(id,doc_type,source,status,lead_id,lead_name,payment_id,payment_reference_id,
      amount,customer_name,requested_by,requested_at,requester_id,receipt_snapshot,tax_type,taxable_value,created_at)
    values(gen_random_uuid()::text,'receipt','system','pending',p.lead_id,l.name,p.id,snapshot->>'reference',
      p.amount,snapshot->>'customer',actor.name,now(),actor.id,snapshot,'none',p.amount,now())
    returning * into d;
  end if;
  if op in ('issue','approve') then
    update public.document_counters set last_number=last_number+1 where doc_type='receipt' returning last_number into n;
    if n is null or n<1 then raise exception 'Receipt numbering unavailable.'; end if;
    update public.documents set number='TTE/RCPT/'||lpad(n::text,greatest(5,length(n::text)),'0'),
      status='issued',approved_by=actor.name,approved_at=now(),reviewer_id=actor.id where id=d.id returning * into d;
  end if;
  return jsonb_build_object('document',d);
end $$;
revoke all on function public.payment_receipts(text,integer,jsonb) from public,anon,authenticated;
grant execute on function public.payment_receipts(text,integer,jsonb) to service_role;
