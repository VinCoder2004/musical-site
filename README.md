# SZKC Musical Instruments — store + admin (Next.js + Supabase)

One codebase, built from the Figma export:

| URL | What |
|---|---|
| `/` | Customer store (browse, cart, accounts, checkout, order history) |
| `/admin` | Admin dashboard (Dashboard, Products, Inventory, Suppliers, Purchases, Sales, Customers, Reports, Settings) |
| `/api/feed` | Read-only feed for the SZKC super admin (bearer token) |

Everything is stored in **its own new Supabase project** (nothing shared with the vehicle system).

## Setup (≈15 minutes)

1. **Create a new Supabase project** (Project Settings → API gives you the URL, anon/publishable key and service-role key).
2. **Auth settings** (Authentication → Providers → Email): for a demo turn **off "Confirm email"** so new customers can order immediately.
   If you leave it on, customers must click the confirmation email first.
3. **SQL Editor**: paste and run `supabase/schema.sql`, then `supabase/seed.sql`.
   The seed creates 29 products, 6 suppliers, 160 customers and ~10 years of orders ending today.
   The last query prints a summary row — you should see 29 products and roughly 15–20 thousand orders.
4. `cp .env.example .env.local` and fill it in. `SUPABASE_SERVICE_ROLE_KEY` is server-only — never expose it.
   Generate the feed token with `openssl rand -hex 32`.
5. `npm install`
6. Create your first admin: `npm run create-admin -- you@example.com "a-long-password" "Your Name" Manager`
7. `npm run dev` → store at http://localhost:3000, admin at http://localhost:3000/admin

### Smoke test
- Store: add a guitar to the cart → checkout → create an account → place the order → see it under Account → Orders.
- Admin: Purchases → the new order is "Processing" → Complete it → Dashboard numbers move; Inventory shows reduced stock.
- Inventory → Reorder → Mark received → stock goes up. Reports → New Report → CSV downloads.
- `curl -H "Authorization: Bearer $MUSICAL_FEED_TOKEN" http://localhost:3000/api/feed` returns JSON.

## How it works / decisions
- **Security**: RLS on every table; customers and admins write only through `SECURITY DEFINER` functions
  (`musical_place_order`, `musical_set_order_status`, …) that validate input and take **prices and stock from the database**,
  never from the browser. Execute is revoked from everyone by default and granted per role; views are read-only
  and the stats views use `security_invoker`. Customers cannot read product costs (they read the `musical_store_products` view).
- **Roles**: `Manager` (everything, incl. settings + staff) and `Staff` (day-to-day). Staff accounts are created in Settings.
- **Order flow**: online orders start as *Processing* (stock is reserved immediately). An admin marks them *Completed* once payment
  is confirmed, or *Cancelled* / *Refunded* (stock returns). There is **no payment gateway** — the store never collects card details;
  the "card" and "GCash" options mean "we'll send a payment link".
- **Dashboard definitions** (from the design): Revenue = product sales of Completed + Processing orders (excl. shipping);
  Purchases = number of those orders; Transactions = all orders (any status); the chart's "purchases" line = cost of goods of those sales.
  Windows are "to date" and compared with the same elapsed span of the previous period. All times are Asia/Manila.

## Changes from the Figma design (and why)
- Vite SPA → Next.js, so there is a real backend, auth and separate `/` and `/admin`.
- **One catalog**: the admin mock (drums, brass, woodwind…) and the store mock disagreed. The store's 29-product, 7-category catalog is the source of truth.
- Category tiles list the brands we actually stock (the design listed brands that aren't in the catalog).
- Admin "Reorder" became real **restock orders** (create → mark received → stock added). "Filter" became inline status/date filters.
- Removed because they need extra infrastructure: Import CSV, Schedule report, Backup Now (Supabase does backups), PDF export, the
  supplier "Avg. response time" stat. Reports export CSV. The store "Addresses" tab became "Profile".
- "Notify me when available" is now "Sold out" (there is no notification backend yet).
- Header notifications are live (low stock, processing orders, pending restocks).

## Not included / known limits
- Product images are the design's generated tiles; ratings/review counts are static seed values.
- Cart and wishlist are stored in the visitor's browser.
- No emails or SMS are sent. No real payments.
- Custom date pickers allow 2017-01-01 onward (the seeded history).
- I could not run `npm install`, a build or the SQL in the environment this was written in (no network, no Postgres).
  The SQL and TypeScript were reviewed carefully and the TypeScript was syntax-checked, but expect to fix a small error or two
  on the first run — send me the message and I'll fix it.

See `docs/SUPERADMIN_INTEGRATION.md` for hooking this into the super admin.
