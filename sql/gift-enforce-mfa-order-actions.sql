-- Enforce the same administrator MFA rule in privileged order actions as in RLS.
do $migration$
declare definition text; revised text;
begin
 select pg_get_functiondef('public.gift_admin_order_action(uuid,text,timestamptz,numeric,text,boolean,boolean)'::regprocedure) into definition;
 revised:=replace(definition,'if (select auth.uid()) is null or not exists (
    select 1 from public.gift_admins a
    where a.user_id = (select auth.uid()) and a.is_active = true
  ) then','if not gift_private.is_gift_admin() then');
 if revised=definition then raise exception 'Unexpected order action guard; migration stopped'; end if;
 execute revised;
end $migration$;
notify pgrst,'reload schema';