-- Browser clients should never have access to stored employee passcodes.
alter table public.users enable row level security;
revoke all on public.users from public, anon, authenticated;
grant select (id, name, role, phone, session_version) on public.users to authenticated;
grant insert (id, name, role, passcode) on public.users to authenticated;
grant update (passcode, phone, session_version) on public.users to authenticated;
grant delete on public.users to authenticated;
drop policy if exists anon_all_users on public.users;
create policy crm_staff_directory on public.users for select to authenticated
  using ((select auth.jwt()->>'app_role') in ('admin', 'agent', 'finance'));
create policy crm_admin_create_employee on public.users for insert to authenticated
  with check ((select auth.jwt()->>'app_role') = 'admin' and role = 'agent');
create policy crm_admin_update_employee on public.users for update to authenticated
  using ((select auth.jwt()->>'app_role') = 'admin')
  with check ((select auth.jwt()->>'app_role') = 'admin');
create policy crm_admin_remove_employee on public.users for delete to authenticated
  using ((select auth.jwt()->>'app_role') = 'admin');

-- Queries and correction rules for payments run through the staff-authenticated API.
revoke all on public.payments from public, anon, authenticated;

-- Preserve service-role website, WhatsApp and routing functions.
revoke all on public.app_settings from public, anon;
create policy crm_settings_admin_only on public.app_settings as restrictive for all to authenticated
  using ((select auth.jwt()->>'app_role') = 'admin')
  with check ((select auth.jwt()->>'app_role') = 'admin');

-- Finance can inspect lead records but cannot change or delete them.
revoke select, update, delete on public.leads from public, anon;
create policy crm_finance_cannot_create_leads on public.leads as restrictive for insert to authenticated
  with check ((select exists (
    select 1 from public.users as employee
    where employee.id = (select auth.jwt()->>'app_user_id')
      and employee.session_version::text = (select auth.jwt()->>'session_version')
      and employee.role in ('admin', 'agent')
  )));
create policy crm_finance_cannot_edit_leads on public.leads as restrictive for update to authenticated
  using ((select exists (
    select 1 from public.users as employee
    where employee.id = (select auth.jwt()->>'app_user_id')
      and employee.session_version::text = (select auth.jwt()->>'session_version')
      and employee.role in ('admin', 'agent')
  )))
  with check ((select exists (
    select 1 from public.users as employee
    where employee.id = (select auth.jwt()->>'app_user_id')
      and employee.session_version::text = (select auth.jwt()->>'session_version')
      and employee.role in ('admin', 'agent')
  )));
create policy crm_finance_cannot_delete_leads on public.leads as restrictive for delete to authenticated
  using ((select exists (
    select 1 from public.users as employee
    where employee.id = (select auth.jwt()->>'app_user_id')
      and employee.session_version::text = (select auth.jwt()->>'session_version')
      and employee.role in ('admin', 'agent')
  )));

-- Staff can still write their own activity; browsing team activity is admin-only.
revoke all on public.activity_logs from public, anon;
create policy crm_activity_history_admin_only on public.activity_logs as restrictive for select to authenticated
  using ((select auth.jwt()->>'app_role') = 'admin');
