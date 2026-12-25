-- This stale snapshot requires a fresh read, never a retry of identical input.
-- Preserve all existing authorization, grants, locking and payment validation.
do $migration$
declare
  fn regprocedure := 'public.crm_save_vendor_payment(uuid,text,jsonb,text,text,jsonb)'::regprocedure;
  definition text := pg_get_functiondef(fn);
  before_clause text := $old$raise serialization_failure using message = 'Vendor payments changed. Refresh the lead and try again.';$old$;
  after_clause text := $new$raise sqlstate 'PT409' using message = 'Vendor payments changed. Refresh the lead and try again.';$new$;
begin
  if strpos(definition, before_clause) > 0 then
    execute replace(definition, before_clause, after_clause);
  elsif strpos(definition, after_clause) = 0 then
    raise exception 'Unexpected vendor payment conflict handler';
  end if;
end;
$migration$;
