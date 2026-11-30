alter table public.gift_promo_codes alter column percent_off drop not null;
alter table public.gift_promo_codes add column amount_off_eur numeric(12,2) check(amount_off_eur>0);
alter table public.gift_promo_codes add column category_id uuid references public.gift_categories(id);
alter table public.gift_promo_codes add constraint gift_promo_exactly_one_discount check((percent_off is null)<>(amount_off_eur is null));
grant select(amount_off_eur,category_id),insert(amount_off_eur,category_id),update(amount_off_eur,category_id) on public.gift_promo_codes to authenticated;
create or replace function public.gift_lookup_promo(p_code text) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('code',p.code,'percent_off',p.percent_off,'amount_off_eur',p.amount_off_eur,'category_id',p.category_id,'min_subtotal_eur',p.min_subtotal_eur)
 from public.gift_promo_codes p where p.is_active and lower(p.code)=lower(btrim(p_code))
 and (p.valid_from is null or p.valid_from<=(now() at time zone 'Europe/Sofia')::date)
 and (p.valid_until is null or p.valid_until>=(now() at time zone 'Europe/Sofia')::date)
 and (p.category_id is null or exists(select 1 from public.gift_categories c where c.id=p.category_id and c.is_active))
 and (p.max_uses is null or (select count(*) from public.gift_orders o where lower(o.promo_code)=lower(p.code))<p.max_uses)
$$;
create function public.gift_submit_promo_order_v2(
 p_request_key uuid,p_customer_name text,p_customer_phone text,p_customer_email text,p_courier text,p_delivery_type text,p_delivery_city text,p_delivery_location text,p_customer_note text,p_items jsonb,p_shipping_ack boolean,p_expected_subtotal numeric,p_promo_code text,p_expected_percent integer,p_expected_amount numeric,p_expected_category uuid
) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb; offer public.gift_promo_codes%rowtype; gross numeric; saving numeric;
begin
 perform pg_advisory_xact_lock(hashtextextended('gift-order-key:'||p_request_key::text,0));
 if not exists(select 1 from public.gift_orders where request_key=p_request_key) then
  select * into offer from public.gift_promo_codes where lower(code)=lower(btrim(p_promo_code)) for update;
  if not found or not offer.is_active or offer.percent_off is distinct from p_expected_percent or offer.amount_off_eur is distinct from p_expected_amount or offer.category_id is distinct from p_expected_category
   or offer.valid_until<(clock_timestamp() at time zone 'Europe/Sofia')::date or offer.valid_from>(clock_timestamp() at time zone 'Europe/Sofia')::date
   or (offer.max_uses is not null and (select count(*) from public.gift_orders o where lower(o.promo_code)=lower(offer.code))>=offer.max_uses)
  then raise exception using errcode='P1001',message='Невалиден или изтекъл промокод.';end if;
 end if;
 result:=public.gift_submit_order(p_request_key,p_customer_name,p_customer_phone,p_customer_email,p_courier,p_delivery_type,p_delivery_city,p_delivery_location,p_customer_note,p_items,p_shipping_ack,p_expected_subtotal);
 if (result->>'already_submitted')::boolean then return result;end if;
 gross:=(result->>'subtotal_eur')::numeric;
 if gross<offer.min_subtotal_eur then raise exception using errcode='P1001',message='Минималната сума за промокода не е достигната.';end if;
 if offer.category_id is not null and (not exists(select 1 from public.gift_categories c where c.id=offer.category_id and c.is_active)
 or exists(select 1 from jsonb_to_recordset(p_items) x(id uuid,qty integer) join public.gift_products p on p.id=x.id where p.category_id<>offer.category_id and not offer.category_id=any(p.extra_category_ids)))
 then raise exception using errcode='P1001',message='Промокодът е само за избраната колекция.';end if;
 saving:=least(gross,coalesce(offer.amount_off_eur,round(gross*offer.percent_off/100,2)));
 update public.gift_orders set promo_code=offer.code,promo_percent=offer.percent_off,promo_discount_eur=saving,subtotal_eur=gross-saving,total_eur=gross-saving+shipping_eur where request_key=p_request_key;
 return result||jsonb_build_object('subtotal_eur',gross-saving);
end $$;
revoke all on function public.gift_submit_promo_order_v2(uuid,text,text,text,text,text,text,text,text,jsonb,boolean,numeric,text,integer,numeric,uuid) from public,anon,authenticated;
grant execute on function public.gift_submit_promo_order_v2(uuid,text,text,text,text,text,text,text,text,jsonb,boolean,numeric,text,integer,numeric,uuid) to anon,authenticated;
create or replace function public.gift_submit_promo_order(p_request_key uuid,p_customer_name text,p_customer_phone text,p_customer_email text,p_courier text,p_delivery_type text,p_delivery_city text,p_delivery_location text,p_customer_note text,p_items jsonb,p_shipping_ack boolean,p_expected_subtotal numeric,p_promo_code text,p_expected_percent integer) returns jsonb language sql security definer set search_path='' as $$
 select public.gift_submit_promo_order_v2(p_request_key,p_customer_name,p_customer_phone,p_customer_email,p_courier,p_delivery_type,p_delivery_city,p_delivery_location,p_customer_note,p_items,p_shipping_ack,p_expected_subtotal,p_promo_code,p_expected_percent,null,null)
$$;
-- Keep the existing transactional offer rate limit and add normalized-contact daily/hourly limits.
do $m$
declare d text; n text;
begin
 select pg_get_functiondef('public.gift_ask_offer(uuid,integer,numeric,date,text,text)'::regprocedure) into d;
 n:=replace(d,'  insert into public.gift_inquiries', '  if (select count(*) from public.gift_inquiries where regexp_replace(lower(contact), ''[^[:alnum:]@._]'','''',''g'')=regexp_replace(lower(p_contact), ''[^[:alnum:]@._]'','''',''g'') and created_at>now()-interval ''1 hour'')>=3 or (select count(*) from public.gift_inquiries where regexp_replace(lower(contact), ''[^[:alnum:]@._]'','''',''g'')=regexp_replace(lower(p_contact), ''[^[:alnum:]@._]'','''',''g'') and created_at>now()-interval ''24 hours'')>=6 then raise exception ''Опитай отново по-късно.''; end if;
  insert into public.gift_inquiries');
 if n=d then raise exception 'Inquiry rate guard mismatch';end if;execute n;
end $m$;
notify pgrst,'reload schema';