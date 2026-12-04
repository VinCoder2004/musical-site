-- ============================================================================
-- SZKC Musical Instruments — demo seed (run AFTER schema.sql)
-- 10 years of order history ending today, so every dashboard period has data.
-- Deterministic (setseed). Re-running needs a clean database: drop and re-run schema.sql.
-- ============================================================================
select setseed(0.314159);

-- ---------- settings --------------------------------------------------------
insert into public.musical_settings (key, value, updated_by) values
  ('store_name',          '"SZKC Musical Instrument Store"'::jsonb, 'system'),
  ('store_address',       '"Manila, Philippines"'::jsonb,           'system'),
  ('currency',            '"PHP"'::jsonb,                           'system'),
  ('tax_rate',            '12'::jsonb,                              'system'),
  ('free_shipping_min',   '5000'::jsonb,                            'system'),
  ('shipping_fee',        '250'::jsonb,                             'system');

-- ---------- suppliers (fictional distributors) --------------------------------
insert into public.musical_suppliers (id, name, email, phone, products_supplied, brands, relationship, account_manager) values
  ('SUP-001', 'Yamaha Music Philippines',  'orders@yamaha-music.example.com', '+63 2 8555 0101', 'Guitars, Keyboards',                 array['Yamaha'],                                                   'Preferred',  'Store Manager'),
  ('SUP-002', 'J.Craft Distribution',      'sales@jcraft.example.com',        '+63 2 8555 0102', 'Guitars, Strings, Accessories',      array['Ibanez','Ernie Ball','Gator','Pedaltrain'],                 'Preferred',  'Store Manager'),
  ('SUP-003', 'Stage & Studio Supply PH',  'dealer@stagestudio.example.com',  '+63 2 8555 0103', 'Amps & Effects, Keyboards',          array['Boss','Roland','Korg','Glasser'],                           'Good',       'Store Manager'),
  ('SUP-004', 'Strings & Things Manila',   'wholesale@strings.example.com',   '+63 2 8555 0104', 'Violins, Strings, Ukuleles',         array['Stentor','Thomastik-Infeld','Pirastro','Savarez','Aquila','Elixir','D''Addario','Kala'], 'Review Due', 'Store Manager'),
  ('SUP-005', 'Casio Music Philippines',   'musicorders@casio.example.com',   '+63 2 8555 0105', 'Digital Pianos, Keyboards',          array['Casio'],                                                    'Good',       'Store Manager'),
  ('SUP-006', 'Fender SEA Distribution',   'ph-dealers@fender.example.com',   '+63 2 8555 0106', 'Guitars, Bass, Accessories',         array['Fender','Squier'],                                          'Preferred',  'Store Manager');

-- ---------- products (the 29-item catalog from the Figma storefront) -----------
insert into public.musical_products
  (id, sku, name, brand, model, category, type, price, cost, stock, low_stock_at, badge,
   description, specs, compatible, color, rating, reviews)
values
  ('yamaha-f310', 'SKU-0001', 'F310 Acoustic Guitar', 'Yamaha', 'F310', 'Guitars', 'Acoustic', 8750, 6650, 24, 4, 'Bestseller', 'A dependable full-size dreadnought with a balanced tone, comfortable neck and genuine Yamaha build quality.', array['Spruce top','Meranti back & sides','Rosewood fingerboard','25" scale length']::text[], array['elixir-nanoweb','fender-capo','gator-gigbag']::text[], '#D69A58', 4.9, 128),
  ('squier-strat', 'SKU-0002', 'Affinity Stratocaster', 'Squier', 'Affinity Stratocaster', 'Guitars', 'Electric', 14500, 10150, 18, 4, 'Sale', 'Classic Stratocaster feel with three single-coil pickups and a slim, comfortable C-shaped neck.', array['Poplar body','Maple neck','3 single-coil pickups','2-point tremolo']::text[], array['ernie-slinky','boss-katana','gator-gigbag']::text[], '#BBD0C8', 4.8, 94),
  ('casio-cdp', 'SKU-0003', 'CDP-S360 Digital Piano', 'Casio', 'CDP-S360', 'Keyboards', 'Digital Piano', 32500, 23080, 9, 2, 'New', 'Slim 88-key digital piano with scaled hammer action and a versatile library of expressive tones.', array['88 weighted keys','700 tones','128-note polyphony','Bluetooth MIDI']::text[], array['yamaha-sustain','keyboard-stand','piano-bench']::text[], '#D9D7D2', 4.8, 67),
  ('stentor-violin', 'SKU-0004', 'Student II Violin 4/4', 'Stentor', 'Student II', 'Violins', 'Violin', 6800, 4760, 0, 4, null, 'A hand-carved student violin selected for reliable setup, warm tone and easy playability.', array['Solid spruce top','Maple back & ribs','Ebony fittings','Includes bow & case']::text[], array['dominant-violin','pirastro-rosin','glasser-bow']::text[], '#C87B48', 4.7, 52),
  ('dominant-violin', 'SKU-0005', 'Dominant Violin String Set', 'Thomastik-Infeld', 'Dominant 135', 'Strings', 'Violin Strings', 3850, 2890, 35, 10, 'Bestseller', 'The reference synthetic-core violin string set with a warm, full sound and quick response.', array['4/4 scale','Medium tension','Synthetic core','Ball-end E']::text[], array['stentor-violin','pirastro-rosin','glasser-bow']::text[], '#6D8FA3', 4.9, 211),
  ('daddario-prelude', 'SKU-0006', 'Prelude Violin Strings', 'D''Addario', 'Prelude J810', 'Strings', 'Violin Strings', 1250, 890, 42, 10, null, 'Durable solid-steel core strings designed for student players and consistent pitch stability.', array['4/4 scale','Medium tension','Solid steel core','Sealed pouch']::text[], array['stentor-violin','pirastro-rosin']::text[], '#8E9B70', 4.7, 86),
  ('evah-pirazzi', 'SKU-0007', 'Evah Pirazzi Violin Set', 'Pirastro', 'Evah Pirazzi', 'Strings', 'Violin Strings', 6950, 5000, 12, 4, null, 'Powerful professional strings with exceptional projection, complexity and dynamic range.', array['4/4 scale','Medium tension','Synthetic core','Loop-end E']::text[], array['stentor-violin','glasser-bow']::text[], '#A9A269', 4.9, 73),
  ('ernie-slinky', 'SKU-0008', 'Regular Slinky 10–46', 'Ernie Ball', 'Regular Slinky', 'Strings', 'Electric Guitar Strings', 480, 360, 68, 10, 'Bestseller', 'The industry-standard nickel-wound electric guitar string set with balanced tension.', array['10–46 gauge','Nickel wound','Hex core','Element Shield pack']::text[], array['squier-strat','boss-katana']::text[], '#D8B75E', 4.9, 358),
  ('elixir-nanoweb', 'SKU-0009', 'Nanoweb Phosphor Bronze', 'Elixir', 'Nanoweb 12–53', 'Strings', 'Acoustic Guitar Strings', 1180, 850, 44, 10, 'Bestseller', 'Long-lasting coated acoustic strings with a rich, full-bodied phosphor bronze tone.', array['12–53 light','Phosphor bronze','Nanoweb coating','Anti-rust plated']::text[], array['yamaha-f310','fender-capo','gator-gigbag']::text[], '#B79261', 4.9, 275),
  ('daddario-exl110', 'SKU-0010', 'EXL110 Nickel Wound', 'D''Addario', 'EXL110', 'Strings', 'Electric Guitar Strings', 520, 390, 57, 10, null, 'Bright, versatile electric guitar strings with precise winding and consistent intonation.', array['10–46 gauge','Nickel wound','Hex core','Corrosion-resistant pack']::text[], array['squier-strat','boss-katana']::text[], '#AD8D53', 4.8, 310),
  ('savarez-classical', 'SKU-0011', 'Alliance Cantiga Classical Set', 'Savarez', '510AR', 'Strings', 'Nylon Strings', 1350, 970, 20, 10, null, 'Premium classical strings combining clear Alliance trebles with warm Cantiga basses.', array['Normal tension','Fluorocarbon trebles','Silver-plated basses','6-string set']::text[], array['yamaha-c40']::text[], '#B15A4C', 4.8, 61),
  ('yamaha-c40', 'SKU-0012', 'C40 Classical Guitar', 'Yamaha', 'C40', 'Guitars', 'Classical', 8900, 6760, 16, 4, 'Bestseller', 'A beautifully balanced nylon-string guitar trusted by students and teachers worldwide.', array['Spruce top','Nato neck','Rosewood fingerboard','650mm scale']::text[], array['savarez-classical','fender-capo','gator-gigbag']::text[], '#D7A76B', 4.8, 145),
  ('yamaha-apx', 'SKU-0013', 'APX600 Acoustic-Electric', 'Yamaha', 'APX600', 'Guitars', 'Acoustic-Electric', 19400, 14160, 7, 4, 'Sale', 'A stage-ready thin-line acoustic-electric with comfortable playability and focused amplified tone.', array['Spruce top','System65 pickup','Built-in tuner','Thin-line cutaway']::text[], array['elixir-nanoweb','fender-capo','gator-gigbag']::text[], '#B97643', 4.8, 82),
  ('fender-jazz-bass', 'SKU-0014', 'Player Jazz Bass', 'Fender', 'Player Jazz Bass', 'Guitars', 'Bass Guitar', 54500, 39240, 4, 2, null, 'A modern classic with articulate dual single-coil tone and unmistakable Fender feel.', array['Alder body','Maple neck','2 Player Series pickups','20 medium jumbo frets']::text[], array['daddario-bass','bass-strap','gator-gigbag']::text[], '#B8C7B3', 4.9, 48),
  ('daddario-bass', 'SKU-0015', 'EXL170 Bass Strings', 'D''Addario', 'EXL170', 'Strings', 'Bass Strings', 1450, 1090, 26, 10, null, 'Bright, balanced nickel-wound bass strings for long-scale four-string instruments.', array['45–100 gauge','Long scale','Nickel wound','4-string set']::text[], array['fender-jazz-bass']::text[], '#8A9D92', 4.8, 119),
  ('aqua-uke', 'SKU-0016', 'Super Nylgut Ukulele Strings', 'Aquila', 'Super Nylgut', 'Strings', 'Ukulele Strings', 450, 320, 31, 10, null, 'Smooth, stable ukulele strings with a bright voice and comfortable feel.', array['Concert scale','4-string set','Synthetic gut','Fast settling']::text[], array['kala-concert']::text[], '#8FB8B1', 4.7, 102),
  ('kala-concert', 'SKU-0017', 'KA-C Concert Ukulele', 'Kala', 'KA-C', 'Ukuleles', 'Concert', 7200, 5470, 11, 4, 'New', 'Classic mahogany concert ukulele with warm tone and an easy-playing neck.', array['Mahogany body','Walnut fingerboard','GraphTech nut','Aquila strings']::text[], array['aqua-uke','clip-tuner']::text[], '#C8945D', 4.8, 64),
  ('boss-katana', 'SKU-0018', 'Katana-50 MkII Amplifier', 'Boss', 'Katana-50 MkII', 'Amps & Effects', 'Guitar Amplifier', 16900, 12340, 8, 4, 'Bestseller', 'A versatile 50-watt modeling combo with inspiring amp characters and onboard effects.', array['50 watts','12" custom speaker','60 effects','USB recording']::text[], array['squier-strat','ernie-slinky','patch-cable']::text[], '#444341', 4.9, 136),
  ('tube-screamer', 'SKU-0019', 'TS9 Tube Screamer', 'Ibanez', 'TS9', 'Amps & Effects', 'Effects Pedal', 7350, 5370, 6, 8, null, 'The iconic mid-forward overdrive pedal for warm breakup and focused lead tones.', array['Analog overdrive','Drive/Tone/Level','9V power','Buffered bypass']::text[], array['boss-katana','patch-cable','pedaltrain-board']::text[], '#4B9671', 4.9, 187),
  ('pedaltrain-board', 'SKU-0020', 'Metro 20 Pedalboard', 'Pedaltrain', 'Metro 20', 'Accessories', 'Pedalboard', 5950, 4460, 5, 6, null, 'Compact professional pedalboard with an open-front design and padded soft case.', array['20 x 8 inches','Aircraft-grade aluminum','Hook-and-loop included','Soft case']::text[], array['tube-screamer','patch-cable']::text[], '#696866', 4.7, 39),
  ('glasser-bow', 'SKU-0021', 'X-Series Carbon Bow', 'Glasser', 'X-Series', 'Accessories', 'Violin Bow', 5200, 3900, 8, 4, null, 'Durable carbon-composite violin bow with reliable balance and clean articulation.', array['4/4 violin','Carbon composite','Ebony frog','Genuine horsehair']::text[], array['stentor-violin','dominant-violin']::text[], '#5C4B43', 4.7, 29),
  ('pirastro-rosin', 'SKU-0022', 'Goldflex Violin Rosin', 'Pirastro', 'Goldflex', 'Accessories', 'Violin Part', 980, 690, 23, 10, null, 'Premium rosin with fine gold particles for smooth grip and a warm, clear sound.', array['All-weather formula','Low dust','Violin & viola','Cloth wrap']::text[], array['stentor-violin','glasser-bow']::text[], '#C89A4B', 4.8, 55),
  ('fender-capo', 'SKU-0023', 'Dragon Capo', 'Fender', 'Dragon', 'Accessories', 'Capo', 1250, 930, 19, 10, null, 'Lightweight one-hand capo with even pressure and a soft protective pad.', array['Acoustic & electric','One-hand operation','Aluminum','Protective padding']::text[], array['yamaha-f310','yamaha-apx']::text[], '#B6A99A', 4.6, 42),
  ('gator-gigbag', 'SKU-0024', 'Transit Guitar Gig Bag', 'Gator', 'Transit', 'Accessories', 'Case / Gig Bag', 4850, 3440, 13, 10, null, 'Weather-resistant padded gig bag with adjustable straps and organized storage.', array['20mm padding','Weather-resistant','Padded straps','Accessory pockets']::text[], array['yamaha-f310','squier-strat','yamaha-apx']::text[], '#6C6259', 4.8, 77),
  ('yamaha-sustain', 'SKU-0025', 'FC4A Sustain Pedal', 'Yamaha', 'FC4A', 'Accessories', 'Keyboard Part', 2450, 1810, 15, 10, null, 'Piano-style sustain pedal with natural travel and reliable non-slip performance.', array['Piano-style action','6-foot cable','1/4" plug','Rubber base']::text[], array['casio-cdp']::text[], '#494949', 4.8, 93),
  ('keyboard-stand', 'SKU-0026', 'Double-Braced X Stand', 'Gator', 'Frameworks', 'Accessories', 'Keyboard Stand', 3600, 2520, 10, 10, null, 'Stable, adjustable double-braced stand for 61-key and 88-key instruments.', array['Double-braced','Adjustable height','Rubberized feet','Fold-flat design']::text[], array['casio-cdp']::text[], '#545454', 4.7, 70),
  ('piano-bench', 'SKU-0027', 'Adjustable Piano Bench', 'Roland', 'RPB-100', 'Accessories', 'Keyboard Bench', 6200, 4400, 7, 4, null, 'Height-adjustable piano bench with a cushioned seat and solid wood construction.', array['Adjustable height','Vinyl cushion','Solid wood','Storage compartment']::text[], array['casio-cdp']::text[], '#55483F', 4.8, 31),
  ('patch-cable', 'SKU-0028', 'Deluxe Patch Cable 3-Pack', 'Boss', 'BIC-PC', 'Accessories', 'Amp / Pedal Part', 1380, 1020, 40, 10, null, 'Low-profile shielded patch cables designed for quiet, reliable pedalboard connections.', array['3-pack','6-inch length','Right-angle plugs','Oxygen-free copper']::text[], array['tube-screamer','boss-katana']::text[], '#83786B', 4.7, 85),
  ('clip-tuner', 'SKU-0029', 'Pitchclip 2 Tuner', 'Korg', 'Pitchclip 2', 'Accessories', 'Tuner', 890, 650, 29, 10, null, 'Compact clip-on tuner with a bright display and improved pitch detection.', array['Chromatic','Reversible display','24-hour battery','Auto power-off']::text[], array['kala-concert','yamaha-f310']::text[], '#605F5D', 4.7, 115);

-- ---------- customers (160 demo shoppers; no login attached) ---------------------
insert into public.musical_customers (name, email, phone, city, address, created_at)
select c.f || ' ' || c.l,
       lower(replace(c.f, ' ', '') || '.' || replace(c.l, ' ', '')) || c.rn || '@example.com',
       '+63 9' || lpad(floor(random() * 100)::text, 2, '0') || ' ' || lpad(floor(random() * 1000)::text, 3, '0')
              || ' ' || lpad(floor(random() * 10000)::text, 4, '0'),
       (array['Manila','Quezon City','Makati','Pasig','Taguig','Cebu City','Davao City','Iloilo City',
              'Bacolod','Baguio','Cagayan de Oro','Antipolo'])[1 + floor(random() * 12)::int],
       'Demo address, Philippines',
       case when c.rn <= 25
            then timestamptz '2016-11-20' + random() * interval '30 days'
            else now() - random() * (now() - timestamptz '2017-01-01') end
from (
  select f.f, l.l, row_number() over (order by random()) as rn
  from unnest(array['Angelo','Maria','Paolo','Jessa','Carlo','Rhea','Jose','Mark','Pia','Michelle',
                    'Ramon','Teresa','Eddie','Nora','Lorna','Miguel','Bianca','Juan','Carmela','Rafael',
                    'Katrina','Gabriel','Patricia','Joaquin','Angela','Vincent','Isabel','Daniel','Camille','Francis']) as f(f)
  cross join unnest(array['Dela Cruz','Santos','Lim','Ramos','Panganiban','Castillo','Dela Torre','Flores',
                          'Torres','Ong','Pascual','Vergara','Sison','Mendez','David','Reyes','Garcia',
                          'Bautista','Villanueva','Aquino','Navarro','Domingo','Salazar','Mercado','Soriano',
                          'Aguilar','Tan','Cruz','Gonzales','Rivera']) as l(l)
) c
where c.rn <= 160;

-- ---------- orders: one row per order, 2017-01-01 -> today ------------------------
-- units temporarily holds the number of lines (1-3); notes='__seed__' marks seeded rows.
insert into public.musical_orders
  (id, customer_id, status, channel, payment_method, subtotal, shipping_fee, total, units,
   ship_name, ship_phone, ship_city, ordered_at, updated_at, notes)
select 'TXN-' || to_char(o.d, 'YYMMDD') || '-' || lpad(o.rn::text, 4, '0'),
       c.id,
       case when o.d >= current_date - 3
            then (case when o.r2 < 0.40 then 'Processing' when o.r2 < 0.45 then 'Cancelled' else 'Completed' end)
            else (case when o.r2 < 0.06 then 'Cancelled' when o.r2 < 0.09 then 'Refunded' else 'Completed' end) end,
       case when o.r1 < 0.78 then 'Online' else 'In-store' end,
       case when o.r1 < 0.78
            then (case when o.r3 < 0.45 then 'GCash' when o.r3 < 0.70 then 'Credit/Debit Card' else 'Cash on Delivery' end)
            else (case when o.r3 < 0.55 then 'Cash' when o.r3 < 0.80 then 'GCash' else 'Credit/Debit Card' end) end,
       0, 0, 0,
       case when o.r4 < 0.60 then 1 when o.r4 < 0.88 then 2 else 3 end,
       c.name, c.phone, c.city, o.ts, o.ts, '__seed__'
from (
  select k.d, k.rn,
         least((k.d::timestamp + make_interval(hours => 9 + floor(random() * 11)::int,
                                               mins => floor(random() * 60)::int)) at time zone 'Asia/Manila',
               now() - make_interval(mins => 10 + floor(random() * 170)::int)) as ts,
         random() as r1, random() as r2, random() as r3, random() as r4
  from (
    select g.d, generate_series(1, g.n) as rn
    from (
      select (date '2017-01-01' + i) as d,
             greatest(0, round(
               5.0 * (0.45 + 0.55 * i::numeric / nullif(current_date - date '2017-01-01', 0))
                   * (case extract(month from (date '2017-01-01' + i))
                        when 11 then 1.4 when 12 then 1.6 when 6 then 0.9 when 2 then 0.9 else 1.0 end)
                   * (case when extract(isodow from (date '2017-01-01' + i)) >= 6 then 1.4 else 1.0 end)
                   * (0.7 + random() * 0.6)))::int as n
      from generate_series(0, current_date - date '2017-01-01') as i
    ) g
  ) k
) o
join lateral (
  select cc.id, cc.name, cc.phone, cc.city
  from public.musical_customers cc
  where cc.created_at <= o.ts
  order by random()
  limit 1
) c on true;

-- ---------- order lines (popularity-weighted by review count) ----------------------
insert into public.musical_order_items (order_id, product_id, qty, unit_price, unit_cost)
select it.order_id, p.id,
       case when p.price > 10000 then 1 else 1 + floor(random() * 3)::int end,
       p.price, p.cost
from (
  select o.id as order_id, k as k, random() as r
  from public.musical_orders o
  cross join generate_series(1, 3) as k
  where o.notes = '__seed__' and k <= o.units
) it
join lateral (
  select w.id, w.price, w.cost
  from (select id, price, cost,
               sum(reviews) over (order by id) as cum,
               sum(reviews) over () as tot
        from public.musical_products) w
  where w.cum >= it.r * w.tot
  order by w.cum
  limit 1
) p on true;

-- ---------- totals, payments, counters ----------------------------------------------
update public.musical_orders o
   set subtotal = s.sub, units = s.u,
       shipping_fee = case when o.channel = 'In-store' or s.sub >= 5000 then 0 else 250 end
  from (select order_id, sum(qty * unit_price) as sub, sum(qty) as u
          from public.musical_order_items group by order_id) s
 where s.order_id = o.id and o.notes = '__seed__';

update public.musical_orders set total = subtotal + shipping_fee, notes = null where notes = '__seed__';

insert into public.musical_payments (order_id, method, amount, status, paid_at, created_at)
select id, payment_method, total,
       case status when 'Completed' then 'Paid' when 'Processing' then 'Pending'
                   when 'Cancelled' then 'Failed' else 'Refunded' end,
       case when status in ('Completed', 'Refunded') then ordered_at + interval '1 hour' end,
       ordered_at
from public.musical_orders;

insert into public.musical_order_counters (day, n)
select to_date(substr(id, 5, 6), 'YYMMDD'), max(substr(id, 12)::int)
from public.musical_orders group by 1;

-- ---------- inventory / activity / restock demo rows --------------------------------------
insert into public.musical_inventory_movements (product_id, delta, reason, actor, balance_after, created_at)
select id, stock, 'Opening balance', 'system', stock, now() - interval '30 days'
from public.musical_products;

insert into public.musical_activity_log (actor, action, entity, entity_id, detail, created_at)
select 'system', 'created', 'order', id, 'Order created with status ' || status, ordered_at
from public.musical_orders order by ordered_at desc limit 25;

insert into public.musical_restock_orders (supplier_id, product_id, qty, unit_cost, requested_by)
select s.id, p.id, 12, p.cost, 'system'
from public.musical_products p
join lateral (select id from public.musical_suppliers where p.brand = any (brands) limit 1) s on true
where p.active and p.stock <= p.low_stock_at
order by p.stock
limit 2;

-- ---------- sanity check (shows what was created) ------------------------------------------
select (select count(*) from public.musical_products)    as products,
       (select count(*) from public.musical_customers)   as customers,
       (select count(*) from public.musical_orders)      as orders,
       (select count(*) from public.musical_order_items) as order_lines,
       (select min(ordered_at)::date from public.musical_orders) as first_order,
       (select max(ordered_at)::date from public.musical_orders) as last_order;
