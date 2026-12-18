create table public.receipt_push_devices(
 endpoint text primary key,
 user_id text not null references public.users(id) on delete cascade,
 session_version integer not null,
 expires_at timestamptz not null,
 keys jsonb not null
);
create index receipt_push_user_idx on public.receipt_push_devices(user_id);
alter table public.receipt_push_devices enable row level security;
revoke all on public.receipt_push_devices from public,anon,authenticated;
grant select,insert,update,delete on public.receipt_push_devices to service_role;
