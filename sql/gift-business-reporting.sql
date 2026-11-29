-- Business reporting, immutable stock history and product identifiers.
alter table public.gift_products add column if not exists sku text;
alter table public.gift_products alter column sku set default ('ZU-'||upper(replace(gen_random_uuid()::text,'-','')));
update public.gift_products set sku='ZU-'||upper(replace(id::text,'-','')) where sku is null;
alter table public.gift_products alter column sku set not null;
alter table public.gift_products add constraint gift_sku_format check(sku ~ '^[A-Za-z0-9_-]{1,48}$');
create unique index gift_sku_unique on public.gift_products(lower(sku));
alter table public.gift_products add constraint gift_compare_price_check check(compare_at_price_eur is null or compare_at_price_eur>price_eur);
alter table public.gift_products add column promo_until date;
alter table public.gift_order_items add column unit_cost_snapshot_eur numeric(12,2);
alter table public.gift_order_items add column sku_snapshot text;
create function gift_private.snapshot_item_cost() returns trigger language plpgsql security definer set search_path='' as $$
begin
  select p.sku into new.sku_snapshot from public.gift_products p where p.id=new.product_id;
  select round(sum(r.units*c.unit_cost),2) into new.unit_cost_snapshot_eur
  from public.gift_recipes r join public.gift_components c on c.id=r.component_id where r.product_id=new.product_id;
  return new;
end $$;
revoke all on function gift_private.snapshot_item_cost() from public,anon,authenticated;
create trigger gift_snapshot_item_cost before insert on public.gift_order_items for each row execute function gift_private.snapshot_item_cost();
create table public.gift_stock_movements(
 id bigint generated always as identity primary key,
 created_at timestamptz not null default now(), entity_type text not null,
 entity_id uuid not null, entity_name text not null,
 old_units integer not null,new_units integer not null,delta integer generated always as (new_units-old_units) stored,
 old_cost numeric,new_cost numeric, actor uuid
);
alter table public.gift_stock_movements enable row level security;
revoke all on public.gift_stock_movements from public,anon,authenticated;
grant select on public.gift_stock_movements to authenticated;
create policy gift_stock_movements_admin on public.gift_stock_movements for select to authenticated using ((select gift_private.is_gift_admin()));
create function gift_private.log_stock_change() returns trigger language plpgsql security definer set search_path='' as $$
declare oldrow jsonb; newrow jsonb; qty text;
begin
 oldrow:=case when tg_op='INSERT' then '{}'::jsonb else to_jsonb(old) end;
 newrow:=case when tg_op='DELETE' then '{}'::jsonb else to_jsonb(new) end;
 qty:=case when tg_table_name='gift_components' then 'units' else 'stock_quantity' end;
 if coalesce((oldrow->>qty)::integer,0) is distinct from coalesce((newrow->>qty)::integer,0)
 or oldrow->>'unit_cost' is distinct from newrow->>'unit_cost' then
 insert into public.gift_stock_movements(entity_type,entity_id,entity_name,old_units,new_units,old_cost,new_cost,actor)
 values(tg_table_name,coalesce(newrow->>'id',oldrow->>'id')::uuid,coalesce(newrow->>'name',oldrow->>'name'),
 coalesce((oldrow->>qty)::integer,0),coalesce((newrow->>qty)::integer,0),(oldrow->>'unit_cost')::numeric,(newrow->>'unit_cost')::numeric,auth.uid());
 end if;
 return null;
end $$;
revoke all on function gift_private.log_stock_change() from public,anon,authenticated;
create trigger gift_log_components after insert or update or delete on public.gift_components for each row execute function gift_private.log_stock_change();
create trigger gift_log_products after insert or update or delete on public.gift_products for each row execute function gift_private.log_stock_change();
create view public.gift_sales_daily with (security_invoker=true) as
 select (coalesce(o.delivered_at,o.created_at) at time zone 'Europe/Sofia')::date as day,
 count(*) as orders, sum(o.subtotal_eur) as revenue,
 sum(coalesce(i.units,0)) as units,
 sum(i.cost) filter(where i.complete) as known_cost,
 count(*) filter(where not coalesce(i.complete,false)) as unknown_cost_orders,
 sum(o.subtotal_eur-i.cost) filter(where i.complete) as known_margin
 from public.gift_orders o left join lateral (
 select sum(quantity) units,sum(quantity*unit_cost_snapshot_eur) cost,
 count(*)>0 and bool_and(unit_cost_snapshot_eur is not null) complete
 from public.gift_order_items where order_id=o.id
 ) i on true where o.status='delivered' and o.return_refunded_at is null
 group by 1;
revoke all on public.gift_sales_daily from public,anon,authenticated;
grant select on public.gift_sales_daily to authenticated;
create view public.gift_promo_stats with (security_invoker=true) as
 select promo_code, count(*) as orders, count(*) filter(where status='delivered' and return_refunded_at is null) as delivered,
 sum(subtotal_eur) filter(where status='delivered' and return_refunded_at is null) as revenue,
 sum(promo_discount_eur) filter(where status='delivered' and return_refunded_at is null) as savings
 from public.gift_orders where promo_code is not null and status<>'cancelled' group by promo_code;
revoke all on public.gift_promo_stats from public,anon,authenticated;
grant select on public.gift_promo_stats to authenticated;
notify pgrst,'reload schema';