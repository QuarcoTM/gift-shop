alter table public.gift_components alter column unit_cost type numeric(16,8);
alter table public.gift_supply_receipts alter column unit_cost type numeric(18,8);
alter table public.gift_supply_receipts add column total_cost_eur numeric(18,2) check(total_cost_eur>=0);
update public.gift_supply_receipts set total_cost_eur=round(units*unit_cost,2) where total_cost_eur is null;
alter table public.gift_supply_receipts alter column total_cost_eur set not null;
create function public.gift_receive_component_total(p_id uuid,p_component uuid,p_supplier text,p_units integer,p_total numeric,p_day date,p_note text) returns void language plpgsql security definer set search_path='' as $$
declare c public.gift_components%rowtype;
begin
 if not gift_private.is_gift_admin() then raise exception 'Нямаш достъп.' using errcode='42501';end if;
 if p_id is null or p_units is null or p_units<1 or p_units>1000000 or p_total is null or p_total<0 or p_total>9999999999999999 or p_total<>round(p_total,2) or p_day is null or p_day>(now() at time zone 'Europe/Sofia')::date then raise exception 'Невалидна доставка.';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_id::text,0));
 if exists(select 1 from public.gift_supply_receipts where id=p_id) then return;end if;
 select * into c from public.gift_components where id=p_component for update;
 if not found then raise exception 'Компонентът липсва.';end if;
 insert into public.gift_supply_receipts(id,component_id,component_name,supplier_name,units,unit_cost,total_cost_eur,received_on,note) values(p_id,c.id,c.name,btrim(p_supplier),p_units,round(p_total/p_units,8),p_total,p_day,coalesce(p_note,''));
 update public.gift_components set units=c.units+p_units,unit_cost=round((c.units*c.unit_cost+p_total)/(c.units+p_units),8),supplier_name=btrim(p_supplier) where id=c.id;
end $$;
revoke all on function public.gift_receive_component_total(uuid,uuid,text,integer,numeric,date,text) from public,anon,authenticated;
grant execute on function public.gift_receive_component_total(uuid,uuid,text,integer,numeric,date,text) to authenticated;
create or replace function public.gift_receive_component(p_id uuid,p_component uuid,p_supplier text,p_units integer,p_cost numeric,p_day date,p_note text) returns void language plpgsql security definer set search_path='' as $$
begin
 if not gift_private.is_gift_admin() then raise exception 'Нямаш достъп.' using errcode='42501';end if;
 if p_cost is null or p_cost<0 or p_cost<>round(p_cost,2) then raise exception 'Невалидна цена.';end if;
 perform public.gift_receive_component_total(p_id,p_component,p_supplier,p_units,round(p_units*p_cost,2),p_day,p_note);
end $$;
notify pgrst,'reload schema';