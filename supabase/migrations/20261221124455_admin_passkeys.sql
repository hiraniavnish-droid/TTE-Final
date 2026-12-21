-- Only the server's service role can manage public credentials or ceremonies.
create table public.crm_admin_keys (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references public.users(id) on delete cascade,
  rp text not null,
  label text not null check (length(label) between 1 and 48),
  credential_id text not null,
  public_key text not null,
  signature_count bigint not null check (signature_count >= 0),
  created_at timestamptz not null default now(),
  last_used timestamptz,
  unique (rp,credential_id)
);
create index crm_admin_keys_user on public.crm_admin_keys (user_id,rp);

create table public.crm_key_challenges (
  challenge text primary key,
  rp text not null,
  binding text not null,
  expires_at timestamptz not null default (now()+interval '3 minutes')
);
create index crm_key_expiry on public.crm_key_challenges(expires_at);
alter table public.crm_admin_keys enable row level security;
alter table public.crm_key_challenges enable row level security;
revoke all on public.crm_admin_keys, public.crm_key_challenges from public, anon, authenticated;
grant select,insert,update,delete on public.crm_admin_keys to service_role;
grant select,insert,delete on public.crm_key_challenges to service_role;
