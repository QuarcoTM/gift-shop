alter table public.gift_shop_settings add column facebook_url text not null default '' check(length(facebook_url)<=300 and (facebook_url='' or facebook_url ~ '^https://(www\.|m\.)?facebook\.com/[A-Za-z0-9._/%?=&-]+$'));
alter table public.gift_shop_settings add column instagram_url text not null default '' check(length(instagram_url)<=300 and (instagram_url='' or instagram_url ~ '^https://(www\.)?instagram\.com/[A-Za-z0-9._/%?=&-]+$'));
alter table public.gift_shop_settings add column tiktok_url text not null default '' check(length(tiktok_url)<=300 and (tiktok_url='' or tiktok_url ~ '^https://(www\.)?tiktok\.com/@[A-Za-z0-9._-]+/?$'));
grant select(facebook_url,instagram_url,tiktok_url) on public.gift_shop_settings to anon,authenticated;
grant update(facebook_url,instagram_url,tiktok_url) on public.gift_shop_settings to authenticated;
notify pgrst,'reload schema';