create table public.gift_health_checks(id bigint generated always as identity primary key, checked_at timestamptz not null default now(), target text not null, request_id bigint unique not null, status_code integer, ok boolean, completed_at timestamptz);
create table public.gift_client_errors(day date not null, area text not null, kind text not null, occurrences integer not null default 1, last_seen timestamptz not null default now(), primary key(day,area,kind));
alter table public.gift_health_checks enable row level security;
alter table public.gift_client_errors enable row level security;
revoke all on public.gift_health_checks,public.gift_client_errors from public,anon,authenticated;
grant select on public.gift_health_checks,public.gift_client_errors to authenticated;
create policy gift_health_admin on public.gift_health_checks for select to authenticated using ((select gift_private.is_gift_admin()));
create policy gift_errors_admin on public.gift_client_errors for select to authenticated using ((select gift_private.is_gift_admin()));
-- Only fixed event categories, no URLs, tokens, names, stack traces, IP or other visitor data.
create function public.gift_report_client_error(p_area text,p_kind text) returns void language plpgsql security definer set search_path='' as $$
begin
 if p_area not in ('store','admin','order') or p_kind not in ('script','network','resource','promise') then return;end if;
 insert into public.gift_client_errors(day,area,kind) values((now() at time zone 'Europe/Sofia')::date,p_area,p_kind)
 on conflict(day,area,kind) do update set occurrences=gift_client_errors.occurrences+1,last_seen=now()
 where gift_client_errors.last_seen<now()-interval '10 seconds';
end $$;
revoke all on function public.gift_report_client_error(text,text) from public,anon,authenticated;
grant execute on function public.gift_report_client_error(text,text) to anon,authenticated;
create function gift_private.health_tick() returns void language plpgsql security definer set search_path='' as $$
begin
 update public.gift_health_checks c set status_code=r.status_code,ok=coalesce(r.status_code between 200 and 299 and not coalesce(r.timed_out,false),false),completed_at=now()
 from net._http_response r where c.request_id=r.id and c.completed_at is null;
 update public.gift_health_checks set ok=false,completed_at=now() where completed_at is null and checked_at<now()-interval '2 minutes';
 insert into public.gift_health_checks(target,request_id) values
 ('store',net.http_get(url:='https://quarcotm.github.io/gift-shop/',timeout_milliseconds:=15000)),
 ('admin',net.http_get(url:='https://quarcotm.github.io/gift-shop/admin/',timeout_milliseconds:=15000));
 delete from public.gift_health_checks where checked_at<now()-interval '30 days';
 delete from public.gift_client_errors where day<current_date-30;
end $$;
revoke all on function gift_private.health_tick() from public,anon,authenticated;
select cron.schedule('gift-health-monitor','*/5 * * * *','select gift_private.health_tick()');
select gift_private.health_tick();
notify pgrst,'reload schema';