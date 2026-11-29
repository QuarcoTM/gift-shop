alter view public.gift_mail_status set (security_invoker=true);
grant select on gift_private.mail_events to authenticated;
create policy gift_mail_events_admin_read on gift_private.mail_events for select to authenticated using ((select gift_private.is_gift_admin()));
select cron.schedule('gift-send-order-emails','* * * * *',$job$
 select net.http_post(
 url:='https://ycsjfsoijafepgslzzlz.supabase.co/functions/v1/gift-mail-worker',
 headers:=jsonb_build_object('Content-Type','application/json','x-gift-worker-token',(select decrypted_secret from vault.decrypted_secrets where name='gift_mail_worker_token')),
 body:='{}'::jsonb,timeout_milliseconds:=30000)
 where exists(select 1 from gift_private.mail_events where sent_at is null and attempts<10 and next_attempt_at<=now())
$job$);
create function gift_private.validate_promotion() returns trigger language plpgsql set search_path='' as $$
begin
 if new.compare_at_price_eur is null then new.promo_until:=null;
 elsif new.promo_until is null then raise exception 'Въведи крайна дата на намалението.';
 elsif (tg_op='INSERT' or new.compare_at_price_eur is distinct from old.compare_at_price_eur or new.promo_until is distinct from old.promo_until or new.price_eur is distinct from old.price_eur) and
 (new.promo_until < (now() at time zone 'Europe/Sofia')::date or new.promo_until >= ((now() at time zone 'Europe/Sofia')::date + interval '1 month')::date)
 then raise exception 'Срокът на намалението трябва да е от днес до един месец.';
 end if;
 return new;
end $$;
revoke all on function gift_private.validate_promotion() from public,anon,authenticated;
create trigger gift_validate_promotion before insert or update of compare_at_price_eur,promo_until,price_eur on public.gift_products for each row execute function gift_private.validate_promotion();
select cron.schedule('gift-expire-product-promotions','* * * * *',$job$
 update public.gift_products set price_eur=compare_at_price_eur,compare_at_price_eur=null,promo_until=null
 where compare_at_price_eur is not null and promo_until < (now() at time zone 'Europe/Sofia')::date
$job$);
create or replace function gift_private.snapshot_item_cost() returns trigger language plpgsql security definer set search_path='' as $$
begin
 select p.sku into new.sku_snapshot from public.gift_products p where p.id=new.product_id;
 perform c.id from public.gift_recipes r join public.gift_components c on c.id=r.component_id where r.product_id=new.product_id order by c.id for share of c;
 select round(sum(r.units*c.unit_cost),2) into new.unit_cost_snapshot_eur
 from public.gift_recipes r join public.gift_components c on c.id=r.component_id where r.product_id=new.product_id;
 return new;
end $$;
notify pgrst,'reload schema';