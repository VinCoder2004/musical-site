# Connecting the musical division to the SZKC super admin

Nothing in your vehicle/super-admin repo has been changed. When you are ready, these are the only edits needed.
The super admin already has an "Instruments Division" entry (`divisionMeta.musical`) and reads `MUSICAL_API_URL`;
it just needs to send a token and use the `detail` block.

## 1. Environment (super-admin repo)
```
MUSICAL_API_URL=https://<your-musical-deployment>/api/feed
MUSICAL_API_TOKEN=<same value as MUSICAL_FEED_TOKEN in the musical app>
```

## 2. `app/api/v1/superadmin/stats/route.ts`
```ts
const SOURCES = { /* ... */ musical: https(process.env.MUSICAL_API_URL) };

// let load() send an optional bearer token
async function load(url?: string, token?: string) {
  if (!url) return null;
  try {
    const res = await fetch(url, {
      cache: "no-store",
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      signal: AbortSignal.timeout(8000),
    });
    return res.ok ? await res.json() : null;
  } catch { return null; }
}

// in GET():
load(SOURCES.musical, process.env.MUSICAL_API_TOKEN)

// in the response:
const { detail: musicalDetail, ...musicalSummary } = musical ?? {};
return NextResponse.json({
  appliance: summarize(appliance),
  vehicle,
  musical: musical ? musicalSummary : null,
  musicalDetail: musical ? musicalDetail : null,
  vehicleDetail,
  applianceDetail: applianceDetail(appliance),
  admins,
});
```

## 3. `app/superadmin/page.tsx`
```ts
// in the divisions type (next to vehicleDetail / applianceDetail):
musicalDetail?: DivisionDetail | null;

// in detailParts:
[
  ["vehicle", divisions.vehicleDetail],
  ["appliance", divisions.applianceDetail],
  ["musical", divisions.musicalDetail],
] as const
```

## 4. Portal redirect (optional)
Musical admins log in to the main portal and are sent to `/musical` today. To mirror the appliance behaviour,
redirect that department to `https://<musical-deployment>/admin` (add a `MUSICAL_ADMIN_URL` env var in `proxy.ts`).
Musical admins then sign in again on the musical site (it has its own Supabase accounts).

## Feed shape
`GET /api/feed` (Authorization: Bearer token) returns the same summary as the vehicle RPC
(`grossSales, completedOrders, unitsSold, activeCustomers, lowStockAlerts, grossProfitMargin, products[], monthly[]`)
plus `currency`, `payments` (counts by status) and `detail` (`orders, inventory, customers, activities` in the
super-admin row formats). Only **Completed** orders count as sales; statuses are mapped Completed → "Paid".
