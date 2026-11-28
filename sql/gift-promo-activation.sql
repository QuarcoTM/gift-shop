alter table public.gift_promo_codes add column is_active boolean not null default true;
grant update(is_active, valid_until) on public.gift_promo_codes to authenticated;

create or replace function public.gift_lookup_promo(p_code text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('code', code, 'percent_off', percent_off)
  from public.gift_promo_codes
  where is_active and lower(code) = lower(btrim(p_code))
    and (valid_until is null or valid_until >= (now() at time zone 'Europe/Sofia')::date)
$$;

create or replace function public.gift_submit_promo_order(
  p_request_key uuid, p_customer_name text, p_customer_phone text, p_customer_email text,
  p_courier text, p_delivery_type text, p_delivery_city text, p_delivery_location text,
  p_customer_note text, p_items jsonb, p_shipping_ack boolean, p_expected_subtotal numeric,
  p_promo_code text, p_expected_percent integer
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  result jsonb;
  offer public.gift_promo_codes%rowtype;
  gross numeric;
  saving numeric;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('gift-order-key:'||p_request_key::text,0));
  if not exists (select 1 from public.gift_orders where request_key=p_request_key) then
    select * into offer from public.gift_promo_codes
      where lower(code)=lower(btrim(p_promo_code)) for share;
    if not found or not offer.is_active or offer.percent_off is distinct from p_expected_percent or
       offer.valid_until < (clock_timestamp() at time zone 'Europe/Sofia')::date then
      raise exception using errcode='P1001', message='Невалиден или изтекъл промокод.';
    end if;
  end if;
  -- The original checkout owns idempotency, stock and price validation. Its
  -- writes and the discount below commit (or roll back) as one transaction.
  result := public.gift_submit_order(p_request_key,p_customer_name,p_customer_phone,p_customer_email,
    p_courier,p_delivery_type,p_delivery_city,p_delivery_location,p_customer_note,p_items,
    p_shipping_ack,p_expected_subtotal);
  if (result->>'already_submitted')::boolean then return result; end if;
  gross := (result->>'subtotal_eur')::numeric;
  saving := round(gross * offer.percent_off / 100, 2);
  update public.gift_orders set promo_code=offer.code, promo_percent=offer.percent_off,
    promo_discount_eur=saving, subtotal_eur=gross-saving, total_eur=gross-saving+shipping_eur
    where request_key=p_request_key;
  return result || jsonb_build_object('subtotal_eur',gross-saving);
end;
$$;
notify pgrst, 'reload schema';
