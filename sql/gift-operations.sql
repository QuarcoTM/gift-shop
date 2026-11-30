alter table public.gift_components add column min_units integer not null default 0 check(min_units>=0);
alter table public.gift_components add column supplier_name text check(length(supplier_name)<=180);
alter table public.gift_components add column supplier_url text check(length(supplier_url)<=1000 and supplier_url ~ '^https?://');
create table public.gift_supply_receipts(
 id uuid primary key default gen_random_uuid(), component_id uuid not null references public.gift_components(id),
 component_name text not null, supplier_name text not null check(length(supplier_name) between 1 and 180),
 units integer not null check(units>0 and units<=1000000), unit_cost numeric(12,2) not null check(unit_cost>=0),
 received_on date not null, created_at timestamptz not null default now(), note text not null default '' check(length(note)<=1000)
);
create table public.gift_expenses(
 id uuid primary key default gen_random_uuid(), spent_on date not null, category text not null check(length(category) between 1 and 100),
 description text not null check(length(description) between 1 and 500), amount_eur numeric(12,2) not null check(amount_eur>0),
 created_at timestamptz not null default now()
);
alter table public.gift_supply_receipts enable row level security;
alter table public.gift_expenses enable row level security;
revoke all on public.gift_supply_receipts,public.gift_expenses from public,anon,authenticated;
grant select on public.gift_supply_receipts to authenticated;
grant select,insert,delete on public.gift_expenses to authenticated;
create policy gift_receipts_admin_read on public.gift_supply_receipts for select to authenticated using ((select gift_private.is_gift_admin()));
create policy gift_expenses_admin on public.gift_expenses for all to authenticated using ((select gift_private.is_gift_admin())) with check ((select gift_private.is_gift_admin()));
create function public.gift_receive_component(p_id uuid,p_component uuid,p_supplier text,p_units integer,p_cost numeric,p_day date,p_note text) returns void language plpgsql security definer set search_path='' as $$
declare c public.gift_components%rowtype;
begin
 if not gift_private.is_gift_admin() then raise exception 'Нямаш достъп.' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_id::text,0));
 if exists(select 1 from public.gift_supply_receipts where id=p_id) then return;end if;
 if p_id is null or p_units is null or p_units<1 or p_units>1000000 or p_cost is null or p_cost<0 or p_cost<>round(p_cost,2) or p_day is null or p_day>(now() at time zone 'Europe/Sofia')::date then raise exception 'Невалидна доставка.';end if;
 select * into c from public.gift_components where id=p_component for update;
 if not found then raise exception 'Компонентът липсва.';end if;
 insert into public.gift_supply_receipts(id,component_id,component_name,supplier_name,units,unit_cost,received_on,note) values(p_id,c.id,c.name,btrim(p_supplier),p_units,p_cost,p_day,coalesce(p_note,''));
 update public.gift_components set units=c.units+p_units,unit_cost=round((c.units*c.unit_cost+p_units*p_cost)/(c.units+p_units),2),supplier_name=btrim(p_supplier) where id=c.id;
end $$;
revoke all on function public.gift_receive_component(uuid,uuid,text,integer,numeric,date,text) from public,anon,authenticated;
grant execute on function public.gift_receive_component(uuid,uuid,text,integer,numeric,date,text) to authenticated;
grant select(min_units,supplier_name,supplier_url),insert(min_units,supplier_name,supplier_url),update(min_units,supplier_name,supplier_url) on public.gift_components to authenticated;
alter table public.gift_products add column extra_category_ids uuid[] not null default '{}';
grant select(extra_category_ids) on public.gift_products to anon,authenticated;
grant insert(extra_category_ids),update(extra_category_ids) on public.gift_products to authenticated;
create function gift_private.validate_extra_categories() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if cardinality(new.extra_category_ids)>20 or exists(select 1 from unnest(new.extra_category_ids) x(id) where x.id is null or not exists(select 1 from public.gift_categories c where c.id=x.id)) then raise exception 'Невалидна допълнителна колекция.';end if;
 new.extra_category_ids:=array(select distinct x from unnest(new.extra_category_ids) x where x<>new.category_id);
 return new;
end $$;
revoke all on function gift_private.validate_extra_categories() from public,anon,authenticated;
create trigger gift_extra_categories_validate before insert or update of extra_category_ids,category_id on public.gift_products for each row execute function gift_private.validate_extra_categories();
alter table public.gift_order_items add column assembly_snapshot jsonb;
create or replace function gift_private.snapshot_item_cost() returns trigger language plpgsql security definer set search_path='' as $$
begin
 select p.sku into new.sku_snapshot from public.gift_products p where p.id=new.product_id;
 perform c.id from public.gift_recipes r join public.gift_components c on c.id=r.component_id where r.product_id=new.product_id order by c.id for share of c;
 select round(sum(r.units*c.unit_cost),2),coalesce(jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,'units',r.units*new.quantity) order by c.name,c.id),'[]'::jsonb) into new.unit_cost_snapshot_eur,new.assembly_snapshot
 from public.gift_recipes r join public.gift_components c on c.id=r.component_id where r.product_id=new.product_id;
 return new;
end $$;
alter table public.gift_promo_codes add column valid_from date;
alter table public.gift_promo_codes add column min_subtotal_eur numeric(12,2) not null default 0 check(min_subtotal_eur>=0);
alter table public.gift_promo_codes add column max_uses integer check(max_uses>0);
alter table public.gift_promo_codes add constraint gift_promo_dates check(valid_from is null or valid_until is null or valid_from<=valid_until);
grant select(valid_from,min_subtotal_eur,max_uses),insert(valid_from,min_subtotal_eur,max_uses),update(valid_from,min_subtotal_eur,max_uses) on public.gift_promo_codes to authenticated;
create or replace function public.gift_lookup_promo(p_code text) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('code',p.code,'percent_off',p.percent_off,'min_subtotal_eur',p.min_subtotal_eur)
 from public.gift_promo_codes p where p.is_active and lower(p.code)=lower(btrim(p_code))
 and (p.valid_from is null or p.valid_from<=(now() at time zone 'Europe/Sofia')::date)
 and (p.valid_until is null or p.valid_until>=(now() at time zone 'Europe/Sofia')::date)
 and (p.max_uses is null or (select count(*) from public.gift_orders o where lower(o.promo_code)=lower(p.code))<p.max_uses)
$$;
do $m$
declare d text; n text;
begin
 select pg_get_functiondef('public.gift_submit_promo_order(uuid,text,text,text,text,text,text,text,text,jsonb,boolean,numeric,text,integer)'::regprocedure) into d;
 n:=replace(d,'where lower(code)=lower(btrim(p_promo_code)) for share;','where lower(code)=lower(btrim(p_promo_code)) for update;');
 n:=replace(n,'offer.valid_until < (clock_timestamp() at time zone ''Europe/Sofia'')::date then','offer.valid_until < (clock_timestamp() at time zone ''Europe/Sofia'')::date or offer.valid_from > (clock_timestamp() at time zone ''Europe/Sofia'')::date or (offer.max_uses is not null and (select count(*) from public.gift_orders o where lower(o.promo_code)=lower(offer.code))>=offer.max_uses) then');
 n:=replace(n,'saving := round(gross * offer.percent_off / 100, 2);','if gross<offer.min_subtotal_eur then raise exception using errcode=''P1001'',message=''Минималната сума за промокода не е достигната.''; end if; saving := round(gross * offer.percent_off / 100, 2);');
 if n=d or position('for update;' in n)=0 or position('gross<offer.min_subtotal_eur' in n)=0 or position('offer.max_uses is not null' in n)=0 then raise exception 'Promo migration mismatch';end if;
 execute n;
end $m$;
notify pgrst,'reload schema';