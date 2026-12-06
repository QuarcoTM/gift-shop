-- Test-only schema snapshot: public structure, constraints and business functions inspected on 2026-12-06.
-- NO production data, credentials or connections. Run only on a disposable PostgreSQL instance.
CREATE SCHEMA auth;
CREATE SCHEMA gift_private;
CREATE TABLE auth.users(id uuid PRIMARY KEY);
CREATE TABLE auth.mfa_factors(user_id uuid,status text);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$SELECT coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
CREATE SEQUENCE public.gift_order_number_seq;
SET check_function_bodies=false;
CREATE TABLE gift_private.component_reservations (
 "item_id" uuid NOT NULL,
 "component_id" uuid NOT NULL,
 "units" integer NOT NULL
);
CREATE TABLE gift_private.mail_events (
 "id" bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
 "order_id" uuid NOT NULL,
 "kind" text NOT NULL,
 "created_at" timestamp with time zone DEFAULT now() NOT NULL,
 "next_attempt_at" timestamp with time zone DEFAULT now() NOT NULL,
 "attempts" integer DEFAULT 0 NOT NULL,
 "lease" uuid,
 "sent_at" timestamp with time zone
);
CREATE TABLE public.gift_admins (
 "user_id" uuid NOT NULL,
 "is_active" boolean DEFAULT true NOT NULL,
 "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE public.gift_categories (
 "id" uuid DEFAULT gen_random_uuid() NOT NULL,
 "name" text NOT NULL,
 "slug" text NOT NULL,
 "description" text,
 "sort_order" integer DEFAULT 0 NOT NULL,
 "is_active" boolean DEFAULT true NOT NULL,
 "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE public.gift_components (
 "id" uuid DEFAULT gen_random_uuid() NOT NULL,
 "name" text NOT NULL,
 "units" integer DEFAULT 0 NOT NULL,
 "unit_cost" numeric(16,8) DEFAULT 0 NOT NULL,
 "min_units" integer DEFAULT 0 NOT NULL,
 "supplier_name" text,
 "supplier_url" text
);
CREATE TABLE public.gift_expenses (
 "id" uuid DEFAULT gen_random_uuid() NOT NULL,
 "spent_on" date NOT NULL,
 "category" text NOT NULL,
 "description" text NOT NULL,
 "amount_eur" numeric(12,2) NOT NULL,
 "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE public.gift_order_items (
 "id" uuid DEFAULT gen_random_uuid() NOT NULL,
 "order_id" uuid NOT NULL,
 "product_id" uuid,
 "product_name" text NOT NULL,
 "quantity" integer NOT NULL,
 "unit_price_eur" numeric(10,2) NOT NULL,
 "created_at" timestamp with time zone DEFAULT now() NOT NULL,
 "unit_cost_snapshot_eur" numeric(12,2),
 "sku_snapshot" text,
 "assembly_snapshot" jsonb
);
CREATE TABLE public.gift_orders (
 "id" uuid DEFAULT gen_random_uuid() NOT NULL,
 "customer_name" text NOT NULL,
 "customer_email" text,
 "customer_phone" text NOT NULL,
 "delivery_method" text,
 "delivery_city" text,
 "delivery_address" text,
 "customer_note" text,
 "status" text DEFAULT 'pending'::text NOT NULL,
 "subtotal_eur" numeric(10,2) DEFAULT 0 NOT NULL,
 "shipping_eur" numeric(10,2) DEFAULT 0 NOT NULL,
 "total_eur" numeric(10,2) DEFAULT 0 NOT NULL,
 "created_at" timestamp with time zone DEFAULT now() NOT NULL,
 "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
 "order_number" bigint DEFAULT nextval('gift_order_number_seq'::regclass) NOT NULL,
 "request_key" uuid,
 "delivery_courier" text,
 "payment_method" text DEFAULT 'cod'::text NOT NULL,
 "shipping_quote_pending" boolean DEFAULT true NOT NULL,
 "withdrawal_requested_at" timestamp with time zone,
 "withdrawal_note" text,
 "delivered_at" timestamp with time zone,
 "receipt_email_sent_at" timestamp with time zone,
 "receipt_email_attempted_at" timestamp with time zone,
 "withdrawal_ack_email_sent_at" timestamp with time zone,
 "link_email_last_sent_at" timestamp with time zone,
 "waybill_number" text,
 "customer_shipping_confirmed_at" timestamp with time zone,
 "return_in_transit_at" timestamp with time zone,
 "return_received_at" timestamp with time zone,
 "return_stock_restored_at" timestamp with time zone,
 "return_refunded_at" timestamp with time zone,
 "promo_code" text,
 "promo_percent" smallint,
 "promo_discount_eur" numeric(12,2) DEFAULT 0 NOT NULL
);
CREATE TABLE public.gift_products (
 "id" uuid DEFAULT gen_random_uuid() NOT NULL,
 "category_id" uuid,
 "name" text NOT NULL,
 "slug" text NOT NULL,
 "description" text,
 "price_eur" numeric(10,2) NOT NULL,
 "compare_at_price_eur" numeric(10,2),
 "stock_quantity" integer DEFAULT 0 NOT NULL,
 "is_published" boolean DEFAULT false NOT NULL,
 "created_at" timestamp with time zone DEFAULT now() NOT NULL,
 "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
 "contents" text DEFAULT ''::text NOT NULL,
 "featured_slot" smallint,
 "packed_photo" text,
 "sku" text DEFAULT ('ZU-'::text || upper(replace((gen_random_uuid())::text, '-'::text, ''::text))) NOT NULL,
 "promo_until" date,
 "weight_kg" numeric(8,3),
 "packed_length_cm" numeric(8,2),
 "packed_width_cm" numeric(8,2),
 "packed_height_cm" numeric(8,2),
 "extra_category_ids" uuid[] DEFAULT '{}'::uuid[] NOT NULL
);
CREATE TABLE public.gift_promo_codes (
 "id" uuid DEFAULT gen_random_uuid() NOT NULL,
 "code" text NOT NULL,
 "percent_off" smallint,
 "valid_until" date,
 "is_active" boolean DEFAULT true NOT NULL,
 "valid_from" date,
 "min_subtotal_eur" numeric(12,2) DEFAULT 0 NOT NULL,
 "max_uses" integer,
 "amount_off_eur" numeric(12,2),
 "category_id" uuid
);
CREATE TABLE public.gift_recipes (
 "product_id" uuid NOT NULL,
 "component_id" uuid NOT NULL,
 "units" integer NOT NULL
);
CREATE TABLE public.gift_shop_settings (
 "id" text DEFAULT 'main'::text NOT NULL,
 "active_campaign" text DEFAULT 'christmas'::text NOT NULL,
 "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
 "checkout_enabled" boolean DEFAULT false NOT NULL,
 "contact_email" text DEFAULT ''::text NOT NULL,
 "facebook_url" text DEFAULT ''::text NOT NULL,
 "instagram_url" text DEFAULT ''::text NOT NULL,
 "tiktok_url" text DEFAULT ''::text NOT NULL
);
CREATE TABLE public.gift_stock_movements (
 "id" bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
 "created_at" timestamp with time zone DEFAULT now() NOT NULL,
 "entity_type" text NOT NULL,
 "entity_id" uuid NOT NULL,
 "entity_name" text NOT NULL,
 "old_units" integer NOT NULL,
 "new_units" integer NOT NULL,
 "delta" integer GENERATED ALWAYS AS ((new_units - old_units)) STORED,
 "old_cost" numeric,
 "new_cost" numeric,
 "actor" uuid
);
CREATE TABLE public.gift_supply_receipts (
 "id" uuid DEFAULT gen_random_uuid() NOT NULL,
 "component_id" uuid NOT NULL,
 "component_name" text NOT NULL,
 "supplier_name" text NOT NULL,
 "units" integer NOT NULL,
 "unit_cost" numeric(18,8) NOT NULL,
 "received_on" date NOT NULL,
 "created_at" timestamp with time zone DEFAULT now() NOT NULL,
 "note" text DEFAULT ''::text NOT NULL,
 "total_cost_eur" numeric(18,2) NOT NULL
);
ALTER TABLE gift_private.component_reservations ADD CONSTRAINT "component_reservations_pkey" PRIMARY KEY (item_id, component_id);
ALTER TABLE gift_private.mail_events ADD CONSTRAINT "mail_events_kind_check" CHECK (kind = ANY (ARRAY['new_order'::text, 'shipped'::text]));
ALTER TABLE gift_private.mail_events ADD CONSTRAINT "mail_events_order_id_kind_key" UNIQUE (order_id, kind);
ALTER TABLE gift_private.mail_events ADD CONSTRAINT "mail_events_pkey" PRIMARY KEY (id);
ALTER TABLE public.gift_admins ADD CONSTRAINT "gift_admins_pkey" PRIMARY KEY (user_id);
ALTER TABLE public.gift_categories ADD CONSTRAINT "gift_categories_pkey" PRIMARY KEY (id);
ALTER TABLE public.gift_categories ADD CONSTRAINT "gift_categories_slug_key" UNIQUE (slug);
ALTER TABLE public.gift_components ADD CONSTRAINT "gift_components_min_units_check" CHECK (min_units >= 0);
ALTER TABLE public.gift_components ADD CONSTRAINT "gift_components_name_check" CHECK (length(TRIM(BOTH FROM name)) >= 1 AND length(TRIM(BOTH FROM name)) <= 120);
ALTER TABLE public.gift_components ADD CONSTRAINT "gift_components_name_key" UNIQUE (name);
ALTER TABLE public.gift_components ADD CONSTRAINT "gift_components_pkey" PRIMARY KEY (id);
ALTER TABLE public.gift_components ADD CONSTRAINT "gift_components_supplier_name_check" CHECK (length(supplier_name) <= 180);
ALTER TABLE public.gift_components ADD CONSTRAINT "gift_components_supplier_url_check" CHECK (length(supplier_url) <= 1000 AND supplier_url ~ '^https?://'::text);
ALTER TABLE public.gift_components ADD CONSTRAINT "gift_components_unit_cost_check" CHECK (unit_cost >= 0::numeric);
ALTER TABLE public.gift_components ADD CONSTRAINT "gift_components_units_check" CHECK (units >= 0);
ALTER TABLE public.gift_expenses ADD CONSTRAINT "gift_expenses_amount_eur_check" CHECK (amount_eur > 0::numeric);
ALTER TABLE public.gift_expenses ADD CONSTRAINT "gift_expenses_category_check" CHECK (length(category) >= 1 AND length(category) <= 100);
ALTER TABLE public.gift_expenses ADD CONSTRAINT "gift_expenses_description_check" CHECK (length(description) >= 1 AND length(description) <= 500);
ALTER TABLE public.gift_expenses ADD CONSTRAINT "gift_expenses_pkey" PRIMARY KEY (id);
ALTER TABLE public.gift_order_items ADD CONSTRAINT "gift_order_items_pkey" PRIMARY KEY (id);
ALTER TABLE public.gift_order_items ADD CONSTRAINT "gift_order_items_quantity_check" CHECK (quantity > 0);
ALTER TABLE public.gift_order_items ADD CONSTRAINT "gift_order_items_unit_price_eur_check" CHECK (unit_price_eur >= 0::numeric);
ALTER TABLE public.gift_orders ADD CONSTRAINT "gift_orders_pkey" PRIMARY KEY (id);
ALTER TABLE public.gift_orders ADD CONSTRAINT "gift_orders_shipping_eur_check" CHECK (shipping_eur >= 0::numeric);
ALTER TABLE public.gift_orders ADD CONSTRAINT "gift_orders_status_check" CHECK (status = ANY (ARRAY['pending'::text, 'confirmed'::text, 'preparing'::text, 'shipped'::text, 'delivered'::text, 'cancelled'::text]));
ALTER TABLE public.gift_orders ADD CONSTRAINT "gift_orders_subtotal_eur_check" CHECK (subtotal_eur >= 0::numeric);
ALTER TABLE public.gift_orders ADD CONSTRAINT "gift_orders_total_eur_check" CHECK (total_eur >= 0::numeric);
ALTER TABLE public.gift_orders ADD CONSTRAINT "gift_orders_withdrawal_note_length" CHECK (withdrawal_note IS NULL OR length(withdrawal_note) <= 600);
ALTER TABLE public.gift_orders ADD CONSTRAINT "gift_return_refunded_requires_receipt" CHECK (return_refunded_at IS NULL OR return_received_at IS NOT NULL);
ALTER TABLE public.gift_orders ADD CONSTRAINT "gift_return_restored_requires_receipt" CHECK (return_stock_restored_at IS NULL OR return_received_at IS NOT NULL);
ALTER TABLE public.gift_orders ADD CONSTRAINT "gift_waybill_number_length" CHECK (waybill_number IS NULL OR char_length(waybill_number) >= 5 AND char_length(waybill_number) <= 80 AND waybill_number !~ '[[:cntrl:]]'::text);
ALTER TABLE public.gift_products ADD CONSTRAINT "gift_compare_price_check" CHECK (compare_at_price_eur IS NULL OR compare_at_price_eur > price_eur);
ALTER TABLE public.gift_products ADD CONSTRAINT "gift_products_compare_at_price_eur_check" CHECK (compare_at_price_eur IS NULL OR compare_at_price_eur >= 0::numeric);
ALTER TABLE public.gift_products ADD CONSTRAINT "gift_products_contents_check" CHECK (length(contents) <= 2000);
ALTER TABLE public.gift_products ADD CONSTRAINT "gift_products_featured_slot_check" CHECK (featured_slot >= 1 AND featured_slot <= 4);
ALTER TABLE public.gift_products ADD CONSTRAINT "gift_products_packed_height_cm_check" CHECK (packed_height_cm > 0::numeric AND packed_height_cm <= 300::numeric);
ALTER TABLE public.gift_products ADD CONSTRAINT "gift_products_packed_length_cm_check" CHECK (packed_length_cm > 0::numeric AND packed_length_cm <= 300::numeric);
ALTER TABLE public.gift_products ADD CONSTRAINT "gift_products_packed_photo_check" CHECK (packed_photo IS NULL OR packed_photo ~ '^https://'::text);
ALTER TABLE public.gift_products ADD CONSTRAINT "gift_products_packed_width_cm_check" CHECK (packed_width_cm > 0::numeric AND packed_width_cm <= 300::numeric);
ALTER TABLE public.gift_products ADD CONSTRAINT "gift_products_pkey" PRIMARY KEY (id);
ALTER TABLE public.gift_products ADD CONSTRAINT "gift_products_price_eur_check" CHECK (price_eur >= 0::numeric);
ALTER TABLE public.gift_products ADD CONSTRAINT "gift_products_slug_key" UNIQUE (slug);
ALTER TABLE public.gift_products ADD CONSTRAINT "gift_products_stock_quantity_check" CHECK (stock_quantity >= 0);
ALTER TABLE public.gift_products ADD CONSTRAINT "gift_products_weight_kg_check" CHECK (weight_kg > 0::numeric AND weight_kg <= 100::numeric);
ALTER TABLE public.gift_products ADD CONSTRAINT "gift_sku_format" CHECK (sku ~ '^[A-Za-z0-9_-]{1,48}$'::text);
ALTER TABLE public.gift_promo_codes ADD CONSTRAINT "gift_promo_codes_amount_off_eur_check" CHECK (amount_off_eur > 0::numeric);
ALTER TABLE public.gift_promo_codes ADD CONSTRAINT "gift_promo_codes_code_check" CHECK (char_length(code) >= 1 AND char_length(code) <= 40 AND code = btrim(code) AND code !~ '[[:cntrl:]]'::text);
ALTER TABLE public.gift_promo_codes ADD CONSTRAINT "gift_promo_codes_max_uses_check" CHECK (max_uses > 0);
ALTER TABLE public.gift_promo_codes ADD CONSTRAINT "gift_promo_codes_min_subtotal_eur_check" CHECK (min_subtotal_eur >= 0::numeric);
ALTER TABLE public.gift_promo_codes ADD CONSTRAINT "gift_promo_codes_percent_off_check" CHECK (percent_off >= 1 AND percent_off <= 100);
ALTER TABLE public.gift_promo_codes ADD CONSTRAINT "gift_promo_codes_pkey" PRIMARY KEY (id);
ALTER TABLE public.gift_promo_codes ADD CONSTRAINT "gift_promo_dates" CHECK (valid_from IS NULL OR valid_until IS NULL OR valid_from <= valid_until);
ALTER TABLE public.gift_promo_codes ADD CONSTRAINT "gift_promo_exactly_one_discount" CHECK ((percent_off IS NULL) <> (amount_off_eur IS NULL));
ALTER TABLE public.gift_recipes ADD CONSTRAINT "gift_recipes_pkey" PRIMARY KEY (product_id, component_id);
ALTER TABLE public.gift_recipes ADD CONSTRAINT "gift_recipes_units_check" CHECK (units >= 1 AND units <= 10000);
ALTER TABLE public.gift_shop_settings ADD CONSTRAINT "gift_shop_settings_active_campaign_check" CHECK (active_campaign = ANY (ARRAY['christmas'::text, 'new_year'::text, 'easter'::text, 'valentine'::text, 'womens_day'::text, 'martenitsa'::text, 'everyday'::text]));
ALTER TABLE public.gift_shop_settings ADD CONSTRAINT "gift_shop_settings_contact_email_check" CHECK (contact_email = ''::text OR contact_email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'::text);
ALTER TABLE public.gift_shop_settings ADD CONSTRAINT "gift_shop_settings_facebook_url_check" CHECK (length(facebook_url) <= 300 AND (facebook_url = ''::text OR facebook_url ~ '^https://(www\.|m\.)?facebook\.com/[A-Za-z0-9._/%?=&-]+$'::text));
ALTER TABLE public.gift_shop_settings ADD CONSTRAINT "gift_shop_settings_id_check" CHECK (id = 'main'::text);
ALTER TABLE public.gift_shop_settings ADD CONSTRAINT "gift_shop_settings_instagram_url_check" CHECK (length(instagram_url) <= 300 AND (instagram_url = ''::text OR instagram_url ~ '^https://(www\.)?instagram\.com/[A-Za-z0-9._/%?=&-]+$'::text));
ALTER TABLE public.gift_shop_settings ADD CONSTRAINT "gift_shop_settings_pkey" PRIMARY KEY (id);
ALTER TABLE public.gift_shop_settings ADD CONSTRAINT "gift_shop_settings_tiktok_url_check" CHECK (length(tiktok_url) <= 300 AND (tiktok_url = ''::text OR tiktok_url ~ '^https://(www\.)?tiktok\.com/@[A-Za-z0-9._-]+/?$'::text));
ALTER TABLE public.gift_stock_movements ADD CONSTRAINT "gift_stock_movements_pkey" PRIMARY KEY (id);
ALTER TABLE public.gift_supply_receipts ADD CONSTRAINT "gift_supply_receipts_note_check" CHECK (length(note) <= 1000);
ALTER TABLE public.gift_supply_receipts ADD CONSTRAINT "gift_supply_receipts_pkey" PRIMARY KEY (id);
ALTER TABLE public.gift_supply_receipts ADD CONSTRAINT "gift_supply_receipts_supplier_name_check" CHECK (length(supplier_name) >= 1 AND length(supplier_name) <= 180);
ALTER TABLE public.gift_supply_receipts ADD CONSTRAINT "gift_supply_receipts_total_cost_eur_check" CHECK (total_cost_eur >= 0::numeric);
ALTER TABLE public.gift_supply_receipts ADD CONSTRAINT "gift_supply_receipts_unit_cost_check" CHECK (unit_cost >= 0::numeric);
ALTER TABLE public.gift_supply_receipts ADD CONSTRAINT "gift_supply_receipts_units_check" CHECK (units > 0 AND units <= 1000000);
ALTER TABLE gift_private.component_reservations ADD CONSTRAINT "component_reservations_component_id_fkey" FOREIGN KEY (component_id) REFERENCES gift_components(id);
ALTER TABLE gift_private.component_reservations ADD CONSTRAINT "component_reservations_item_id_fkey" FOREIGN KEY (item_id) REFERENCES gift_order_items(id);
ALTER TABLE gift_private.mail_events ADD CONSTRAINT "mail_events_order_id_fkey" FOREIGN KEY (order_id) REFERENCES gift_orders(id);
ALTER TABLE public.gift_admins ADD CONSTRAINT "gift_admins_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.gift_order_items ADD CONSTRAINT "gift_order_items_order_id_fkey" FOREIGN KEY (order_id) REFERENCES gift_orders(id) ON DELETE CASCADE;
ALTER TABLE public.gift_order_items ADD CONSTRAINT "gift_order_items_product_id_fkey" FOREIGN KEY (product_id) REFERENCES gift_products(id) ON DELETE SET NULL;
ALTER TABLE public.gift_products ADD CONSTRAINT "gift_products_category_id_fkey" FOREIGN KEY (category_id) REFERENCES gift_categories(id) ON DELETE SET NULL;
ALTER TABLE public.gift_promo_codes ADD CONSTRAINT "gift_promo_codes_category_id_fkey" FOREIGN KEY (category_id) REFERENCES gift_categories(id);
ALTER TABLE public.gift_recipes ADD CONSTRAINT "gift_recipes_component_id_fkey" FOREIGN KEY (component_id) REFERENCES gift_components(id);
ALTER TABLE public.gift_recipes ADD CONSTRAINT "gift_recipes_product_id_fkey" FOREIGN KEY (product_id) REFERENCES gift_products(id) ON DELETE CASCADE;
ALTER TABLE public.gift_supply_receipts ADD CONSTRAINT "gift_supply_receipts_component_id_fkey" FOREIGN KEY (component_id) REFERENCES gift_components(id);
CREATE UNIQUE INDEX gift_orders_request_key_uniq ON public.gift_orders USING btree (request_key);
CREATE UNIQUE INDEX gift_featured_slot ON public.gift_products USING btree (featured_slot) WHERE (featured_slot IS NOT NULL);
CREATE UNIQUE INDEX gift_promo_codes_name ON public.gift_promo_codes USING btree (lower(code));
CREATE INDEX gift_products_published_idx ON public.gift_products USING btree (is_published);
CREATE UNIQUE INDEX gift_orders_order_number_uniq ON public.gift_orders USING btree (order_number);
CREATE UNIQUE INDEX gift_sku_unique ON public.gift_products USING btree (lower(sku));
CREATE INDEX gift_orders_created_at_idx ON public.gift_orders USING btree (created_at DESC);
CREATE INDEX gift_orders_status_idx ON public.gift_orders USING btree (status);
CREATE INDEX gift_products_category_idx ON public.gift_products USING btree (category_id);
CREATE INDEX gift_order_items_order_idx ON public.gift_order_items USING btree (order_id);
CREATE INDEX gift_order_items_product_idx ON public.gift_order_items USING btree (product_id);
CREATE OR REPLACE FUNCTION gift_private.gift_restore_cancelled_stock()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if old.status='cancelled' and new.status<>'cancelled' then
    raise exception 'Отказана поръчка не може да бъде повторно активирана.';
  end if;
  if old.status<>'cancelled' and new.status='cancelled' then
    if old.status in ('shipped','delivered') then
      raise exception 'Изпратена поръчка не се анулира. Обработи заявка за връщане.';
    end if;
    update public.gift_products p
      set stock_quantity=p.stock_quantity+i.quantity,updated_at=pg_catalog.now()
      from public.gift_order_items i
      where i.order_id=new.id and p.id=i.product_id;
  end if;
  if old.status is distinct from new.status and new.status='delivered' and new.delivered_at is null then
     new.delivered_at=pg_catalog.now();
  end if;
  new.updated_at=pg_catalog.now();
  return new;
end $function$;
CREATE OR REPLACE FUNCTION gift_private.is_gift_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select exists (select 1 from public.gift_admins a
 where a.user_id=(select auth.uid()) and a.is_active
 and (coalesce(auth.jwt()->>'aal','')='aal2'
 or not exists(select 1 from auth.mfa_factors f where f.user_id=a.user_id and f.status='verified')))
$function$;
CREATE OR REPLACE FUNCTION gift_private.log_stock_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
end $function$;
CREATE OR REPLACE FUNCTION gift_private.queue_order_email()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if tg_op='INSERT' then
 insert into gift_private.mail_events(order_id,kind) values(new.id,'new_order') on conflict do nothing;
 elsif new.status='shipped' and old.status is distinct from new.status and new.waybill_number is not null then
 insert into gift_private.mail_events(order_id,kind) values(new.id,'shipped') on conflict do nothing;
 end if;
 return null;
end $function$;
CREATE OR REPLACE FUNCTION gift_private.reserve_parts()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare part record;
begin
  perform 1 from public.gift_products where id=new.product_id for update;
  for part in select component_id,units*new.quantity as needed from public.gift_recipes where product_id=new.product_id order by component_id loop
    update public.gift_components set units=units-part.needed where id=part.component_id and units>=part.needed;
    if not found then raise exception 'Наличността на комплекта се промени. Обнови количката.'; end if;
    insert into gift_private.component_reservations values(new.id,part.component_id,part.needed);
  end loop;
  return new;
end $function$;
CREATE OR REPLACE FUNCTION gift_private.restore_parts()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare part record;
begin
  if (new.status='cancelled' and old.status<>'cancelled') or
     (new.return_stock_restored_at is not null and old.return_stock_restored_at is null) then
    for part in select r.component_id,sum(r.units)::integer as units from gift_private.component_reservations r
      join public.gift_order_items i on i.id=r.item_id where i.order_id=new.id group by r.component_id order by r.component_id loop
      update public.gift_components set units=units+part.units where id=part.component_id;
    end loop;
    delete from gift_private.component_reservations r using public.gift_order_items i where i.id=r.item_id and i.order_id=new.id;
  end if;
  return new;
end $function$;
CREATE OR REPLACE FUNCTION gift_private.snapshot_item_cost()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 select p.sku into new.sku_snapshot from public.gift_products p where p.id=new.product_id;
 perform c.id from public.gift_recipes r join public.gift_components c on c.id=r.component_id where r.product_id=new.product_id order by c.id for share of c;
 select round(sum(r.units*c.unit_cost),2),coalesce(jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,'units',r.units*new.quantity) order by c.name,c.id),'[]'::jsonb) into new.unit_cost_snapshot_eur,new.assembly_snapshot
 from public.gift_recipes r join public.gift_components c on c.id=r.component_id where r.product_id=new.product_id;
 return new;
end $function$;
CREATE OR REPLACE FUNCTION gift_private.validate_extra_categories()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if cardinality(new.extra_category_ids)>20 or exists(select 1 from unnest(new.extra_category_ids) x(id) where x.id is null or not exists(select 1 from public.gift_categories c where c.id=x.id)) then raise exception 'Невалидна допълнителна колекция.';end if;
 new.extra_category_ids:=array(select distinct x from unnest(new.extra_category_ids) x where x<>new.category_id);
 return new;
end $function$;
CREATE OR REPLACE FUNCTION gift_private.validate_promotion()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 if new.compare_at_price_eur is null then new.promo_until:=null;
 elsif new.promo_until is null then raise exception 'Въведи крайна дата на намалението.';
 elsif (tg_op='INSERT' or new.compare_at_price_eur is distinct from old.compare_at_price_eur or new.promo_until is distinct from old.promo_until or new.price_eur is distinct from old.price_eur) and
 (new.promo_until < (now() at time zone 'Europe/Sofia')::date or new.promo_until >= ((now() at time zone 'Europe/Sofia')::date + interval '1 month')::date)
 then raise exception 'Срокът на намалението трябва да е от днес до един месец.';
 end if;
 return new;
end $function$;
CREATE OR REPLACE FUNCTION public.gift_admin_order_action(p_order_id uuid, p_action text, p_expected_updated_at timestamp with time zone, p_shipping_eur numeric DEFAULT NULL::numeric, p_waybill_number text DEFAULT NULL::text, p_confirmed_with_customer boolean DEFAULT false, p_restore_stock boolean DEFAULT false)
 RETURNS gift_orders
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v public.gift_orders%rowtype;
  v_waybill text := btrim(coalesce(p_waybill_number, ''));
begin
  -- Do not trust the client UI or the existence of a session alone.
  if not gift_private.is_gift_admin() then
    raise exception 'Нямаш права да обработваш поръчки.' using errcode = '42501';
  end if;
  if p_order_id is null or p_action is null then
    raise exception 'Невалидно действие върху поръчката.';
  end if;
  select * into v from public.gift_orders where id=p_order_id for update;
  if not found then raise exception 'Поръчката не е намерена.'; end if;
  if p_expected_updated_at is null or v.updated_at is distinct from p_expected_updated_at then
    raise exception 'Поръчката е променена междувременно. Обнови я и опитай отново.';
  end if;

  case p_action
    when 'quote' then
      if v.status <> 'pending' then
        raise exception 'Цената за доставка се задава преди потвърждаване на поръчката.';
      end if;
      if p_shipping_eur is null or p_shipping_eur < 0 or p_shipping_eur > 500
         or p_shipping_eur <> pg_catalog.round(p_shipping_eur,2) then
        raise exception 'Въведи коректна цена за доставка в евро с до две цифри след запетаята.';
      end if;
      update public.gift_orders set
        shipping_eur=p_shipping_eur,shipping_quote_pending=false,
        total_eur=subtotal_eur+p_shipping_eur,updated_at=pg_catalog.clock_timestamp()
      where id=v.id returning * into v;

    when 'confirm' then
      if v.status <> 'pending' or v.shipping_quote_pending then
        raise exception 'Първо уточни цената на доставката при нова поръчка.';
      end if;
      if p_confirmed_with_customer is distinct from true then
        raise exception 'Потвърди, че клиентът е приел доставката и крайната сума.';
      end if;
      update public.gift_orders set
        status='confirmed',customer_shipping_confirmed_at=pg_catalog.clock_timestamp()
      where id=v.id returning * into v;

    when 'prepare' then
      if v.status <> 'confirmed' or v.customer_shipping_confirmed_at is null then
        raise exception 'Първо потвърди поръчката с клиента.';
      end if;
      update public.gift_orders set status='preparing'
      where id=v.id returning * into v;

    when 'ship' then
      if v.status <> 'preparing' then raise exception 'Поръчката трябва да е в подготовка.'; end if;
      if pg_catalog.length(v_waybill) not between 5 and 80 or v_waybill ~ '[[:cntrl:]]' then
        raise exception 'Въведи коректен номер на товарителница.';
      end if;
      update public.gift_orders set status='shipped',waybill_number=v_waybill
      where id=v.id returning * into v;

    when 'correct_waybill' then
      if v.status not in ('shipped','delivered') then
        raise exception 'Корекция на товарителница е възможна след изпращане.';
      end if;
      if pg_catalog.length(v_waybill) not between 5 and 80 or v_waybill ~ '[[:cntrl:]]' then
        raise exception 'Въведи коректен номер на товарителница.';
      end if;
      update public.gift_orders set waybill_number=v_waybill,
        updated_at=pg_catalog.clock_timestamp()
      where id=v.id returning * into v;

    when 'deliver' then
      if v.status <> 'shipped' then raise exception 'Пратката първо трябва да е изпратена.'; end if;
      update public.gift_orders set status='delivered'
      where id=v.id returning * into v;

    when 'cancel' then
      if v.status not in ('pending','confirmed','preparing') then
        raise exception 'Изпратена или вече отказана поръчка не може да бъде анулирана.';
      end if;
      -- The existing status trigger restores reserved stock exactly once.
      update public.gift_orders set status='cancelled'
      where id=v.id returning * into v;

    when 'return_transit' then
      if v.withdrawal_requested_at is null then
        raise exception 'Няма заявен отказ от клиента за тази поръчка.';
      end if;
      if v.return_in_transit_at is not null or v.return_received_at is not null then
        raise exception 'Връщането вече се обработва или е получено.';
      end if;
      update public.gift_orders set return_in_transit_at=pg_catalog.clock_timestamp(),
        updated_at=pg_catalog.clock_timestamp()
      where id=v.id returning * into v;

    when 'return_received' then
      if v.withdrawal_requested_at is null or v.return_received_at is not null then
        raise exception 'Няма нова заявка за връщане, която да отбележиш като получена.';
      end if;
      if v.status not in ('shipped','delivered') then
        raise exception 'Само изпратена поръчка може да се връща.';
      end if;
      if p_restore_stock is true then
        if exists (
          select 1 from public.gift_order_items i
          left join public.gift_products p on p.id=i.product_id
          where i.order_id=v.id and p.id is null
        ) then
          raise exception 'Част от продуктите са изтрити. Получи връщането без автоматично възстановяване на наличност.';
        end if;
        update public.gift_products p
        set stock_quantity=p.stock_quantity+i.quantity,updated_at=pg_catalog.clock_timestamp()
        from public.gift_order_items i
        where i.order_id=v.id and p.id=i.product_id;
      end if;
      update public.gift_orders set
        return_received_at=pg_catalog.clock_timestamp(),
        return_stock_restored_at=case when p_restore_stock is true
          then pg_catalog.clock_timestamp() else null end,
        updated_at=pg_catalog.clock_timestamp()
      where id=v.id returning * into v;

    when 'restore_stock' then
      if p_confirmed_with_customer is distinct from true then
        raise exception 'Потвърди, че продуктите са действително проверени и годни за продажба.';
      end if;
      if v.withdrawal_requested_at is null or v.return_received_at is null
         or v.return_stock_restored_at is not null then
        raise exception 'Наличността може да се възстанови само веднъж след получено връщане.';
      end if;
      if exists (
        select 1 from public.gift_order_items i
        left join public.gift_products p on p.id=i.product_id
        where i.order_id=v.id and p.id is null
      ) then
        raise exception 'Част от продуктите са изтрити. Възстанови наличността ръчно след проверка.';
      end if;
      update public.gift_products p
      set stock_quantity=p.stock_quantity+i.quantity,updated_at=pg_catalog.clock_timestamp()
      from public.gift_order_items i
      where i.order_id=v.id and p.id=i.product_id;
      update public.gift_orders set return_stock_restored_at=pg_catalog.clock_timestamp(),
        updated_at=pg_catalog.clock_timestamp()
      where id=v.id returning * into v;

    when 'return_refunded' then
      if p_confirmed_with_customer is distinct from true then
        raise exception 'Потвърди, че дължимата сума действително е възстановена на клиента.';
      end if;
      if v.withdrawal_requested_at is null or v.return_received_at is null
         or v.return_refunded_at is not null then
        raise exception 'Първо отбележи физически получената пратка; не отбелязвай повторно възстановяване на сума.';
      end if;
      -- This is a bookkeeping acknowledgment, not an actual bank transaction.
      update public.gift_orders set return_refunded_at=pg_catalog.clock_timestamp(),
        updated_at=pg_catalog.clock_timestamp()
      where id=v.id returning * into v;

    else
      raise exception 'Неподдържано действие върху поръчката.';
  end case;
  return v;
end
$function$;
CREATE OR REPLACE FUNCTION public.gift_lookup_promo(p_code text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select jsonb_build_object('code',p.code,'percent_off',p.percent_off,'amount_off_eur',p.amount_off_eur,'category_id',p.category_id,'min_subtotal_eur',p.min_subtotal_eur)
 from public.gift_promo_codes p where p.is_active and lower(p.code)=lower(btrim(p_code))
 and (p.valid_from is null or p.valid_from<=(now() at time zone 'Europe/Sofia')::date)
 and (p.valid_until is null or p.valid_until>=(now() at time zone 'Europe/Sofia')::date)
 and (p.category_id is null or exists(select 1 from public.gift_categories c where c.id=p.category_id and c.is_active))
 and (p.max_uses is null or (select count(*) from public.gift_orders o where lower(o.promo_code)=lower(p.code))<p.max_uses)
$function$;
CREATE OR REPLACE FUNCTION public.gift_receive_component(p_id uuid, p_component uuid, p_supplier text, p_units integer, p_cost numeric, p_day date, p_note text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if not gift_private.is_gift_admin() then raise exception 'Нямаш достъп.' using errcode='42501';end if;
 if p_cost is null or p_cost<0 or p_cost<>round(p_cost,2) then raise exception 'Невалидна цена.';end if;
 perform public.gift_receive_component_total(p_id,p_component,p_supplier,p_units,round(p_units*p_cost,2),p_day,p_note);
end $function$;
CREATE OR REPLACE FUNCTION public.gift_receive_component_total(p_id uuid, p_component uuid, p_supplier text, p_units integer, p_total numeric, p_day date, p_note text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
end $function$;
CREATE OR REPLACE FUNCTION public.gift_set_recipe(p_product uuid, p_parts jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if not gift_private.is_gift_admin() then raise exception 'Нямаш достъп.'; end if;
  perform 1 from public.gift_products where id=p_product for update;
  if not found then raise exception 'Комплектът липсва.'; end if;
  delete from public.gift_recipes where product_id=p_product;
  insert into public.gift_recipes(product_id,component_id,units)
   select p_product,x.component_id,x.units from pg_catalog.jsonb_to_recordset(p_parts) as x(component_id uuid,units integer);
end $function$;
CREATE OR REPLACE FUNCTION public.gift_store_capacity()
 RETURNS TABLE(product_id uuid, available integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select p.id,least(p.stock_quantity,min(c.units/r.units))
 from public.gift_products p join public.gift_categories cat on cat.id=p.category_id and cat.is_active
 join public.gift_recipes r on r.product_id=p.id join public.gift_components c on c.id=r.component_id
 where p.is_published group by p.id
$function$;
CREATE OR REPLACE FUNCTION public.gift_submit_order(p_request_key uuid, p_customer_name text, p_customer_phone text, p_customer_email text, p_courier text, p_delivery_type text, p_delivery_city text, p_delivery_location text, p_customer_note text, p_items jsonb, p_shipping_ack boolean, p_expected_subtotal numeric)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_name text := btrim(coalesce(p_customer_name,''));
  v_phone text := regexp_replace(coalesce(p_customer_phone,''),'[^0-9+]','','g');
  v_email text := lower(btrim(coalesce(p_customer_email,'')));
  v_city text := btrim(coalesce(p_delivery_city,''));
  v_place text := btrim(coalesce(p_delivery_location,''));
  v_note text := btrim(coalesce(p_customer_note,''));
  v_code bigint;
  v_id uuid;
  v_old record;
  v_line record;
  v_count integer := 0;
  v_subtotal numeric(12,2) := 0;
  v_total_qty integer := 0;
  v_n integer;
begin
  -- Any order data is written only by this fixed validation path.
  if p_request_key is null then raise exception 'Невалидна заявка. Опитай отново.'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('gift-order-key:'||p_request_key::text,0));
  select id,order_number,subtotal_eur,customer_phone into v_old
    from public.gift_orders where request_key=p_request_key;
  if found then
    if regexp_replace(v_old.customer_phone,'[^0-9+]','','g')<>v_phone then
      raise exception 'Невалидна повторна заявка.';
    end if;
    return pg_catalog.jsonb_build_object('order_code','ZU-'||pg_catalog.lpad(v_old.order_number::text,6,'0'),
      'subtotal_eur',v_old.subtotal_eur,'shipping_pending',true,'already_submitted',true);
  end if;
  if not exists (select 1 from public.gift_shop_settings where id='main' and checkout_enabled=true) then
    raise exception 'Поръчките все още не се приемат.';
  end if;
  if pg_catalog.length(v_name) not between 3 and 120
      or pg_catalog.length(v_phone) not between 8 and 16
      or v_phone !~ '^\+?[0-9]{8,15}$'
      or pg_catalog.length(v_email) not between 6 and 254
      or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
  then raise exception 'Попълни коректно име, телефон и имейл.'; end if;
  if p_courier not in ('econt','speedy')
    or p_delivery_type not in ('office','address')
    or pg_catalog.length(v_city) not between 2 and 100
    or pg_catalog.length(v_place) not between 5 and 220
    or pg_catalog.length(v_note)>600
  then raise exception 'Посочи валидни данни за куриер и доставка.'; end if;
  if p_shipping_ack is distinct from true then
    raise exception 'Потвърди, че доставката е отделна и се уточнява преди изпращане.';
  end if;
  if pg_catalog.jsonb_typeof(p_items) <> 'array' then
    raise exception 'Невалидна количка.';
  end if;
  v_n := pg_catalog.jsonb_array_length(p_items);
  if v_n < 1 or v_n > 20 then raise exception 'Избери от 1 до 20 различни продукта.'; end if;
  if exists (
    select 1 from pg_catalog.jsonb_array_elements(p_items) as el
    where pg_catalog.jsonb_typeof(el.value)<>'object'
      or (el.value->>'id') is null or (el.value->>'qty') is null
      or (el.value->>'id') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      or (el.value->>'qty') !~ '^[0-9]{1,2}$'
  ) then raise exception 'Невалидни продукти или количества.'; end if;
  if (select count(distinct (el.value->>'id')) from pg_catalog.jsonb_array_elements(p_items) el) <> v_n then
    raise exception 'Повтарящ се продукт в количката.';
  end if;
  -- Transactional anti-abuse limits: server-enforced even when JavaScript is bypassed.
  -- The global advisory lock serializes counters, including simultaneous requests.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('gift-order-global-burst',0));
  if (select count(*) from public.gift_orders
      where created_at>pg_catalog.now()-interval '5 minutes')>=20
  then raise exception 'Твърде много заявки в момента. Опитай по-късно.'; end if;
  if (select count(*) from public.gift_orders
      where customer_phone=v_phone and created_at>pg_catalog.now()-interval '90 seconds')>=1
  then raise exception 'Изчакай малко преди нова поръчка.'; end if;
  if (select count(*) from public.gift_orders
      where customer_phone=v_phone and created_at>pg_catalog.now()-interval '1 hour')>=3
  then raise exception 'Твърде много заявки. Опитай по-късно.'; end if;
  if (select count(*) from public.gift_orders
      where customer_phone=v_phone and created_at>pg_catalog.now()-interval '24 hours')>=6
  then raise exception 'Достигнат е дневният лимит за поръчки.'; end if;
  if (select count(*) from public.gift_orders
      where lower(customer_email)=v_email and created_at>pg_catalog.now()-interval '1 hour')>=3
  then raise exception 'Твърде много заявки за този имейл. Опитай по-късно.'; end if;
  if (select count(*) from public.gift_orders
      where lower(customer_email)=v_email and created_at>pg_catalog.now()-interval '24 hours')>=6
  then raise exception 'Достигнат е дневният лимит за този имейл.'; end if;
  if (select count(*) from public.gift_orders
      where lower(btrim(delivery_city))=lower(v_city)
        and lower(btrim(delivery_address))=lower(v_place)
        and created_at>pg_catalog.now()-interval '24 hours')>=8
  then raise exception 'Твърде много заявки за този адрес или офис. Опитай по-късно.'; end if;

    -- Lock available products in stable UUID order. Neither prices nor stock
  -- are taken from the browser. Any error rolls the entire transaction back.
  for v_line in
    select p.id,p.name,p.price_eur,p.stock_quantity,x.qty
    from pg_catalog.jsonb_to_recordset(p_items) as x(id uuid,qty integer)
    join public.gift_products p on p.id=x.id
    join public.gift_categories c on c.id=p.category_id
    where p.is_published=true and c.is_active=true
    order by p.id
    for update of p
  loop
    if v_line.qty is null or v_line.qty<1 or v_line.qty>20 or
       v_line.stock_quantity<v_line.qty or v_line.price_eur<=0 then
      raise exception 'Продуктът не е наличен в желаното количество.';
    end if;
    v_count := v_count+1;
    v_total_qty := v_total_qty+v_line.qty;
    v_subtotal := v_subtotal+v_line.price_eur*v_line.qty;
  end loop;
  if v_count<>v_n or v_total_qty>40 then
    raise exception 'Някои продукти вече не са налични. Обнови количката.';
  end if;
  if p_expected_subtotal is null or pg_catalog.round(p_expected_subtotal,2)<>v_subtotal then
    raise exception 'Цената е променена. Обнови количката преди поръчка.';
  end if;

  insert into public.gift_orders
   (customer_name,customer_phone,customer_email,delivery_method,delivery_courier,
    delivery_city,delivery_address,customer_note,status,subtotal_eur,shipping_eur,total_eur,
    payment_method,shipping_quote_pending,request_key)
  values(v_name,v_phone,v_email,p_courier||'_'||p_delivery_type,p_courier,
    v_city,v_place,nullif(v_note,''),'pending',v_subtotal,0,v_subtotal,
    'cod',true,p_request_key)
  returning id,order_number into v_id,v_code;

  for v_line in
    select p.id,p.name,p.price_eur,x.qty
    from pg_catalog.jsonb_to_recordset(p_items) as x(id uuid,qty integer)
    join public.gift_products p on p.id=x.id
    order by p.id
  loop
    update public.gift_products set stock_quantity=stock_quantity-v_line.qty,updated_at=pg_catalog.now()
      where id=v_line.id and stock_quantity>=v_line.qty;
    if not found then raise exception 'Наличността е променена. Обнови количката.'; end if;
    insert into public.gift_order_items(order_id,product_id,product_name,quantity,unit_price_eur)
      values (v_id,v_line.id,v_line.name,v_line.qty,v_line.price_eur);
  end loop;
  return pg_catalog.jsonb_build_object(
    'order_code','ZU-'||pg_catalog.lpad(v_code::text,6,'0'),
    'subtotal_eur',v_subtotal,'shipping_pending',true,'already_submitted',false);
end;
$function$;
CREATE OR REPLACE FUNCTION public.gift_submit_promo_order(p_request_key uuid, p_customer_name text, p_customer_phone text, p_customer_email text, p_courier text, p_delivery_type text, p_delivery_city text, p_delivery_location text, p_customer_note text, p_items jsonb, p_shipping_ack boolean, p_expected_subtotal numeric, p_promo_code text, p_expected_percent integer)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select public.gift_submit_promo_order_v2(p_request_key,p_customer_name,p_customer_phone,p_customer_email,p_courier,p_delivery_type,p_delivery_city,p_delivery_location,p_customer_note,p_items,p_shipping_ack,p_expected_subtotal,p_promo_code,p_expected_percent,null,null)
$function$;
CREATE OR REPLACE FUNCTION public.gift_submit_promo_order_v2(p_request_key uuid, p_customer_name text, p_customer_phone text, p_customer_email text, p_courier text, p_delivery_type text, p_delivery_city text, p_delivery_location text, p_customer_note text, p_items jsonb, p_shipping_ack boolean, p_expected_subtotal numeric, p_promo_code text, p_expected_percent integer, p_expected_amount numeric, p_expected_category uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare result jsonb; offer public.gift_promo_codes%rowtype; gross numeric; saving numeric;
begin
 perform pg_advisory_xact_lock(hashtextextended('gift-order-key:'||p_request_key::text,0));
 if not exists(select 1 from public.gift_orders where request_key=p_request_key) then
  select * into offer from public.gift_promo_codes where lower(code)=lower(btrim(p_promo_code)) for update;
  if not found or not offer.is_active or offer.percent_off is distinct from p_expected_percent or offer.amount_off_eur is distinct from p_expected_amount or offer.category_id is distinct from p_expected_category
   or offer.valid_until<(clock_timestamp() at time zone 'Europe/Sofia')::date or offer.valid_from>(clock_timestamp() at time zone 'Europe/Sofia')::date
   or (offer.max_uses is not null and (select count(*) from public.gift_orders o where lower(o.promo_code)=lower(offer.code))>=offer.max_uses)
  then raise exception using errcode='P1001',message='Невалиден или изтекъл промокод.';end if;
 end if;
 result:=public.gift_submit_order(p_request_key,p_customer_name,p_customer_phone,p_customer_email,p_courier,p_delivery_type,p_delivery_city,p_delivery_location,p_customer_note,p_items,p_shipping_ack,p_expected_subtotal);
 if (result->>'already_submitted')::boolean then return result;end if;
 gross:=(result->>'subtotal_eur')::numeric;
 if gross<offer.min_subtotal_eur then raise exception using errcode='P1001',message='Минималната сума за промокода не е достигната.';end if;
 if offer.category_id is not null and (not exists(select 1 from public.gift_categories c where c.id=offer.category_id and c.is_active)
 or exists(select 1 from jsonb_to_recordset(p_items) x(id uuid,qty integer) join public.gift_products p on p.id=x.id where p.category_id<>offer.category_id and not offer.category_id=any(p.extra_category_ids)))
 then raise exception using errcode='P1001',message='Промокодът е само за избраната колекция.';end if;
 saving:=least(gross,coalesce(offer.amount_off_eur,round(gross*offer.percent_off/100,2)));
 update public.gift_orders set promo_code=offer.code,promo_percent=offer.percent_off,promo_discount_eur=saving,subtotal_eur=gross-saving,total_eur=gross-saving+shipping_eur where request_key=p_request_key;
 return result||jsonb_build_object('subtotal_eur',gross-saving);
end $function$;
CREATE TRIGGER gift_extra_categories_validate BEFORE INSERT OR UPDATE OF extra_category_ids, category_id ON gift_products FOR EACH ROW EXECUTE FUNCTION gift_private.validate_extra_categories();
CREATE TRIGGER gift_log_products AFTER INSERT OR DELETE OR UPDATE ON gift_products FOR EACH ROW EXECUTE FUNCTION gift_private.log_stock_change();
CREATE TRIGGER gift_validate_promotion BEFORE INSERT OR UPDATE OF compare_at_price_eur, promo_until, price_eur ON gift_products FOR EACH ROW EXECUTE FUNCTION gift_private.validate_promotion();
CREATE TRIGGER gift_orders_restore_cancelled_stock BEFORE UPDATE OF status ON gift_orders FOR EACH ROW EXECUTE FUNCTION gift_private.gift_restore_cancelled_stock();
CREATE TRIGGER gift_queue_order_email AFTER INSERT OR UPDATE OF status ON gift_orders FOR EACH ROW EXECUTE FUNCTION gift_private.queue_order_email();
CREATE TRIGGER gift_restore_parts AFTER UPDATE OF status, return_stock_restored_at ON gift_orders FOR EACH ROW EXECUTE FUNCTION gift_private.restore_parts();
CREATE TRIGGER gift_log_components AFTER INSERT OR DELETE OR UPDATE ON gift_components FOR EACH ROW EXECUTE FUNCTION gift_private.log_stock_change();
CREATE TRIGGER gift_reserve_parts AFTER INSERT ON gift_order_items FOR EACH ROW EXECUTE FUNCTION gift_private.reserve_parts();
CREATE TRIGGER gift_snapshot_item_cost BEFORE INSERT ON gift_order_items FOR EACH ROW EXECUTE FUNCTION gift_private.snapshot_item_cost();
CREATE VIEW public.gift_promo_stats WITH (security_invoker=true) AS  SELECT promo_code,
    count(*) AS orders,
    count(*) FILTER (WHERE status = 'delivered'::text AND return_refunded_at IS NULL) AS delivered,
    sum(subtotal_eur) FILTER (WHERE status = 'delivered'::text AND return_refunded_at IS NULL) AS revenue,
    sum(promo_discount_eur) FILTER (WHERE status = 'delivered'::text AND return_refunded_at IS NULL) AS savings
   FROM gift_orders
  WHERE promo_code IS NOT NULL AND status <> 'cancelled'::text
  GROUP BY promo_code;
CREATE VIEW public.gift_sales_daily WITH (security_invoker=true) AS  SELECT (COALESCE(o.delivered_at, o.created_at) AT TIME ZONE 'Europe/Sofia'::text)::date AS day,
    count(*) AS orders,
    sum(o.subtotal_eur) AS revenue,
    sum(COALESCE(i.units, 0::bigint)) AS units,
    sum(i.cost) FILTER (WHERE i.complete) AS known_cost,
    count(*) FILTER (WHERE NOT COALESCE(i.complete, false)) AS unknown_cost_orders,
    sum(o.subtotal_eur - i.cost) FILTER (WHERE i.complete) AS known_margin
   FROM gift_orders o
     LEFT JOIN LATERAL ( SELECT sum(gift_order_items.quantity) AS units,
            sum(gift_order_items.quantity::numeric * gift_order_items.unit_cost_snapshot_eur) AS cost,
            count(*) > 0 AND bool_and(gift_order_items.unit_cost_snapshot_eur IS NOT NULL) AS complete
           FROM gift_order_items
          WHERE gift_order_items.order_id = o.id) i ON true
  WHERE o.status = 'delivered'::text AND o.return_refunded_at IS NULL
  GROUP BY ((COALESCE(o.delivered_at, o.created_at) AT TIME ZONE 'Europe/Sofia'::text)::date);
SET check_function_bodies=true;
