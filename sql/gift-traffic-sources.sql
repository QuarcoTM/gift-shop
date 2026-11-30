alter table public.gift_visit_events add column traffic_source text not null default 'unknown' check(traffic_source in ('direct','facebook','instagram','google','bing','tiktok','pinterest','youtube','email','other','unknown'));
grant insert(traffic_source) on public.gift_visit_events to anon;
grant select(traffic_source) on public.gift_visit_events to authenticated;
create view public.gift_source_analytics with (security_invoker=true) as
select visit_date as day, traffic_source, count(*) as unique_sessions, sum(pageviews)::bigint as pageviews
from (
 select visit_date,session_id,(array_agg(traffic_source order by created_at,id))[1] as traffic_source,count(*) as pageviews
 from public.gift_visit_events group by visit_date,session_id
) s group by visit_date,traffic_source;
revoke all on public.gift_source_analytics from public,anon,authenticated;
grant select on public.gift_source_analytics to authenticated;
notify pgrst,'reload schema';