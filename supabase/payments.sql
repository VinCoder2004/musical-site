-- ============================================================================
-- Payments (demo gateway) — run ONCE in the musical Supabase SQL editor, after schema.sql.
--  * online payments (GCash / card) get a payment window (setting `payment_window_minutes`, 3 min for the demo); unpaid orders are cancelled and restocked
--  * paying happens only through the server route /api/payments (service role) — browsers can never mark an order paid
--  * cancelling a PAID order records a refund; admins cannot complete an unpaid online order
-- ============================================================================

alter table public.musical_payments add column if not exists due_at timestamptz;
alter table public.musical_payments add column if not exists detail text;

-- restock helper now takes an optional actor so automatic expiries are logged as "system"
drop function if exists public.musical_restock_items(text, text);
create or replace function public.musical_restock_items(p_order_id text, p_reason text, p_actor text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_row record;
  v_bal integer;
begin
  for v_row in
    select product_id, sum(qty) as qty from musical_order_items
    where order_id = p_order_id group by product_id order by product_id
  loop
    update musical_products set stock = stock + v_row.qty where id = v_row.product_id
    returning stock into v_bal;
    insert into musical_inventory_movements (product_id, delta, reason, actor, balance_after)
    values (v_row.product_id, v_row.qty, p_reason || ' · ' || p_order_id,
            coalesce(p_actor, auth.jwt() ->> 'email', 'system'), v_bal);
  end loop;
end $$;

-- Cancels online orders whose payment window has passed and puts the items back in stock.
create or replace function public.musical_expire_unpaid_orders()
returns integer language plpgsql security definer set search_path = public as $$
declare
  v_row record;
  v_n integer := 0;
begin
  for v_row in
    select o.id
    from musical_orders o
    join musical_payments p on p.order_id = o.id
    where o.status = 'Processing' and p.status = 'Pending'
      and p.due_at is not null and p.due_at < now()
    order by o.id
    for update of o skip locked
  loop
    update musical_orders set status = 'Cancelled', updated_at = now() where id = v_row.id;
    update musical_payments set status = 'Failed' where order_id = v_row.id;
    perform musical_restock_items(v_row.id, 'Payment window expired', 'system');
    insert into musical_activity_log (actor, action, entity, entity_id, detail)
    values ('system', 'expired', 'order', v_row.id, 'Unpaid order cancelled automatically');
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;

-- Called ONLY by the server (service role) after the demo gateway approves a payment.
create or replace function public.musical_pay_order(
  p_order_id text, p_user_id uuid, p_reference text, p_detail text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_status text;
  v_pay text;
  v_method text;
begin
  perform musical_expire_unpaid_orders();
  select o.status, o.payment_method into v_status, v_method
    from musical_orders o where o.id = p_order_id and o.user_id = p_user_id for update;
  if not found then raise exception 'order_not_found' using errcode = 'P0001'; end if;
  if v_status <> 'Processing' then raise exception 'payment_expired' using errcode = 'P0001'; end if;
  if v_method not in ('GCash', 'Credit/Debit Card') then raise exception 'invalid_transition' using errcode = 'P0001'; end if;
  select status into v_pay from musical_payments where order_id = p_order_id for update;
  if v_pay = 'Paid' then raise exception 'already_paid' using errcode = 'P0001'; end if;
  update musical_payments
     set status = 'Paid', paid_at = now(), reference = left(p_reference, 40), detail = left(p_detail, 60)
   where order_id = p_order_id;
  insert into musical_activity_log (actor, action, entity, entity_id, detail)
  values ('system', 'payment_received', 'order', p_order_id, left(p_detail, 60) || ' · ' || left(p_reference, 40));
  return jsonb_build_object('order_id', p_order_id, 'reference', p_reference, 'status', 'Paid');
end $$;

-- Customer cancel: a paid order is refunded, an unpaid one is voided. Stock always returns.
create or replace function public.musical_cancel_my_order(p_order_id text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_pay text;
begin
  if v_uid is null then raise exception 'sign_in_required' using errcode = 'P0001'; end if;
  perform 1 from musical_orders where id = p_order_id and user_id = v_uid and status = 'Processing' for update;
  if not found then raise exception 'not_cancellable' using errcode = 'P0001'; end if;
  select status into v_pay from musical_payments where order_id = p_order_id;
  update musical_orders set status = 'Cancelled', updated_at = now() where id = p_order_id;
  update musical_payments set status = case when v_pay = 'Paid' then 'Refunded' else 'Failed' end
   where order_id = p_order_id;
  perform musical_restock_items(p_order_id, 'Cancelled by customer');
  perform musical_log('status_changed', 'order', p_order_id,
                      'Processing -> Cancelled (customer)' || case when v_pay = 'Paid' then ' · payment refunded' else '' end);
end $$;

-- Admin status changes: online orders must be paid before they can be completed.
create or replace function public.musical_set_order_status(p_order_id text, p_status text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_old text;
  v_channel text;
  v_method text;
  v_pay text;
begin
  if not is_musical_admin() then raise exception 'not_authorized' using errcode = '42501'; end if;
  select status, channel, payment_method into v_old, v_channel, v_method
    from musical_orders where id = p_order_id for update;
  if not found then raise exception 'order_not_found' using errcode = 'P0001'; end if;
  select status into v_pay from musical_payments where order_id = p_order_id;
  if not ((v_old = 'Processing' and p_status in ('Completed', 'Cancelled'))
       or (v_old = 'Completed' and p_status = 'Refunded')) then
    raise exception 'invalid_transition' using errcode = 'P0001';
  end if;
  if p_status = 'Completed' and v_channel = 'Online' and v_method in ('GCash', 'Credit/Debit Card')
     and coalesce(v_pay, 'Pending') <> 'Paid' then
    raise exception 'payment_pending' using errcode = 'P0001';
  end if;
  update musical_orders set status = p_status, updated_at = now() where id = p_order_id;
  if p_status = 'Completed' then
    update musical_payments set status = 'Paid', paid_at = coalesce(paid_at, now()) where order_id = p_order_id;
  elsif p_status = 'Cancelled' then
    update musical_payments set status = case when v_pay = 'Paid' then 'Refunded' else 'Failed' end where order_id = p_order_id;
    perform musical_restock_items(p_order_id, 'Order cancelled');
  elsif p_status = 'Refunded' then
    update musical_payments set status = 'Refunded' where order_id = p_order_id;
    perform musical_restock_items(p_order_id, 'Order refunded');
  end if;
  perform musical_log('status_changed', 'order', p_order_id, v_old || ' -> ' || p_status);
  return jsonb_build_object('order_id', p_order_id, 'status', p_status);
end $$;

-- Checkout: reserves stock, opens the payment window (online methods), cleans up expired orders first.
create or replace function public.musical_place_order(
  p_items jsonb, p_name text, p_phone text, p_address text, p_city text,
  p_postal text, p_payment text, p_note text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_confirmed timestamptz;
  v_cid bigint;
  v_owner uuid;
  v_oid text;
  v_sub numeric;
  v_units integer;
  v_free numeric := 5000;
  v_fee numeric := 250;
  v_ship numeric;
begin
  if v_uid is null then raise exception 'sign_in_required' using errcode = 'P0001'; end if;
  perform musical_expire_unpaid_orders();   -- release stock held by unpaid orders
  select lower(u.email), u.email_confirmed_at into v_email, v_confirmed from auth.users u where u.id = v_uid;
  if v_email is null then raise exception 'sign_in_required' using errcode = 'P0001'; end if;

  p_name := btrim(coalesce(p_name, ''));
  p_phone := btrim(coalesce(p_phone, ''));
  p_address := btrim(coalesce(p_address, ''));
  p_city := btrim(coalesce(p_city, ''));
  p_postal := btrim(coalesce(p_postal, ''));
  if char_length(p_name) not between 2 and 100
     or p_phone !~ '^\+?[0-9][0-9 -]{7,17}$'
     or char_length(p_address) not between 5 and 200
     or char_length(p_city) not between 2 and 80
     or char_length(p_postal) > 12
     or p_payment not in ('GCash', 'Credit/Debit Card', 'Cash on Delivery') then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;

  if (select count(*) from musical_orders where user_id = v_uid and status = 'Processing') >= 5 then
    raise exception 'limit_reached' using errcode = 'P0001';
  end if;

  select (value #>> '{}')::numeric into v_free from musical_settings where key = 'free_shipping_min';
  select (value #>> '{}')::numeric into v_fee from musical_settings where key = 'shipping_fee';
  v_free := coalesce(v_free, 5000);
  v_fee := coalesce(v_fee, 250);

  select id into v_cid from musical_customers where user_id = v_uid;
  if v_cid is null then
    select id, user_id into v_cid, v_owner from musical_customers where lower(email) = v_email;
    if v_cid is not null then
      if v_owner is not null then raise exception 'account_conflict' using errcode = 'P0001'; end if;
      if v_confirmed is null then raise exception 'email_not_verified' using errcode = 'P0001'; end if;
      update musical_customers set user_id = v_uid where id = v_cid;
    else
      insert into musical_customers (user_id, name, email, phone, city, address)
      values (v_uid, p_name, v_email, p_phone, p_city, p_address) returning id into v_cid;
    end if;
  end if;
  update musical_customers set name = p_name, phone = p_phone, city = p_city, address = p_address
   where id = v_cid;

  v_oid := musical_next_order_id();
  insert into musical_orders (id, customer_id, user_id, status, channel, payment_method,
                              subtotal, shipping_fee, total, units,
                              ship_name, ship_phone, ship_address, ship_city, ship_postal, notes)
  values (v_oid, v_cid, v_uid, 'Processing', 'Online', p_payment, 0, 0, 0, 1,
          p_name, p_phone, p_address, p_city, nullif(p_postal, ''), left(nullif(btrim(coalesce(p_note, '')), ''), 300));

  select o_subtotal, o_units into v_sub, v_units from musical_add_items(v_oid, p_items);
  v_ship := case when v_sub >= v_free then 0 else v_fee end;
  update musical_orders set subtotal = v_sub, shipping_fee = v_ship, total = v_sub + v_ship, units = v_units
   where id = v_oid;
  insert into musical_payments (order_id, method, amount, status, due_at)
  values (v_oid, p_payment, v_sub + v_ship, 'Pending',
          case when p_payment in ('GCash', 'Credit/Debit Card')
               then now() + make_interval(mins => coalesce((select (value #>> '{}')::int from musical_settings
                                                             where key = 'payment_window_minutes'), 30))
          end);
  perform musical_log('created', 'order', v_oid, 'Online order · ' || v_units || ' unit(s)');
  return jsonb_build_object('order_id', v_oid, 'total', v_sub + v_ship, 'status', 'Processing',
                            'method', p_payment,
                            'due_at', (select due_at from musical_payments where order_id = v_oid));
end $$;

-- Payment window: shortened for demos. Change any time in Admin -> Settings (or with the SQL in docs/PAYMENTS.md).
insert into public.musical_settings (key, value, updated_by)
values ('payment_window_minutes', '3'::jsonb, 'system')
on conflict (key) do nothing;

create or replace view public.musical_public_settings as
  select key, value from public.musical_settings
  where key in ('store_name', 'currency', 'free_shipping_min', 'shipping_fee', 'payment_window_minutes');

create or replace function public.musical_update_setting(p_key text, p_value jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_musical_manager() then raise exception 'not_authorized' using errcode = '42501'; end if;
  if p_key not in ('store_name', 'store_address', 'currency', 'tax_rate', 'free_shipping_min',
                   'shipping_fee', 'payment_window_minutes') or p_value is null then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  if p_key in ('tax_rate', 'free_shipping_min', 'shipping_fee', 'payment_window_minutes')
     and (jsonb_typeof(p_value) <> 'number' or (p_value #>> '{}')::numeric < 0) then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  if p_key = 'payment_window_minutes'
     and (jsonb_typeof(p_value) <> 'number' or (p_value #>> '{}')::numeric not between 1 and 1440
          or (p_value #>> '{}')::numeric <> trunc((p_value #>> '{}')::numeric)) then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  if p_key in ('store_name', 'store_address', 'currency')
     and (jsonb_typeof(p_value) <> 'string' or char_length(p_value #>> '{}') not between 1 and 120) then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  insert into musical_settings (key, value, updated_by)
  values (p_key, p_value, coalesce(auth.jwt() ->> 'email', 'system'))
  on conflict (key) do update set value = excluded.value, updated_at = now(), updated_by = excluded.updated_by;
  perform musical_log('setting_updated', 'settings', p_key, p_value::text);
end $$;

-- grants: internal helpers are never callable from the browser
revoke all on function public.musical_restock_items(text, text, text) from public, anon, authenticated;
revoke all on function public.musical_expire_unpaid_orders() from public, anon, authenticated;
revoke all on function public.musical_pay_order(text, uuid, text, text) from public, anon, authenticated;
grant execute on function public.musical_expire_unpaid_orders() to service_role;
grant execute on function public.musical_pay_order(text, uuid, text, text) to service_role;

-- OPTIONAL (recommended): also expire unpaid orders on a schedule, not only when someone checks out.
-- Enable the pg_cron extension (Database -> Extensions), then:
-- (every minute suits a short demo window; use '*/5 * * * *' for a 30-minute window)
-- select cron.schedule('musical-expire-unpaid', '* * * * *', $$select public.musical_expire_unpaid_orders()$$);
