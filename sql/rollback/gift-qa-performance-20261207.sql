-- Restore the exact previous SELECT policy predicates and roles.
alter policy gift_categories_public_select on public.gift_categories to anon, authenticated;
alter policy gift_categories_admin_select on public.gift_categories to authenticated using ((select gift_private.is_gift_admin()));
alter policy gift_products_public_select on public.gift_products to anon, authenticated;
alter policy gift_products_admin_select on public.gift_products to authenticated using ((select gift_private.is_gift_admin()));
alter policy gift_product_images_public_select on public.gift_product_images to anon, authenticated;
alter policy gift_product_images_admin_select on public.gift_product_images to authenticated using ((select gift_private.is_gift_admin()));
drop index if exists gift_private.component_reservations_component_idx;
drop index if exists public.gift_promo_codes_category_idx;
drop index if exists public.gift_recipes_component_idx;
drop index if exists public.gift_supply_receipts_component_idx;
