-- ============================================================================
-- SZKC Musical Instruments — database schema
-- Run once in a NEW Supabase project: SQL Editor -> paste -> Run.
-- Then run seed.sql. Safe order: schema.sql first, seed.sql second.
-- Security model: RLS on every table; customers/admins act only through the
-- SECURITY DEFINER functions below; no function is executable by default.
-- ============================================================================

-- ---------- tables ----------------------------------------------------------
create table public.musical_products (
  id text primary key check (id ~ '^[a-z0-9-]{2,60}$'),
  sku text not null unique,
  name text not null check (char_length(name) between 2 and 120),
  brand text not null,
  model text not null,
  category text not null check (category in
    ('Guitars','Strings','Violins','Keyboards','Amps & Effects','Accessories','Ukuleles')),
  type text not null,
  price numeric(12,2) not null check (price > 0),
  cost numeric(12,2) not null check (cost >= 0),
  stock integer not null default 0 check (stock >= 0),
  low_stock_at integer not null default 5 check (low_stock_at >= 0),
  badge text check (badge in ('Sale','Bestseller','New')),
  description text not null default '',
  specs text[] not null default '{}',
  compatible text[] not null default '{}',
  color text not null default '#B79261',
  rating numeric(2,1) not null default 4.5 check (rating between 0 and 5),
  reviews integer not null default 0 check (reviews >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.musical_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null,
  role text not null default 'Staff' check (role in ('Manager','Staff')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.musical_customers (
  id bigint generated always as identity primary key,
  user_id uuid unique references auth.users(id) on delete set null,
  name text not null check (char_length(name) between 2 and 120),
  email text,
  phone text,
  city text,
  address text,
  created_at timestamptz not null default now()
);
create unique index musical_customers_email_lower on public.musical_customers (lower(email));

create table public.musical_order_counters (
  day date primary key,
  n integer not null default 0
);

create table public.musical_orders (
  id text primary key,
  customer_id bigint not null references public.musical_customers(id),
  user_id uuid references auth.users(id) on delete set null,
  status text not null default 'Processing'
    check (status in ('Completed','Processing','Cancelled','Refunded')),
  channel text not null default 'Online' check (channel in ('Online','In-store')),
  payment_method text not null
    check (payment_method in ('GCash','Credit/Debit Card','Cash on Delivery','Cash','Bank Transfer')),
  subtotal numeric(12,2) not null check (subtotal >= 0),
  shipping_fee numeric(12,2) not null default 0 check (shipping_fee >= 0),
  total numeric(12,2) not null check (total >= 0),
  units integer not null check (units > 0),
  ship_name text,
  ship_phone text,
  ship_address text,
  ship_city text,
  ship_postal text,
  notes text,
  ordered_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index musical_orders_ordered_at_idx on public.musical_orders (ordered_at desc);
create index musical_orders_status_idx on public.musical_orders (status, ordered_at desc);
create index musical_orders_customer_idx on public.musical_orders (customer_id);
create index musical_orders_user_idx on public.musical_orders (user_id);

create table public.musical_order_items (
  id bigint generated always as identity primary key,
  order_id text not null references public.musical_orders(id) on delete cascade,
  product_id text not null references public.musical_products(id),
  qty integer not null check (qty between 1 and 100),
  unit_price numeric(12,2) not null,
  unit_cost numeric(12,2) not null
);
create index musical_order_items_order_idx on public.musical_order_items (order_id);
create index musical_order_items_product_idx on public.musical_order_items (product_id);

create table public.musical_payments (
  id bigint generated always as identity primary key,
  order_id text not null unique references public.musical_orders(id) on delete cascade,
  method text not null,
  amount numeric(12,2) not null,
  status text not null default 'Pending' check (status in ('Pending','Paid','Failed','Refunded')),
  reference text,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.musical_suppliers (
  id text primary key check (id ~ '^SUP-[0-9]{3,}$'),
  name text not null,
  email text not null,
  phone text,
  products_supplied text not null default '',
  brands text[] not null default '{}',
  relationship text not null default 'Good' check (relationship in ('Preferred','Good','Review Due')),
  account_manager text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.musical_restock_orders (
  id bigint generated always as identity primary key,
  supplier_id text not null references public.musical_suppliers(id),
  product_id text not null references public.musical_products(id),
  qty integer not null check (qty between 1 and 10000),
  unit_cost numeric(12,2) not null check (unit_cost >= 0),
  status text not null default 'Requested' check (status in ('Requested','Received','Cancelled')),
  requested_by text,
  requested_at timestamptz not null default now(),
  received_at timestamptz
);
create index musical_restock_status_idx on public.musical_restock_orders (status);

create table public.musical_inventory_movements (
  id bigint generated always as identity primary key,
  product_id text not null references public.musical_products(id) on delete cascade,
  delta integer not null,
  reason text not null,
  actor text not null default 'system',
  balance_after integer,
  created_at timestamptz not null default now()
);
create index musical_movements_product_idx on public.musical_inventory_movements (product_id, created_at desc);

create table public.musical_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by text
);

create table public.musical_activity_log (
  id bigint generated always as identity primary key,
  actor text not null,
  action text not null,
  entity text not null,
  entity_id text,
  detail text,
  created_at timestamptz not null default now()
);
create index musical_activity_created_idx on public.musical_activity_log (created_at desc);

create table public.musical_reports (
  id bigint generated always as identity primary key,
  name text not null,
  type text not null,
  period text not null,
  generated_by text not null,
  format text not null default 'CSV',
  row_count integer not null default 0,
  content text not null,
  created_at timestamptz not null default now()
);

-- ---------- row level security ---------------------------------------------
alter table public.musical_products enable row level security;
alter table public.musical_admins enable row level security;
alter table public.musical_customers enable row level security;
alter table public.musical_order_counters enable row level security;
alter table public.musical_orders enable row level security;
alter table public.musical_order_items enable row level security;
alter table public.musical_payments enable row level security;
alter table public.musical_suppliers enable row level security;
alter table public.musical_restock_orders enable row level security;
alter table public.musical_inventory_movements enable row level security;
alter table public.musical_settings enable row level security;
alter table public.musical_activity_log enable row level security;
alter table public.musical_reports enable row level security;

-- helper predicates (used by policies and functions)
create or replace function public.is_musical_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from musical_admins where user_id = auth.uid() and active);
$$;

create or replace function public.is_musical_manager()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from musical_admins where user_id = auth.uid() and active and role = 'Manager');
$$;

-- products: admins only on the base table (customers read the cost-free view below)
create policy "admins manage products" on public.musical_products
  for all to authenticated using (is_musical_admin()) with check (is_musical_admin());

create policy "read own admin row or manager reads all" on public.musical_admins
  for select to authenticated using (user_id = auth.uid() or is_musical_manager());

create policy "customers read own, admins manage" on public.musical_customers
  for select to authenticated using (user_id = auth.uid() or is_musical_admin());
create policy "admins write customers" on public.musical_customers
  for insert to authenticated with check (is_musical_admin());
create policy "admins update customers" on public.musical_customers
  for update to authenticated using (is_musical_admin()) with check (is_musical_admin());
create policy "admins delete customers" on public.musical_customers
  for delete to authenticated using (is_musical_admin());

create policy "owner or admin reads orders" on public.musical_orders
  for select to authenticated using (user_id = auth.uid() or is_musical_admin());

create policy "owner or admin reads items" on public.musical_order_items
  for select to authenticated using (
    exists (select 1 from musical_orders o
            where o.id = order_id and (o.user_id = auth.uid() or is_musical_admin())));

create policy "owner or admin reads payments" on public.musical_payments
  for select to authenticated using (
    exists (select 1 from musical_orders o
            where o.id = order_id and (o.user_id = auth.uid() or is_musical_admin())));

create policy "admins manage suppliers" on public.musical_suppliers
  for all to authenticated using (is_musical_admin()) with check (is_musical_admin());
create policy "admins read restocks" on public.musical_restock_orders
  for select to authenticated using (is_musical_admin());
create policy "admins read movements" on public.musical_inventory_movements
  for select to authenticated using (is_musical_admin());
create policy "admins read activity" on public.musical_activity_log
  for select to authenticated using (is_musical_admin());
create policy "admins read reports" on public.musical_reports
  for select to authenticated using (is_musical_admin());
create policy "admins read settings" on public.musical_settings
  for select to authenticated using (is_musical_admin());
-- order_counters: no policies -> nobody but SECURITY DEFINER functions can touch it

-- ---------- views -----------------------------------------------------------
-- Public catalog: no cost column, active products only. Runs as owner on purpose.
create view public.musical_store_products as
  select id, sku, name, brand, model, category, type, price, stock, badge,
         description, specs, compatible, color, rating, reviews
  from public.musical_products
  where active;

create view public.musical_public_settings as
  select key, value from public.musical_settings
  where key in ('store_name','currency','free_shipping_min','shipping_fee');

-- Admin lists: security_invoker => RLS of the caller applies.
create view public.musical_order_list with (security_invoker = true) as
  select o.id, o.ordered_at, o.status, o.channel, o.payment_method,
         pay.status as payment_status,
         c.name as customer_name, c.email as customer_email,
         o.subtotal, o.shipping_fee, o.total, o.units,
         f.name as product, f.brand, f.model, f.category,
         case when f.cnt > 1 then f.name || ' +' || (f.cnt - 1) || ' more' else f.name end as product_label,
         s.items_summary
  from public.musical_orders o
  join public.musical_customers c on c.id = o.customer_id
  left join public.musical_payments pay on pay.order_id = o.id
  left join lateral (
    select pr.name, pr.brand, pr.model, pr.category,
           (select count(*) from public.musical_order_items x where x.order_id = o.id) as cnt
    from public.musical_order_items i
    join public.musical_products pr on pr.id = i.product_id
    where i.order_id = o.id order by i.id limit 1
  ) f on true
  left join lateral (
    select string_agg(pr.name || case when i.qty > 1 then ' x' || i.qty else '' end, ', ' order by i.id) as items_summary
    from public.musical_order_items i
    join public.musical_products pr on pr.id = i.product_id
    where i.order_id = o.id
  ) s on true;

create view public.musical_customer_stats with (security_invoker = true) as
  select c.id, c.name, c.email, c.phone, c.city, c.created_at,
         count(o.id) filter (where o.status in ('Completed','Processing')) as orders,
         coalesce(sum(o.subtotal) filter (where o.status in ('Completed','Processing')), 0) as total_spent
  from public.musical_customers c
  left join public.musical_orders o on o.customer_id = c.id
  group by c.id;

create view public.musical_supplier_list with (security_invoker = true) as
  select s.id, s.name, s.email, s.phone, s.products_supplied, s.brands, s.relationship,
         s.account_manager, s.active,
         (select count(*) from public.musical_products p
           where p.active and p.brand = any (s.brands) and p.stock <= p.low_stock_at) as low_stock_skus
  from public.musical_suppliers s;

-- ---------- grants ----------------------------------------------------------
-- Supabase hands out broad default privileges; reset them, then grant the minimum.
-- (RLS above is the second lock; views are explicitly read-only.)
alter default privileges in schema public revoke all on tables from anon, authenticated;
revoke all on all tables in schema public from anon, authenticated;

grant select on public.musical_store_products, public.musical_public_settings to anon, authenticated;
grant select on public.musical_order_list, public.musical_customer_stats,
                public.musical_supplier_list to authenticated;
grant select on public.musical_products, public.musical_admins, public.musical_customers,
                public.musical_orders, public.musical_order_items, public.musical_payments,
                public.musical_suppliers, public.musical_restock_orders,
                public.musical_inventory_movements, public.musical_settings,
                public.musical_activity_log, public.musical_reports to authenticated;
grant insert, update, delete on public.musical_products, public.musical_suppliers,
                public.musical_customers to authenticated;
-- musical_order_counters: no grants at all (only SECURITY DEFINER functions touch it)

-- ============================================================================
-- FUNCTIONS. Every function starts with execute revoked from everyone; the
-- grants at the very end of this file open exactly what each role needs.
-- ============================================================================

create or replace function public.musical_pct(cur numeric, prev numeric)
returns numeric language sql immutable as $$
  select case when coalesce(prev, 0) = 0 then 0 else round((cur - prev) / prev * 100, 1) end;
$$;

create or replace function public.musical_peso(x numeric)
returns text language sql immutable as $$
  select '₱' || to_char(round(coalesce(x, 0)), 'FM999,999,999,990');
$$;

create or replace function public.musical_log(p_action text, p_entity text, p_entity_id text, p_detail text)
returns void language sql security definer set search_path = public as $$
  insert into musical_activity_log (actor, action, entity, entity_id, detail)
  values (coalesce(auth.jwt() ->> 'email', 'system'), p_action, p_entity, p_entity_id, left(p_detail, 300));
$$;

create or replace function public.musical_next_order_id()
returns text language plpgsql security definer set search_path = public as $$
declare
  v_day date := (now() at time zone 'Asia/Manila')::date;
  v_n integer;
begin
  insert into musical_order_counters (day, n) values (v_day, 1)
  on conflict (day) do update set n = musical_order_counters.n + 1
  returning musical_order_counters.n into v_n;
  return 'TXN-' || to_char(v_day, 'YYMMDD') || '-' || lpad(v_n::text, 4, '0');
end $$;

-- Validates a cart, decrements stock atomically and writes the order lines.
-- items: [{"id":"yamaha-f310","qty":2}, ...]   Prices always come from the database.
create or replace function public.musical_add_items(
  p_order_id text, p_items jsonb, out o_subtotal numeric, out o_units integer)
language plpgsql security definer set search_path = public as $$
declare
  v_row record;
  v_price numeric;
  v_cost numeric;
  v_bal integer;
begin
  o_subtotal := 0;
  o_units := 0;
  if p_items is null or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) not between 1 and 20 then
    raise exception 'invalid_items' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_items) e
    where jsonb_typeof(e) <> 'object'
       or coalesce(e ->> 'id', '') !~ '^[a-z0-9-]{2,60}$'
       or case when coalesce(e ->> 'qty', '') ~ '^[0-9]{1,2}$' then (e ->> 'qty')::int else 0 end not between 1 and 10
  ) then
    raise exception 'invalid_items' using errcode = 'P0001';
  end if;

  for v_row in
    select e ->> 'id' as pid, sum((e ->> 'qty')::int) as qty
    from jsonb_array_elements(p_items) e
    group by 1
    order by 1
  loop
    update musical_products
       set stock = stock - v_row.qty
     where id = v_row.pid and active and stock >= v_row.qty
    returning price, cost, stock into v_price, v_cost, v_bal;
    if not found then
      raise exception 'out_of_stock:%', v_row.pid using errcode = 'P0001';
    end if;
    insert into musical_order_items (order_id, product_id, qty, unit_price, unit_cost)
    values (p_order_id, v_row.pid, v_row.qty, v_price, v_cost);
    insert into musical_inventory_movements (product_id, delta, reason, actor, balance_after)
    values (v_row.pid, -v_row.qty, 'Sold · ' || p_order_id, coalesce(auth.jwt() ->> 'email', 'system'), v_bal);
    o_subtotal := o_subtotal + v_price * v_row.qty;
    o_units := o_units + v_row.qty;
  end loop;
end $$;

create or replace function public.musical_restock_items(p_order_id text, p_reason text)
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
            coalesce(auth.jwt() ->> 'email', 'system'), v_bal);
  end loop;
end $$;

-- ---------- customer-facing -------------------------------------------------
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
  insert into musical_payments (order_id, method, amount, status) values (v_oid, p_payment, v_sub + v_ship, 'Pending');
  perform musical_log('created', 'order', v_oid, 'Online order · ' || v_units || ' unit(s)');
  return jsonb_build_object('order_id', v_oid, 'total', v_sub + v_ship, 'status', 'Processing');
end $$;

create or replace function public.musical_cancel_my_order(p_order_id text)
returns void language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'sign_in_required' using errcode = 'P0001'; end if;
  perform 1 from musical_orders where id = p_order_id and user_id = v_uid and status = 'Processing' for update;
  if not found then raise exception 'not_cancellable' using errcode = 'P0001'; end if;
  update musical_orders set status = 'Cancelled', updated_at = now() where id = p_order_id;
  update musical_payments set status = 'Failed' where order_id = p_order_id;
  perform musical_restock_items(p_order_id, 'Cancelled by customer');
  perform musical_log('status_changed', 'order', p_order_id, 'Processing -> Cancelled (customer)');
end $$;

create or replace function public.musical_update_profile(
  p_name text, p_phone text, p_city text, p_address text)
returns void language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'sign_in_required' using errcode = 'P0001'; end if;
  p_name := btrim(coalesce(p_name, ''));
  p_phone := btrim(coalesce(p_phone, ''));
  if char_length(p_name) not between 2 and 100
     or (p_phone <> '' and p_phone !~ '^\+?[0-9][0-9 -]{7,17}$')
     or char_length(coalesce(p_city, '')) > 80 or char_length(coalesce(p_address, '')) > 200 then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  update musical_customers
     set name = p_name, phone = nullif(p_phone, ''), city = nullif(btrim(p_city), ''), address = nullif(btrim(p_address), '')
   where user_id = v_uid;
end $$;

-- ---------- admin: orders & sales -------------------------------------------
create or replace function public.musical_record_sale(
  p_name text, p_phone text, p_email text, p_items jsonb, p_payment text, p_status text default 'Completed')
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_cid bigint;
  v_oid text;
  v_sub numeric;
  v_units integer;
begin
  if not is_musical_admin() then raise exception 'not_authorized' using errcode = '42501'; end if;
  p_name := btrim(coalesce(p_name, ''));
  p_phone := btrim(coalesce(p_phone, ''));
  p_email := lower(btrim(coalesce(p_email, '')));
  if char_length(p_name) not between 2 and 100
     or (p_phone <> '' and p_phone !~ '^\+?[0-9][0-9 -]{7,17}$')
     or (p_email <> '' and p_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')
     or p_payment not in ('Cash', 'GCash', 'Credit/Debit Card', 'Bank Transfer')
     or p_status not in ('Processing', 'Completed') then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;

  if p_email <> '' then
    select id into v_cid from musical_customers where lower(email) = p_email;
  end if;
  if v_cid is null then
    insert into musical_customers (name, email, phone) values (p_name, nullif(p_email, ''), nullif(p_phone, ''))
    returning id into v_cid;
  end if;

  v_oid := musical_next_order_id();
  insert into musical_orders (id, customer_id, status, channel, payment_method, subtotal, shipping_fee, total, units,
                              ship_name, ship_phone)
  values (v_oid, v_cid, p_status, 'In-store', p_payment, 0, 0, 0, 1, p_name, nullif(p_phone, ''));
  select o_subtotal, o_units into v_sub, v_units from musical_add_items(v_oid, p_items);
  update musical_orders set subtotal = v_sub, total = v_sub, units = v_units where id = v_oid;
  insert into musical_payments (order_id, method, amount, status, paid_at)
  values (v_oid, p_payment, v_sub, case when p_status = 'Completed' then 'Paid' else 'Pending' end,
          case when p_status = 'Completed' then now() end);
  perform musical_log('created', 'order', v_oid, 'In-store ' || lower(p_status) || ' sale · ' || v_units || ' unit(s)');
  return jsonb_build_object('order_id', v_oid, 'total', v_sub, 'status', p_status);
end $$;

create or replace function public.musical_set_order_status(p_order_id text, p_status text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_old text;
begin
  if not is_musical_admin() then raise exception 'not_authorized' using errcode = '42501'; end if;
  select status into v_old from musical_orders where id = p_order_id for update;
  if not found then raise exception 'order_not_found' using errcode = 'P0001'; end if;
  if not ((v_old = 'Processing' and p_status in ('Completed', 'Cancelled'))
       or (v_old = 'Completed' and p_status = 'Refunded')) then
    raise exception 'invalid_transition' using errcode = 'P0001';
  end if;
  update musical_orders set status = p_status, updated_at = now() where id = p_order_id;
  if p_status = 'Completed' then
    update musical_payments set status = 'Paid', paid_at = now() where order_id = p_order_id;
  elsif p_status = 'Cancelled' then
    update musical_payments set status = 'Failed' where order_id = p_order_id;
    perform musical_restock_items(p_order_id, 'Order cancelled');
  elsif p_status = 'Refunded' then
    update musical_payments set status = 'Refunded' where order_id = p_order_id;
    perform musical_restock_items(p_order_id, 'Order refunded');
  end if;
  perform musical_log('status_changed', 'order', p_order_id, v_old || ' -> ' || p_status);
  return jsonb_build_object('order_id', p_order_id, 'status', p_status);
end $$;

-- ---------- admin: inventory & suppliers ------------------------------------
create or replace function public.musical_adjust_stock(p_product_id text, p_delta integer, p_reason text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_bal integer;
begin
  if not is_musical_admin() then raise exception 'not_authorized' using errcode = '42501'; end if;
  p_reason := btrim(coalesce(p_reason, ''));
  if p_delta is null or p_delta = 0 or abs(p_delta) > 10000 or char_length(p_reason) not between 2 and 120 then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  update musical_products set stock = stock + p_delta where id = p_product_id and stock + p_delta >= 0
  returning stock into v_bal;
  if not found then raise exception 'invalid_adjustment' using errcode = 'P0001'; end if;
  insert into musical_inventory_movements (product_id, delta, reason, actor, balance_after)
  values (p_product_id, p_delta, p_reason, coalesce(auth.jwt() ->> 'email', 'system'), v_bal);
  perform musical_log('stock_adjusted', 'inventory', p_product_id, p_delta || ' · ' || p_reason);
  return jsonb_build_object('product_id', p_product_id, 'stock', v_bal);
end $$;

create or replace function public.musical_create_restock(
  p_supplier_id text, p_product_id text, p_qty integer, p_unit_cost numeric default null)
returns bigint language plpgsql security definer set search_path = public as $$
declare v_cost numeric; v_id bigint;
begin
  if not is_musical_admin() then raise exception 'not_authorized' using errcode = '42501'; end if;
  if p_qty is null or p_qty not between 1 and 10000 or (p_unit_cost is not null and p_unit_cost < 0) then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  if not exists (select 1 from musical_suppliers where id = p_supplier_id and active) then
    raise exception 'supplier_not_found' using errcode = 'P0001';
  end if;
  select coalesce(p_unit_cost, cost) into v_cost from musical_products where id = p_product_id;
  if v_cost is null then raise exception 'product_not_found' using errcode = 'P0001'; end if;
  insert into musical_restock_orders (supplier_id, product_id, qty, unit_cost, requested_by)
  values (p_supplier_id, p_product_id, p_qty, v_cost, coalesce(auth.jwt() ->> 'email', 'system'))
  returning id into v_id;
  perform musical_log('restock_requested', 'inventory', p_product_id, p_qty || ' unit(s) from ' || p_supplier_id);
  return v_id;
end $$;

create or replace function public.musical_receive_restock(p_id bigint)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_row musical_restock_orders%rowtype; v_bal integer;
begin
  if not is_musical_admin() then raise exception 'not_authorized' using errcode = '42501'; end if;
  select * into v_row from musical_restock_orders where id = p_id and status = 'Requested' for update;
  if not found then raise exception 'not_receivable' using errcode = 'P0001'; end if;
  update musical_restock_orders set status = 'Received', received_at = now() where id = p_id;
  update musical_products set stock = stock + v_row.qty, cost = v_row.unit_cost where id = v_row.product_id
  returning stock into v_bal;
  insert into musical_inventory_movements (product_id, delta, reason, actor, balance_after)
  values (v_row.product_id, v_row.qty, 'Restock received · ' || v_row.supplier_id,
          coalesce(auth.jwt() ->> 'email', 'system'), v_bal);
  perform musical_log('restock_received', 'inventory', v_row.product_id, v_row.qty || ' unit(s)');
  return jsonb_build_object('product_id', v_row.product_id, 'stock', v_bal);
end $$;

create or replace function public.musical_cancel_restock(p_id bigint)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_musical_admin() then raise exception 'not_authorized' using errcode = '42501'; end if;
  update musical_restock_orders set status = 'Cancelled' where id = p_id and status = 'Requested';
  if not found then raise exception 'not_cancellable' using errcode = 'P0001'; end if;
  perform musical_log('restock_cancelled', 'inventory', p_id::text, 'Restock order cancelled');
end $$;

-- ---------- manager: staff & settings ---------------------------------------
create or replace function public.musical_set_staff(p_user_id uuid, p_role text, p_active boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_musical_manager() then raise exception 'not_authorized' using errcode = '42501'; end if;
  if p_role not in ('Manager', 'Staff') then raise exception 'invalid_input' using errcode = 'P0001'; end if;
  if p_user_id = auth.uid() and (p_role <> 'Manager' or not p_active) then
    raise exception 'cannot_demote_self' using errcode = 'P0001';
  end if;
  update musical_admins set role = p_role, active = p_active where user_id = p_user_id;
  if not found then raise exception 'staff_not_found' using errcode = 'P0001'; end if;
  perform musical_log('staff_updated', 'staff', p_user_id::text, p_role || (case when p_active then '' else ' (deactivated)' end));
end $$;

create or replace function public.musical_update_setting(p_key text, p_value jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_musical_manager() then raise exception 'not_authorized' using errcode = '42501'; end if;
  if p_key not in ('store_name', 'store_address', 'currency', 'tax_rate', 'free_shipping_min',
                   'shipping_fee') or p_value is null then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  if p_key in ('tax_rate', 'free_shipping_min', 'shipping_fee')
     and (jsonb_typeof(p_value) <> 'number' or (p_value #>> '{}')::numeric < 0) then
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

-- ---------- reporting -------------------------------------------------------
create or replace function public.musical_display_name(p_brand text, p_name text)
returns text language sql immutable as $$
  select case when p_name ilike p_brand || '%' then p_name else p_brand || ' ' || p_name end;
$$;

create or replace function public.musical_period_totals(p_s timestamptz, p_e timestamptz)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'revenue',      coalesce(sum(subtotal) filter (where status in ('Completed','Processing')), 0),
    'units',        coalesce(sum(units)    filter (where status in ('Completed','Processing')), 0),
    'purchases',    count(*) filter (where status in ('Completed','Processing')),
    'transactions', count(*))
  from musical_orders where ordered_at >= p_s and ordered_at < p_e;
$$;

create or replace function public.musical_product_totals(p_s timestamptz, p_e timestamptz)
returns table (product_id text, units bigint, rev numeric)
language sql stable security definer set search_path = public as $$
  select i.product_id, sum(i.qty)::bigint, sum(i.qty * i.unit_price)
  from musical_order_items i join musical_orders o on o.id = i.order_id
  where o.status in ('Completed','Processing') and o.ordered_at >= p_s and o.ordered_at < p_e
  group by i.product_id;
$$;

-- Everything the admin dashboard shows, in the exact shape of the Figma DashboardState.
-- Definitions (taken from the design): revenue = product sales of Completed+Processing orders
-- (excl. shipping); Purchases = number of such orders; Transactions = all orders in the window
-- (any status); chart "purchases" = cost of goods of those sales. Windows are "to date" and are
-- compared with the equivalent elapsed window of the previous period. Times are Asia/Manila.
create or replace function public.musical_dashboard(
  p_period text default 'month', p_from date default null, p_to date default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_now timestamp := now() at time zone 'Asia/Manila';
  v_start timestamp; v_end timestamp; v_pstart timestamp; v_pend timestamp;
  v_int interval;
  v_bucket text; v_fmt text; v_range text; v_vs text; v_cmp text;
  v_first timestamp; v_last timestamp; v_step interval; v_days integer;
  v_s timestamptz; v_e timestamptz; v_ps timestamptz; v_pe timestamptz;
  v_cur jsonb; v_prv jsonb;
  v_rev numeric; v_prev_rev numeric; v_units numeric; v_prev_units numeric;
  v_pur numeric; v_prev_pur numeric; v_txn_n numeric; v_prev_txn_n numeric;
  v_aov numeric; v_prev_aov numeric;
  v_chart jsonb; v_cats jsonb; v_top jsonb; v_weekly jsonb; v_txn jsonb; v_decl jsonb;
  v_best text; v_fast text; v_low text; v_topcat text; v_declcount integer;
begin
  if not is_musical_admin() then raise exception 'not_authorized' using errcode = '42501'; end if;

  if p_period = 'custom' then
    if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 4000 then
      raise exception 'invalid_range' using errcode = 'P0001';
    end if;
    v_start := p_from::timestamp;
    v_end := (p_to + 1)::timestamp;
    v_pend := v_start;
    v_pstart := v_start - (v_end - v_start);
    v_days := p_to - p_from + 1;
    v_bucket := case when v_days <= 31 then 'day' when v_days <= 180 then 'week'
                     when v_days <= 1095 then 'month' else 'year' end;
    v_fmt := case v_bucket when 'month' then 'FMMon YY' when 'year' then 'YYYY' else 'FMMon FMDD' end;
    v_range := to_char(v_start, 'FMMon FMDD, YYYY') || ' – ' || to_char(p_to::timestamp, 'FMMon FMDD, YYYY');
    v_vs := 'vs previous period';
    v_cmp := 'Custom Range vs Previous Period';
  else
    if p_period = 'day' then
      v_start := date_trunc('day', v_now); v_int := interval '1 day';
      v_bucket := 'hour'; v_fmt := 'FMHH12 AM';
      v_range := to_char(v_start, 'FMMon FMDD, YYYY');
      v_vs := 'vs yesterday'; v_cmp := 'This Day vs Previous Day';
    elsif p_period = 'week' then
      v_start := date_trunc('week', v_now); v_int := interval '7 days';
      v_bucket := 'day'; v_fmt := 'Dy';
      v_range := to_char(v_start, 'FMMon FMDD') || ' – ' || to_char(v_start + interval '6 days', 'FMMon FMDD, YYYY');
      v_vs := 'vs last week'; v_cmp := 'This Week vs Previous Week';
    elsif p_period = 'month' then
      v_start := date_trunc('month', v_now); v_int := interval '1 month';
      v_bucket := 'day'; v_fmt := 'FMMon FMDD';
      v_range := to_char(v_start, 'FMMonth YYYY');
      v_vs := 'vs last month'; v_cmp := 'This Month vs Previous Month';
    elsif p_period = 'year' then
      v_start := date_trunc('year', v_now); v_int := interval '1 year';
      v_bucket := 'month'; v_fmt := 'FMMon';
      v_range := 'Jan – ' || to_char(v_now, 'FMMon YYYY');
      v_vs := 'vs last year'; v_cmp := 'This Year vs Last Year';
    elsif p_period = 'fiveyears' then
      v_start := date_trunc('year', v_now) - interval '4 years'; v_int := interval '5 years';
      v_bucket := 'year'; v_fmt := 'YYYY';
      v_range := 'Jan ' || to_char(v_start, 'YYYY') || ' – ' || to_char(v_now, 'FMMon YYYY');
      v_vs := 'vs prior 5 years'; v_cmp := 'Past Five Years vs Prior Five Years';
    else
      raise exception 'invalid_period' using errcode = 'P0001';
    end if;
    v_end := v_now + interval '1 second';
    v_pstart := v_start - v_int;
    v_pend := v_end - v_int;
  end if;

  v_s := v_start at time zone 'Asia/Manila';
  v_e := v_end at time zone 'Asia/Manila';
  v_ps := v_pstart at time zone 'Asia/Manila';
  v_pe := v_pend at time zone 'Asia/Manila';

  -- KPI totals ---------------------------------------------------------------
  v_cur := musical_period_totals(v_s, v_e);
  v_prv := musical_period_totals(v_ps, v_pe);
  v_rev := (v_cur ->> 'revenue')::numeric;        v_prev_rev := (v_prv ->> 'revenue')::numeric;
  v_units := (v_cur ->> 'units')::numeric;        v_prev_units := (v_prv ->> 'units')::numeric;
  v_pur := (v_cur ->> 'purchases')::numeric;      v_prev_pur := (v_prv ->> 'purchases')::numeric;
  v_txn_n := (v_cur ->> 'transactions')::numeric; v_prev_txn_n := (v_prv ->> 'transactions')::numeric;
  v_aov := case when v_pur > 0 then round(v_rev / v_pur) else 0 end;
  v_prev_aov := case when v_prev_pur > 0 then round(v_prev_rev / v_prev_pur) else 0 end;

  -- Revenue / purchases chart ------------------------------------------------
  v_step := case v_bucket when 'hour' then interval '1 hour' when 'day' then interval '1 day'
                          when 'week' then interval '7 days' when 'month' then interval '1 month'
                          else interval '1 year' end;
  if v_bucket = 'hour' then
    v_first := v_start + interval '8 hours';
    v_last := least(v_start + interval '21 hours', date_trunc('hour', v_now));
  else
    v_first := date_trunc(v_bucket, v_start);
    v_last := date_trunc(v_bucket, least(v_end - interval '1 second', v_now));
  end if;
  if v_last < v_first then v_last := v_first; end if;

  select coalesce(jsonb_agg(jsonb_build_object(
           'label', to_char(b.bs, v_fmt), 'revenue', coalesce(r.rev, 0), 'purchases', coalesce(r.cogs, 0))
           order by b.bs), '[]'::jsonb)
    into v_chart
  from generate_series(v_first, v_last, v_step) as b(bs)
  left join (
    select least(greatest(date_trunc(v_bucket, x.lt), v_first), v_last) as bs,
           sum(x.subtotal) as rev, sum(x.cogs) as cogs
    from (
      select (o.ordered_at at time zone 'Asia/Manila') as lt, o.subtotal,
             (select coalesce(sum(i.qty * i.unit_cost), 0) from musical_order_items i where i.order_id = o.id) as cogs
      from musical_orders o
      where o.status in ('Completed','Processing') and o.ordered_at >= v_s and o.ordered_at < v_e
    ) x
    group by 1
  ) r on r.bs = b.bs;

  -- Sales by category --------------------------------------------------------
  select coalesce(jsonb_agg(jsonb_build_object(
           'name', u.category, 'amount', u.amt,
           'value', case when u.tot > 0 then round(u.amt / u.tot * 100, 1) else 0 end)
           order by u.amt desc), '[]'::jsonb)
    into v_cats
  from (
    select t.category, t.amt, sum(t.amt) over () as tot
    from (
      select pr.category, sum(i.qty * i.unit_price) as amt
      from musical_order_items i
      join musical_orders o on o.id = i.order_id
      join musical_products pr on pr.id = i.product_id
      where o.status in ('Completed','Processing') and o.ordered_at >= v_s and o.ordered_at < v_e
      group by pr.category
    ) t
  ) u;

  -- Top products -------------------------------------------------------------
  select coalesce(jsonb_agg(jsonb_build_object(
           'rank', t.rn, 'name', t.disp, 'category', t.category, 'units', t.units, 'revenue', t.rev,
           'pct', case when v_rev > 0 then round(t.rev / v_rev * 100, 1) else 0 end,
           'trend', t.trend) order by t.rn), '[]'::jsonb)
    into v_top
  from (
    select row_number() over (order by c.units desc, c.rev desc, pr.name) as rn,
           musical_display_name(pr.brand, pr.name) as disp, pr.category, c.units, c.rev,
           case when coalesce(p.units, 0) = 0 or c.units > p.units * 1.05 then 'up'
                when c.units < p.units * 0.95 then 'down' else 'flat' end as trend
    from musical_product_totals(v_s, v_e) c
    join musical_products pr on pr.id = c.product_id
    left join musical_product_totals(v_ps, v_pe) p on p.product_id = c.product_id
    order by 1
    limit 8
  ) t;

  -- Insights -----------------------------------------------------------------
  select musical_display_name(pr.brand, pr.name) into v_best
  from musical_product_totals(v_s, v_e) c join musical_products pr on pr.id = c.product_id
  order by c.units desc, c.rev desc limit 1;

  select musical_display_name(pr.brand, pr.name) into v_fast
  from musical_product_totals(v_s, v_e) c
  join musical_products pr on pr.id = c.product_id
  left join musical_product_totals(v_ps, v_pe) p on p.product_id = c.product_id
  order by (c.units - coalesce(p.units, 0)) desc, c.rev desc limit 1;

  select musical_display_name(pr.brand, pr.name) into v_low
  from musical_product_totals(v_s, v_e) c join musical_products pr on pr.id = c.product_id
  order by c.units asc, c.rev asc limit 1;

  v_best := coalesce(v_best, 'No sales');
  v_fast := coalesce(v_fast, 'No sales');
  v_low := coalesce(v_low, 'No sales');
  v_topcat := coalesce(v_cats -> 0 ->> 'name', 'No sales');

  select count(*) into v_declcount
  from musical_product_totals(v_ps, v_pe) p
  left join musical_product_totals(v_s, v_e) c on c.product_id = p.product_id
  where coalesce(c.units, 0) < p.units * 0.8;

  select coalesce(jsonb_agg(d.disp order by d.lost desc), '[]'::jsonb) into v_decl
  from (
    select musical_display_name(pr.brand, pr.name) as disp, p.units - coalesce(c.units, 0) as lost
    from musical_product_totals(v_ps, v_pe) p
    left join musical_product_totals(v_s, v_e) c on c.product_id = p.product_id
    join musical_products pr on pr.id = p.product_id
    where coalesce(c.units, 0) < p.units * 0.8
    order by 2 desc
    limit 3
  ) d;

  -- Week-by-week comparison (month view only) --------------------------------
  if p_period = 'month' then
    with s as (
      select (o.ordered_at at time zone 'Asia/Manila') as lt, o.subtotal
      from musical_orders o
      where o.status in ('Completed','Processing') and o.ordered_at >= v_ps and o.ordered_at < v_e
    ),
    w as (select generate_series(1, ((extract(day from v_now)::int - 1) / 7) + 1) as wk)
    select coalesce(jsonb_agg(jsonb_build_object(
             'week', 'Week ' || w.wk,
             'current', coalesce((select sum(s.subtotal) from s
                                   where s.lt >= v_start and s.lt < v_end
                                     and ((extract(day from s.lt)::int - 1) / 7) + 1 = w.wk), 0),
             'previous', coalesce((select sum(s.subtotal) from s
                                   where s.lt >= v_pstart and s.lt < v_pend
                                     and ((extract(day from s.lt)::int - 1) / 7) + 1 = w.wk), 0))
             order by w.wk), '[]'::jsonb)
      into v_weekly
    from w;
  end if;

  -- Recent orders (all statuses) ---------------------------------------------
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', t.id,
           'date', to_char(t.ordered_at at time zone 'Asia/Manila', 'FMMon FMDD, YYYY FMHH12:MI AM'),
           'customer', t.customer, 'product', t.product_label, 'brand', t.brand, 'model', t.model,
           'category', t.category, 'qty', t.units, 'total', t.total, 'status', t.status)
           order by t.ordered_at desc), '[]'::jsonb)
    into v_txn
  from (
    select l.id, l.ordered_at, l.customer_name as customer, l.product_label, l.brand, l.model,
           l.category, l.units, l.total, l.status
    from musical_order_list l
    where l.ordered_at >= v_s and l.ordered_at < v_e
    order by l.ordered_at desc
    limit 40
  ) t;

  return jsonb_build_object(
    'rangeLabel', v_range,
    'vsLabel', v_vs,
    'kpi', jsonb_build_object(
      'totalSales', v_units, 'totalPurchases', v_pur, 'totalRevenue', v_rev,
      'transactions', v_txn_n, 'aov', v_aov, 'bestSeller', v_best,
      'salesChange', musical_pct(v_units, v_prev_units),
      'purchasesChange', musical_pct(v_pur, v_prev_pur),
      'revenueChange', musical_pct(v_rev, v_prev_rev),
      'transactionsChange', musical_pct(v_txn_n, v_prev_txn_n),
      'aovChange', musical_pct(v_aov, v_prev_aov)),
    'chartData', v_chart,
    'categories', v_cats,
    'topProducts', v_top,
    'comparison', jsonb_build_array(
      jsonb_build_object('label', 'Revenue', 'current', v_rev, 'previous', v_prev_rev),
      jsonb_build_object('label', 'Purchases', 'current', v_pur, 'previous', v_prev_pur),
      jsonb_build_object('label', 'Transactions', 'current', v_txn_n, 'previous', v_prev_txn_n),
      jsonb_build_object('label', 'Avg. Order', 'current', v_aov, 'previous', v_prev_aov)),
    'comparisonLabel', v_cmp,
    'weeklyComparison', v_weekly,
    'insights', jsonb_build_object(
      'mostPurchased', v_best, 'fastestSelling', v_fast, 'lowestSelling', v_low,
      'highestRevenueCategory', v_topcat, 'productsSold', v_units,
      'decliningProducts', v_decl, 'decliningCount', v_declcount),
    'transactions', v_txn);
end $$;

-- Counters used by the admin pages (stats cards) and the header notifications.
create or replace function public.musical_admin_stats()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_local timestamp := now() at time zone 'Asia/Manila';
  v_ys timestamptz := date_trunc('year', v_local) at time zone 'Asia/Manila';
  v_pys timestamptz := (date_trunc('year', v_local) - interval '1 year') at time zone 'Asia/Manila';
  v_pnow timestamptz := (v_local - interval '1 year') at time zone 'Asia/Manila';
  v_ms timestamptz := date_trunc('month', v_local) at time zone 'Asia/Manila';
  v_rev numeric; v_units numeric; v_cnt bigint; v_prev numeric;
begin
  if not is_musical_admin() then raise exception 'not_authorized' using errcode = '42501'; end if;
  select coalesce(sum(subtotal), 0), coalesce(sum(units), 0), count(*)
    into v_rev, v_units, v_cnt
  from musical_orders where status in ('Completed','Processing') and ordered_at >= v_ys;
  select coalesce(sum(subtotal), 0) into v_prev
  from musical_orders where status in ('Completed','Processing') and ordered_at >= v_pys and ordered_at < v_pnow;

  return jsonb_build_object(
    'products', jsonb_build_object(
      'total', (select count(*) from musical_products),
      'active', (select count(*) from musical_products where active),
      'outOfStock', (select count(*) from musical_products where active and stock = 0),
      'avgPrice', (select coalesce(round(avg(price)), 0) from musical_products where active)),
    'inventory', jsonb_build_object(
      'skus', (select count(*) from musical_products where active),
      'lowStock', (select count(*) from musical_products where active and stock <= low_stock_at),
      'reorderPending', (select count(*) from musical_restock_orders where status = 'Requested'),
      'warehouseValue', (select coalesce(sum(stock * cost), 0) from musical_products)),
    'suppliers', jsonb_build_object(
      'active', (select count(*) from musical_suppliers where active),
      'preferred', (select count(*) from musical_suppliers where active and relationship = 'Preferred'),
      'followups', (select count(*) from musical_products p
                     where p.active and p.stock <= p.low_stock_at
                       and exists (select 1 from musical_suppliers s where s.active and p.brand = any (s.brands))),
      'pendingRestocks', (select count(*) from musical_restock_orders where status = 'Requested')),
    'orders', jsonb_build_object(
      'total', (select count(*) from musical_orders),
      'completed', (select count(*) from musical_orders where status = 'Completed'),
      'processing', (select count(*) from musical_orders where status = 'Processing'),
      'cancelledRefunded', (select count(*) from musical_orders where status in ('Cancelled','Refunded'))),
    'sales', jsonb_build_object(
      'ytdRevenue', v_rev, 'unitsSold', v_units,
      'avgOrder', case when v_cnt > 0 then round(v_rev / v_cnt) else 0 end,
      'growth', musical_pct(v_rev, v_prev)),
    'customers', jsonb_build_object(
      'total', (select count(*) from musical_customers),
      'newThisMonth', (select count(*) from musical_customers where created_at >= v_ms),
      'repeat', (select count(*) from (select customer_id from musical_orders
                  where status in ('Completed','Processing') group by customer_id having count(*) >= 2) r),
      'avgLtv', (select coalesce(round(avg(t.s)), 0) from (select sum(subtotal) as s from musical_orders
                  where status in ('Completed','Processing') group by customer_id) t)),
    'reports', jsonb_build_object(
      'generated', (select count(*) from musical_reports),
      'last', (select to_char(max(created_at) at time zone 'Asia/Manila', 'FMMon FMDD') from musical_reports)),
    'staff', jsonb_build_object(
      'accounts', (select count(*) from musical_admins where active),
      'roles', (select count(distinct role) from musical_admins where active)));
end $$;

-- Rows for the Reports page. Returns {columns:[...], rows:[[...]]} (jsonb objects lose key order).
create or replace function public.musical_report_data(p_type text, p_from date default null, p_to date default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_s timestamptz; v_e timestamptz; v_cols jsonb; v_rows jsonb;
begin
  if not is_musical_admin() then raise exception 'not_authorized' using errcode = '42501'; end if;
  if p_type in ('sales', 'top_products') then
    if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 4000 then
      raise exception 'invalid_range' using errcode = 'P0001';
    end if;
    v_s := p_from::timestamp at time zone 'Asia/Manila';
    v_e := (p_to + 1)::timestamp at time zone 'Asia/Manila';
  end if;

  if p_type = 'sales' then
    v_cols := jsonb_build_array('Order ID','Date','Customer','Items','Units','Subtotal','Shipping','Total',
                                'Payment','Payment Status','Status');
    select coalesce(jsonb_agg(jsonb_build_array(
             x.id, to_char(x.ordered_at at time zone 'Asia/Manila', 'YYYY-MM-DD HH24:MI'), x.customer_name,
             x.items_summary, x.units, x.subtotal, x.shipping_fee, x.total, x.payment_method,
             x.payment_status, x.status) order by x.ordered_at desc), '[]'::jsonb)
      into v_rows
    from (select * from musical_order_list where ordered_at >= v_s and ordered_at < v_e
          order by ordered_at desc limit 20000) x;
  elsif p_type = 'top_products' then
    v_cols := jsonb_build_array('Rank','SKU','Product','Category','Units Sold','Revenue');
    select coalesce(jsonb_agg(jsonb_build_array(t.rn, t.sku, t.disp, t.category, t.units, t.rev) order by t.rn), '[]'::jsonb)
      into v_rows
    from (select row_number() over (order by c.units desc, c.rev desc) as rn, pr.sku,
                 musical_display_name(pr.brand, pr.name) as disp, pr.category, c.units, c.rev
          from musical_product_totals(v_s, v_e) c join musical_products pr on pr.id = c.product_id) t;
  elsif p_type in ('inventory', 'low_stock') then
    v_cols := jsonb_build_array('SKU','Product','Category','On Hand','Reorder Point','Unit Cost','Stock Value','Status');
    select coalesce(jsonb_agg(jsonb_build_array(
             p.sku, musical_display_name(p.brand, p.name), p.category, p.stock, p.low_stock_at, p.cost,
             p.stock * p.cost,
             case when p.stock = 0 then 'Out of Stock' when p.stock <= p.low_stock_at then 'Low Stock' else 'Sufficient' end)
             order by p.sku), '[]'::jsonb)
      into v_rows
    from musical_products p
    where p.active and (p_type = 'inventory' or p.stock <= p.low_stock_at);
  elsif p_type = 'customers' then
    v_cols := jsonb_build_array('Customer ID','Name','Email','Phone','City','Orders','Total Spent','Joined');
    select coalesce(jsonb_agg(jsonb_build_array(
             'CUS-' || lpad(c.id::text, 5, '0'), c.name, c.email, c.phone, c.city, c.orders, c.total_spent,
             to_char(c.created_at at time zone 'Asia/Manila', 'YYYY-MM-DD')) order by c.total_spent desc), '[]'::jsonb)
      into v_rows
    from musical_customer_stats c;
  else
    raise exception 'invalid_report' using errcode = 'P0001';
  end if;
  return jsonb_build_object('columns', v_cols, 'rows', v_rows);
end $$;

create or replace function public.musical_save_report(
  p_name text, p_type text, p_period text, p_content text, p_rows integer)
returns bigint language plpgsql security definer set search_path = public as $$
declare v_id bigint;
begin
  if not is_musical_admin() then raise exception 'not_authorized' using errcode = '42501'; end if;
  if char_length(btrim(coalesce(p_name, ''))) not between 2 and 120
     or char_length(coalesce(p_content, '')) not between 1 and 5000000 then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  insert into musical_reports (name, type, period, generated_by, row_count, content)
  values (btrim(p_name), left(p_type, 40), left(p_period, 60), coalesce(auth.jwt() ->> 'email', 'system'),
          greatest(coalesce(p_rows, 0), 0), p_content)
  returning id into v_id;
  perform musical_log('report_generated', 'report', v_id::text, p_name);
  return v_id;
end $$;

-- ---------- feed for the SZKC super admin (service_role only) ----------------
-- Super-admin feed. Uses the SAME rule as musical_dashboard: revenue, orders, units and
-- customers come from Completed + Processing orders (product subtotal, excl. shipping).
-- `daily` gives one row per Manila day for the last 800 days so the super admin can sum
-- exact windows (This week, Last 7 days, ...) instead of pro-rating the monthly rows.
create or replace function public.musical_feed()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if coalesce(auth.role(), 'service_role') <> 'service_role' then
    raise exception 'not_authorized' using errcode = '42501';
  end if;
  return (
    with done as (select * from musical_orders where status in ('Completed','Processing')),
    ci as (select i.product_id, i.qty, i.unit_price, i.unit_cost, i.order_id
             from musical_order_items i join done d on d.id = i.order_id),
    per_product as (
      select p.id, p.name, p.brand, p.model,
             coalesce(sum(ci.qty), 0) as units,
             coalesce(sum(ci.qty * ci.unit_price), 0) as gross,
             count(distinct ci.order_id) as orders
      from musical_products p left join ci on ci.product_id = p.id
      group by p.id
    ),
    per_month as (
      select to_char(ordered_at at time zone 'Asia/Manila', 'YYYY-MM') as month,
             sum(subtotal) as gross, count(*) as orders
      from done group by 1
    ),
    per_day as (
      select (ordered_at at time zone 'Asia/Manila')::date as day,
             sum(subtotal) as gross, count(*) as orders
      from done
      where (ordered_at at time zone 'Asia/Manila')::date >= (now() at time zone 'Asia/Manila')::date - 799
      group by 1
    )
    select jsonb_build_object(
      'currency', 'PHP',
      'start', (select min((ordered_at at time zone 'Asia/Manila')::date) from done),
      'end', (select max((ordered_at at time zone 'Asia/Manila')::date) from done),
      'grossSales', (select coalesce(sum(subtotal), 0) from done),
      'completedOrders', (select count(*) from done),
      'unitsSold', (select coalesce(sum(units), 0) from done),
      'activeCustomers', (select count(distinct customer_id) from done),
      'lowStockAlerts', (select count(*) from musical_products where active and stock <= low_stock_at),
      'grossProfitMargin', (select round(sum(qty * (unit_price - unit_cost)) / nullif(sum(qty * unit_price), 0) * 100, 1) from ci),
      'payments', (select coalesce(jsonb_object_agg(status, n), '{}'::jsonb)
                     from (select status, count(*) as n from musical_payments group by status) q),
      'products', (select coalesce(jsonb_agg(jsonb_build_object(
                      'productId', id, 'productName', musical_display_name(brand, name), 'model', model,
                      'unitsSold', units, 'completedOrders', orders, 'grossSales', gross)
                      order by gross desc), '[]'::jsonb) from per_product),
      'monthly', (select coalesce(jsonb_agg(jsonb_build_object(
                      'month', month, 'grossSales', gross, 'orders', orders) order by month), '[]'::jsonb)
                    from per_month),
      'daily', (select coalesce(jsonb_agg(jsonb_build_object(
                      'day', to_char(day, 'YYYY-MM-DD'), 'grossSales', gross, 'orders', orders)
                      order by day), '[]'::jsonb)
                    from per_day),
      'detail', jsonb_build_object(
        'orders', (select coalesce(jsonb_agg(jsonb_build_object(
                      'id', l.id, 'customer', l.customer_name, 'organization', 'Instruments Division',
                      'date', to_char(l.ordered_at at time zone 'Asia/Manila', 'YYYY-MM-DD'),
                      'amount', musical_peso(l.total),
                      'status', case l.status when 'Completed' then 'Paid' else l.status end)
                      order by l.ordered_at desc), '[]'::jsonb)
                   from (select * from musical_order_list order by ordered_at desc limit 200) l),
        'inventory', (select coalesce(jsonb_agg(jsonb_build_object(
                      'sku', p.sku, 'item', musical_display_name(p.brand, p.name),
                      'organization', 'Instruments Division', 'department', p.category,
                      'stock', p.stock, 'reorder', p.low_stock_at,
                      'status', case when p.stock = 0 then 'Critical' else 'Low stock' end)
                      order by p.stock), '[]'::jsonb)
                   from musical_products p where p.active and p.stock <= p.low_stock_at),
        'customers', (select coalesce(jsonb_agg(jsonb_build_object(
                      'name', c.name, 'email', coalesce(c.email, ''), 'organization', 'Instruments Division',
                      'orders', c.orders, 'lifetimeValue', musical_peso(c.total_spent),
                      'status', 'Active') order by c.total_spent desc), '[]'::jsonb)
                   from (select * from musical_customer_stats where orders > 0
                          order by total_spent desc limit 200) c),
        'activities', (select coalesce(jsonb_agg(jsonb_build_object(
                      'action', replace(a.action, '_', ' '), 'user', a.actor,
                      'target', coalesce(a.entity_id, a.entity),
                      'time', to_char(a.created_at at time zone 'Asia/Manila', 'YYYY-MM-DD HH24:MI'),
                      'type', case when a.entity in ('inventory', 'product') then 'Inventory' else 'Sales' end)
                      order by a.created_at desc), '[]'::jsonb)
                   from (select * from musical_activity_log order by created_at desc limit 100) a)
      )
    )
  );
end $$;

-- ---------- execute grants (default: nobody) ----------------------------------
revoke all on all functions in schema public from public, anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

-- used inside RLS policies and views
grant execute on function public.is_musical_admin(), public.is_musical_manager() to anon, authenticated;
-- customers
grant execute on function public.musical_place_order(jsonb, text, text, text, text, text, text, text),
                          public.musical_cancel_my_order(text),
                          public.musical_update_profile(text, text, text, text) to authenticated;
-- admins/managers (each function re-checks is_musical_admin()/is_musical_manager())
grant execute on function public.musical_dashboard(text, date, date),
                          public.musical_admin_stats(),
                          public.musical_report_data(text, date, date),
                          public.musical_save_report(text, text, text, text, integer),
                          public.musical_record_sale(text, text, text, jsonb, text, text),
                          public.musical_set_order_status(text, text),
                          public.musical_adjust_stock(text, integer, text),
                          public.musical_create_restock(text, text, integer, numeric),
                          public.musical_receive_restock(bigint),
                          public.musical_cancel_restock(bigint),
                          public.musical_set_staff(uuid, text, boolean),
                          public.musical_update_setting(text, jsonb) to authenticated;
-- the super-admin feed: service role only
grant execute on function public.musical_feed() to service_role;
-- pure helpers (no data access)
grant execute on function public.musical_pct(numeric, numeric), public.musical_peso(numeric),
                          public.musical_display_name(text, text) to authenticated, service_role;
