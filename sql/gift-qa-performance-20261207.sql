-- Add covering indexes and preserve the original OR semantics of public/admin SELECT policies.
create index if not exists component_reservations_component_idx on gift_private.component_reservations(component_id);
create index if not exists gift_promo_codes_category_idx on public.gift_promo_codes(category_id);
create index if not exists gift_recipes_component_idx on public.gift_recipes(component_id);
create index if not exists gift_supply_receipts_component_idx on public.gift_supply_receipts(component_id);

alter policy gift_categories_public_select on public.gift_categories to anon;
alter policy gift_categories_admin_select on public.gift_categories to authenticated using (is_active = true or (select gift_private.is_gift_admin()));
alter policy gift_products_public_select on public.gift_products to anon;
alter policy gift_products_admin_select on public.gift_products to authenticated using ((select gift_private.is_gift_admin()) or (is_published = true and exists (select 1 from public.gift_categories c where c.id = gift_products.category_id and c.is_active = true)));
alter policy gift_product_images_public_select on public.gift_product_images to anon;
alter policy gift_product_images_admin_select on public.gift_product_images to authenticated using ((select gift_private.is_gift_admin()) or exists (select 1 from public.gift_products p where p.id = gift_product_images.product_id and p.is_published = true));
