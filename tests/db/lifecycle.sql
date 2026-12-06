-- Run ONLY against the disposable schema in tests/db/lifecycle-schema.sql.
-- All contact details, stock, credentials and tracking numbers are synthetic.
\set ON_ERROR_STOP on
CREATE FUNCTION pg_temp.check_ok(ok boolean, label text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN IF ok IS DISTINCT FROM true THEN RAISE EXCEPTION 'FAILED: %',label; END IF; RAISE NOTICE 'PASS: %',label; END $$;

DO $$
<<scenario>>
DECLARE
 admin_id uuid:=gen_random_uuid(); cat uuid:=gen_random_uuid(); box_id uuid:=gen_random_uuid(); item_id uuid:=gen_random_uuid();
 product_id uuid:=gen_random_uuid(); other_id uuid:=gen_random_uuid(); receipt_id uuid:=gen_random_uuid();
 key1 uuid:=gen_random_uuid(); key2 uuid:=gen_random_uuid(); key3 uuid:=gen_random_uuid();
 lines jsonb; result jsonb; first_order public.gift_orders%rowtype; second_order public.gift_orders%rowtype;
 today date:=(now() at time zone 'Europe/Sofia')::date;
BEGIN
 INSERT INTO auth.users VALUES(admin_id);
 INSERT INTO public.gift_admins(user_id,is_active) VALUES(admin_id,true);
 INSERT INTO public.gift_shop_settings(id,active_campaign,checkout_enabled) VALUES('main','christmas',false);
 INSERT INTO public.gift_categories(id,name,slug) VALUES(cat,'Test category','lifecycle-test');
 INSERT INTO public.gift_components(id,name) VALUES(box_id,'Test box'),(item_id,'Test item');
 INSERT INTO public.gift_products(id,category_id,name,slug,price_eur,stock_quantity,is_published) VALUES
 (product_id,cat,'Test set','test-set',20,8,true),(other_id,cat,'Other test set','other-test-set',20,8,true);
 lines:=jsonb_build_array(jsonb_build_object('id',product_id,'qty',2));
 BEGIN
  PERFORM public.gift_submit_order(key1,'Test customer','0000000001','buyer1@example.invalid','speedy','office','Test City','Test office 1','',lines,true,40);
  RAISE EXCEPTION 'unexpected success';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE '%Поръчките все още не се приемат%' THEN RAISE; END IF; END;
 PERFORM pg_temp.check_ok((select count(*)=0 from public.gift_orders),'disabled checkout rejects new order');
 BEGIN
  PERFORM public.gift_receive_component_total(receipt_id,box_id,'Test supplier',17,16,today,'');
  RAISE EXCEPTION 'unexpected success';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 PERFORM pg_temp.check_ok((select units=0 from public.gift_components where id=box_id),'non-admin cannot receive stock');
 PERFORM set_config('request.jwt.claim.sub',admin_id::text,true);
 PERFORM set_config('request.jwt.claims','{"aal":"aal2"}',true);
 PERFORM public.gift_receive_component_total(receipt_id,box_id,'Test supplier',17,16,today,'');
 PERFORM public.gift_receive_component_total(receipt_id,box_id,'Test supplier',17,16,today,'');
 PERFORM public.gift_receive_component_total(gen_random_uuid(),item_id,'Test supplier',10,20,today,'');
 PERFORM pg_temp.check_ok((select units=17 and unit_cost=0.94117647 from public.gift_components where id=box_id),'bulk purchase and idempotent receiving');
 PERFORM pg_temp.check_ok((select count(*)=2 and sum(total_cost_eur)=36 from public.gift_supply_receipts),'supplier receipts total');
 PERFORM public.gift_set_recipe(product_id,jsonb_build_array(jsonb_build_object('component_id',box_id,'units',1),jsonb_build_object('component_id',item_id,'units',2)));
 PERFORM public.gift_set_recipe(other_id,jsonb_build_array(jsonb_build_object('component_id',item_id,'units',2)));
 PERFORM pg_temp.check_ok((select available=5 from public.gift_store_capacity() as cap where cap.product_id=scenario.product_id),'capacity follows shared components');
 UPDATE public.gift_shop_settings SET checkout_enabled=true WHERE id='main';
 BEGIN
  PERFORM public.gift_submit_order(gen_random_uuid(),'Test customer','0000000001','buyer1@example.invalid','speedy','office','Test City','Test office 1','',lines,true,39);
  RAISE EXCEPTION 'unexpected success';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE '%Цената е променена%' THEN RAISE; END IF; END;
 PERFORM pg_temp.check_ok((select count(*)=0 from public.gift_orders),'tampered subtotal rejected without order');
 INSERT INTO public.gift_promo_codes(code,percent_off,valid_from,valid_until,is_active,max_uses,min_subtotal_eur,category_id)
 VALUES('TEST10',10,today,today+1,true,1,20,cat);
 result:=public.gift_submit_promo_order_v2(key1,'Test customer','0000000001','buyer1@example.invalid','speedy','office','Test City','Test office 1','',lines,true,40,'TEST10',10,null,cat);
 SELECT * INTO first_order FROM public.gift_orders WHERE request_key=key1;
 PERFORM pg_temp.check_ok((result->>'subtotal_eur')::numeric=36 and first_order.promo_discount_eur=4,'10 percent discount applied by server');
 PERFORM pg_temp.check_ok((select stock_quantity=6 from public.gift_products where id=product_id),'two products reserved');
 PERFORM pg_temp.check_ok((select units=15 from public.gift_components where id=box_id) and (select units=6 from public.gift_components where id=item_id),'components reserved');
 PERFORM pg_temp.check_ok((select unit_cost_snapshot_eur=4.94 and quantity=2 and jsonb_array_length(assembly_snapshot)=2 from public.gift_order_items where order_id=first_order.id),'immutable unit cost and assembly snapshot');
 result:=public.gift_submit_promo_order_v2(key1,'Test customer','0000000001','buyer1@example.invalid','speedy','office','Test City','Test office 1','',lines,true,40,'TEST10',10,null,cat);
 PERFORM pg_temp.check_ok((result->>'already_submitted')::boolean and (select count(*)=1 from public.gift_orders),'duplicate order does not reserve twice');
 BEGIN
  PERFORM public.gift_submit_promo_order_v2(gen_random_uuid(),'Test customer two','0000000002','buyer2@example.invalid','speedy','office','Test City','Test office 2','',lines,true,40,'TEST10',10,null,cat);
  RAISE EXCEPTION 'unexpected success';
 EXCEPTION WHEN SQLSTATE 'P1001' THEN NULL; END;
 PERFORM pg_temp.check_ok((select count(*)=1 from public.gift_orders),'promo usage limit enforced');
 BEGIN
  PERFORM public.gift_submit_order(key3,'Test customer three','0000000003','buyer3@example.invalid','speedy','office','Test City','Test office 3','',jsonb_build_array(jsonb_build_object('id',other_id,'qty',4)),true,80);
  RAISE EXCEPTION 'unexpected success';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE '%Наличността на комплекта се промени%' THEN RAISE; END IF; END;
 PERFORM pg_temp.check_ok((select count(*)=1 from public.gift_orders) and (select stock_quantity=8 from public.gift_products where id=other_id) and (select units=6 from public.gift_components where id=item_id),'insufficient shared stock rolls back whole order');
 BEGIN
  PERFORM public.gift_admin_order_action(first_order.id,'ship',first_order.updated_at,null,'TEST123',false,false);
  RAISE EXCEPTION 'unexpected success';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE '%Поръчката трябва да е в подготовка%' THEN RAISE; END IF; END;
 first_order:=public.gift_admin_order_action(first_order.id,'quote',first_order.updated_at,3,null,false,false);
 PERFORM pg_temp.check_ok(first_order.total_eur=39 and not first_order.shipping_quote_pending,'shipping quote and final total');
 first_order:=public.gift_admin_order_action(first_order.id,'confirm',first_order.updated_at,null,null,true,false);
 first_order:=public.gift_admin_order_action(first_order.id,'prepare',first_order.updated_at,null,null,false,false);
 first_order:=public.gift_admin_order_action(first_order.id,'ship',first_order.updated_at,null,'TEST123',false,false);
 first_order:=public.gift_admin_order_action(first_order.id,'deliver',first_order.updated_at,null,null,false,false);
 PERFORM pg_temp.check_ok(first_order.status='delivered' and first_order.delivered_at is not null,'valid fulfillment sequence');
 PERFORM pg_temp.check_ok((select orders=1 and revenue=36 and known_cost=9.88 and known_margin=26.12 from public.gift_sales_daily where day=today),'delivered revenue, cost and margin');
 PERFORM pg_temp.check_ok((select count(*)=2 from gift_private.mail_events where order_id=first_order.id),'mail events queued once, no email sent');
 result:=public.gift_submit_order(key2,'Test customer two','0000000002','buyer2@example.invalid','econt','office','Test City','Test office 2','',jsonb_build_array(jsonb_build_object('id',product_id,'qty',1)),true,20);
 SELECT * INTO second_order FROM public.gift_orders WHERE request_key=key2;
 second_order:=public.gift_admin_order_action(second_order.id,'cancel',second_order.updated_at,null,null,false,false);
 PERFORM pg_temp.check_ok(second_order.status='cancelled' and (select stock_quantity=6 from public.gift_products where id=product_id) and (select units=15 from public.gift_components where id=box_id) and (select units=6 from public.gift_components where id=item_id),'cancel returns stock exactly once');
 BEGIN
  PERFORM public.gift_admin_order_action(second_order.id,'cancel',second_order.updated_at,null,null,false,false);
  RAISE EXCEPTION 'unexpected success';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE '%вече отказана%' THEN RAISE; END IF; END;
 UPDATE public.gift_orders SET withdrawal_requested_at=now() WHERE id=first_order.id RETURNING * INTO first_order;
 first_order:=public.gift_admin_order_action(first_order.id,'return_transit',first_order.updated_at,null,null,false,false);
 first_order:=public.gift_admin_order_action(first_order.id,'return_received',first_order.updated_at,null,null,false,false);
 PERFORM pg_temp.check_ok((select stock_quantity=6 from public.gift_products where id=product_id),'received return does not restock before inspection');
 first_order:=public.gift_admin_order_action(first_order.id,'restore_stock',first_order.updated_at,null,null,true,false);
 PERFORM pg_temp.check_ok((select stock_quantity=8 from public.gift_products where id=product_id) and (select units=17 from public.gift_components where id=box_id) and (select units=10 from public.gift_components where id=item_id),'inspected return restores stock');
 BEGIN
  PERFORM public.gift_admin_order_action(first_order.id,'restore_stock',first_order.updated_at,null,null,true,false);
  RAISE EXCEPTION 'unexpected success';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE '%само веднъж%' THEN RAISE; END IF; END;
 first_order:=public.gift_admin_order_action(first_order.id,'return_refunded',first_order.updated_at,null,null,true,false);
 PERFORM pg_temp.check_ok(first_order.return_refunded_at is not null and (select count(*)=0 from public.gift_sales_daily),'refunded order removed from delivered revenue');
 PERFORM pg_temp.check_ok((select count(*)=0 from gift_private.component_reservations),'all reservations cleared');
 PERFORM pg_temp.check_ok((select count(*)>0 from public.gift_stock_movements),'stock history recorded');
 UPDATE public.gift_shop_settings SET checkout_enabled=false WHERE id='main';
END $$;
SELECT 'LIFECYCLE PASS' AS result;
