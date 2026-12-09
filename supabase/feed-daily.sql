-- Run once in the Supabase SQL editor of the MUSICAL project (2026-12-10).
-- Updates the super-admin feed so it matches the musical dashboard:
--   * revenue / orders / units / customers count Completed + Processing orders
--   * new `daily` rows let the super admin sum exact windows (This week, Last 7 days, ...)
-- Safe to re-run. Same fields as before plus `daily`; nothing else changes.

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

grant execute on function public.musical_feed() to service_role;
