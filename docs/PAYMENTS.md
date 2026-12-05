# Demo payments, stock and cancellations

## Run order (existing database)
1. `supabase/payments.sql` — run **once** in the musical Supabase SQL editor (after `schema.sql`; safe to re-run).
2. Optional but recommended: enable `pg_cron` (Database → Extensions) and uncomment the `cron.schedule` line at the bottom of
   `payments.sql` so unpaid orders expire every 5 minutes. Without it they still expire whenever anyone checks out or pays.
3. Re-run the updated `payments.sql` if you ran the first version (it is safe to repeat and adds the setting).
4. Make sure `.env.local` has `SUPABASE_SERVICE_ROLE_KEY` (the payment route uses it, server-side only).

## Payment window (the "cooldown")
Set in **Admin → Settings → Payment window** (managers), or in SQL:
`update musical_settings set value = '2'::jsonb, updated_at = now() where key = 'payment_window_minutes';`
Use 30–60 for a real shop. It applies to orders placed after the change. With a short window, schedule the expiry every minute
(see the `pg_cron` line at the bottom of `payments.sql`), otherwise an expired order only releases its stock the next time
someone checks out or pays.

## Customer flow
1. Cart → **Sign in to check out** (guests keep their cart; it is saved in the browser) → delivery details → payment method.
2. **Cash on delivery** → order confirmed immediately, pay the courier.
3. **GCash / card** → order is placed (stock is reserved) and the customer lands on the payment page with a countdown (the payment window is **3 minutes** for the demo).
   - GCash: mobile number → "SMS" code (demo code **123456**) → pay.
   - Card: only **test cards** are accepted, so a real card number can never be processed.
     `4242 4242 4242 4242` or `5555 5555 5555 4444` approve · `4000 0000 0000 0002` declines · `4000 0000 0000 9995` insufficient funds.
     Any future expiry, any 3-digit CVC. "Fill in demo test card" does it in one click.
4. Success page with a receipt and reference (`PAY-XXXXXXXXXX`). Unfinished payments show **Pay now** + countdown under Account → Orders.

## Stock rules (all enforced in the database)
| Event | Stock | Payment |
|---|---|---|
| Order placed (any method) | −qty immediately (atomic, cannot oversell) | Pending |
| Customer pays | unchanged | Paid |
| Customer cancels (Processing, unpaid) | +qty back | Failed |
| Customer cancels (Processing, **paid**) | +qty back | **Refunded** (demo: "3–5 business days") |
| Payment window passes (GCash/card unpaid) | +qty back (cancelled automatically) | Failed |
| Admin cancels | +qty back | Failed or Refunded |
| Admin refunds a Completed order | +qty back | Refunded |
Customers can cancel only while an order is *Processing*. Admins cannot complete an unpaid online (GCash/card) order.

## What is real and what is simulated
- Simulated: the gateway (`app/api/payments/route.ts`). It validates like a real one but no money moves.
- Real: the rules above, the stock reservation, expiry/refund bookkeeping, and the fact that **browsers cannot mark an order paid**
  (`musical_pay_order` is executable only by the server's service role).
- To go live later, replace the body of `app/api/payments/route.ts` with a real gateway checkout session + signed webhook;
  the database side stays the same.

## Known limits
- Dashboard revenue counts *Processing* orders (per the original design), so an unpaid online order counts for up to 30 minutes until it expires.
- No rate limiting on payment attempts yet.
- Order status has no Packed/Shipped step yet, so a customer can cancel any time before an admin completes the order.
