create table public.crm_wordpress_landing_connection (
  page_id integer primary key check (page_id = 15047),
  fingerprint text check (fingerprint ~ '^[0-9a-f]{64}$')
);

insert into public.crm_wordpress_landing_connection (page_id) values (15047);

alter table public.crm_wordpress_landing_connection enable row level security;
revoke all on public.crm_wordpress_landing_connection from public, anon, authenticated;
grant select on public.crm_wordpress_landing_connection to authenticated, service_role;
grant update (fingerprint) on public.crm_wordpress_landing_connection to authenticated;

create policy crm_wordpress_connection_admin on public.crm_wordpress_landing_connection
  for all to authenticated
  using ((select exists (
    select 1 from public.users as employee
    where employee.id = (select auth.jwt()->>'app_user_id')
      and employee.session_version::text = (select auth.jwt()->>'session_version')
      and employee.role = 'admin'
      and (select auth.jwt()->>'app_role') = 'admin'
  )))
  with check ((select exists (
    select 1 from public.users as employee
    where employee.id = (select auth.jwt()->>'app_user_id')
      and employee.session_version::text = (select auth.jwt()->>'session_version')
      and employee.role = 'admin'
      and (select auth.jwt()->>'app_role') = 'admin'
  )));
