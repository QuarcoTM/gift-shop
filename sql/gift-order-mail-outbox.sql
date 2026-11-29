create table gift_private.mail_events (
 id bigint generated always as identity primary key,
 order_id uuid not null references public.gift_orders(id),
 kind text not null check(kind in ('new_order','shipped')),
 created_at timestamptz not null default now(), next_attempt_at timestamptz not null default now(),
 attempts integer not null default 0, lease uuid, sent_at timestamptz,
 unique(order_id,kind)
);
alter table gift_private.mail_events enable row level security;
revoke all on gift_private.mail_events from public,anon,authenticated;
create function gift_private.queue_order_email() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='INSERT' then
 insert into gift_private.mail_events(order_id,kind) values(new.id,'new_order') on conflict do nothing;
 elsif new.status='shipped' and old.status is distinct from new.status and new.waybill_number is not null then
 insert into gift_private.mail_events(order_id,kind) values(new.id,'shipped') on conflict do nothing;
 end if;
 return null;
end $$;
revoke all on function gift_private.queue_order_email() from public,anon,authenticated;
create trigger gift_queue_order_email after insert or update of status on public.gift_orders for each row execute function gift_private.queue_order_email();
do $$ begin
 if not exists(select 1 from vault.secrets where name='gift_mail_worker_token') then
 perform vault.create_secret(replace(gen_random_uuid()::text||gen_random_uuid()::text,'-',''),'gift_mail_worker_token','Private mail worker authentication');
 end if;
end $$;
create function public.gift_claim_mail_event(p_token text) returns jsonb language plpgsql security definer set search_path='' as $$
declare ev gift_private.mail_events%rowtype; o public.gift_orders%rowtype; recipient text;
begin
 if not exists(select 1 from vault.decrypted_secrets where name='gift_mail_worker_token' and decrypted_secret=p_token) then
 raise exception 'Invalid worker authentication' using errcode='42501'; end if;
 select * into ev from gift_private.mail_events where sent_at is null and attempts<10 and next_attempt_at<=now() order by id limit 1 for update skip locked;
 if not found then return null; end if;
 select * into o from public.gift_orders where id=ev.order_id;
 if ev.kind='new_order' then
 select u.email into recipient from public.gift_admins a join auth.users u on u.id=a.user_id where a.is_active and u.email_confirmed_at is not null order by a.created_at limit 1;
 else recipient:=o.customer_email; end if;
 update gift_private.mail_events set attempts=attempts+1,next_attempt_at=now()+interval '10 minutes',lease=gen_random_uuid() where id=ev.id returning * into ev;
 return jsonb_build_object('id',ev.id,'lease',ev.lease,'kind',ev.kind,'recipient',recipient,'order_number',o.order_number,
 'status',o.status,'subtotal_eur',o.subtotal_eur,'courier',o.delivery_courier,'waybill',o.waybill_number,'request_key',case when ev.kind='shipped' then o.request_key else null end);
end $$;
revoke all on function public.gift_claim_mail_event(text) from public,anon,authenticated;
grant execute on function public.gift_claim_mail_event(text) to service_role;
create function public.gift_finish_mail_event(p_id bigint,p_lease uuid,p_sent boolean) returns void language sql security definer set search_path='' as $$
 update gift_private.mail_events set sent_at=case when p_sent then now() else null end,lease=null where id=p_id and lease=p_lease and sent_at is null
$$;
revoke all on function public.gift_finish_mail_event(bigint,uuid,boolean) from public,anon,authenticated;
grant execute on function public.gift_finish_mail_event(bigint,uuid,boolean) to service_role;
create view public.gift_mail_status with (security_invoker=false) as
 select kind,count(*) filter(where sent_at is null and attempts<10) as pending,
 count(*) filter(where sent_at is null and attempts>=10) as failed,count(*) filter(where sent_at is not null) as sent
 from gift_private.mail_events where gift_private.is_gift_admin() group by kind;
revoke all on public.gift_mail_status from public,anon,authenticated;
grant select on public.gift_mail_status to authenticated;
notify pgrst,'reload schema';