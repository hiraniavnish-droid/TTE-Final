-- PostgREST needs column access for the People roster ORDER BY.
grant select (created_at) on public.users to authenticated;
