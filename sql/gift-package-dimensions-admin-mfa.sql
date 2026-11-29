alter table public.gift_products add column weight_kg numeric(8,3) check(weight_kg>0 and weight_kg<=100);
alter table public.gift_products add column packed_length_cm numeric(8,2) check(packed_length_cm>0 and packed_length_cm<=300);
alter table public.gift_products add column packed_width_cm numeric(8,2) check(packed_width_cm>0 and packed_width_cm<=300);
alter table public.gift_products add column packed_height_cm numeric(8,2) check(packed_height_cm>0 and packed_height_cm<=300);
-- MFA is optional until the owner enrolls a verified factor. After enrollment,
-- all administrator policies enforce AAL2, not just the client interface.
create or replace function gift_private.is_gift_admin()
returns boolean language sql stable security definer set search_path='' as $$
 select exists (select 1 from public.gift_admins a
 where a.user_id=(select auth.uid()) and a.is_active
 and (coalesce(auth.jwt()->>'aal','')='aal2'
 or not exists(select 1 from auth.mfa_factors f where f.user_id=a.user_id and f.status='verified')))
$$;
revoke all on function gift_private.is_gift_admin() from public,anon;
grant execute on function gift_private.is_gift_admin() to authenticated;
notify pgrst,'reload schema';