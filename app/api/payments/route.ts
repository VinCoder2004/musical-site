import { randomBytes } from 'node:crypto';
import { supabaseServer } from '@/lib/supabase/server';
import { supabaseService } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

/**
 * DEMO payment gateway. It behaves like a real one (validation, approvals, declines, references, receipts)
 * but no money moves. Only well-known TEST card numbers are accepted, so a real card number can never be
 * processed here. Card data is validated in memory and discarded — it is never stored or logged.
 *
 * Only this route (service role) can mark a payment as paid; browsers cannot, because
 * musical_pay_order() is not executable by anon/authenticated.
 */
const TEST_CARDS: Record<string, { brand: string; outcome: 'ok' | 'declined' | 'insufficient' }> = {
  '4242424242424242': { brand: 'Visa', outcome: 'ok' },
  '4111111111111111': { brand: 'Visa', outcome: 'ok' },
  '5555555555554444': { brand: 'Mastercard', outcome: 'ok' },
  '4000000000000002': { brand: 'Visa', outcome: 'declined' },
  '4000000000009995': { brand: 'Visa', outcome: 'insufficient' },
};
const DEMO_OTP = '123456';

type PaymentRow = { status: string; due_at: string | null };

const fail = (error: string, status = 400) => Response.json({ ok: false, error }, { status });

export async function POST(request: Request) {
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail('Please sign in to pay for your order.', 401);

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return fail('Invalid request.');
  }
  const orderId = String(body.orderId ?? '');
  const method = String(body.method ?? '');
  if (!/^TXN-\d{6}-\d{4,}$/.test(orderId) || !['GCash', 'Credit/Debit Card'].includes(method)) return fail('Invalid request.');

  // The order must belong to this customer (RLS) and still be waiting for payment.
  const { data: order } = await supabase
    .from('musical_orders')
    .select('id, status, payment_method, musical_payments(status, due_at)')
    .eq('id', orderId)
    .maybeSingle();
  if (!order) return fail('We could not find that order.', 404);
  const payment = (Array.isArray(order.musical_payments) ? order.musical_payments[0] : order.musical_payments) as PaymentRow | null;
  if (order.status !== 'Processing' || !payment) return fail('This order can no longer be paid.', 409);
  if (payment.status === 'Paid') return fail('This order is already paid.', 409);
  if (order.payment_method !== method) return fail('Payment method does not match the order.', 409);
  if (payment.due_at && new Date(payment.due_at).getTime() < Date.now()) {
    return fail('The payment window for this order has expired. Please place a new order.', 409);
  }

  let detail = '';
  if (method === 'GCash') {
    const g = (body.gcash ?? {}) as Record<string, unknown>;
    const mobile = String(g.mobile ?? '').replace(/[\s-]/g, '');
    if (!/^(09|\+639)\d{9}$/.test(mobile)) return fail('Enter a valid GCash mobile number (e.g. 0917 555 0184).');
    if (String(g.otp ?? '') !== DEMO_OTP) return fail('That verification code is incorrect. In this demo the code is 123456.');
    detail = `GCash •••• ${mobile.slice(-4)}`;
  } else {
    const c = (body.card ?? {}) as Record<string, unknown>;
    const number = String(c.number ?? '').replace(/\s/g, '');
    const name = String(c.name ?? '').trim();
    const cvc = String(c.cvc ?? '');
    const expiry = /^(\d{2})\/(\d{2})$/.exec(String(c.expiry ?? ''));
    if (!/^\d{13,19}$/.test(number) || !luhn(number)) return fail('That card number looks invalid. Check it and try again.');
    if (name.length < 2 || name.length > 60) return fail('Enter the name on the card.');
    if (!expiry || Number(expiry[1]) < 1 || Number(expiry[1]) > 12) return fail('Enter the expiry date as MM/YY.');
    const now = new Date();
    const expYear = 2000 + Number(expiry[2]);
    if (expYear < now.getFullYear() || (expYear === now.getFullYear() && Number(expiry[1]) < now.getMonth() + 1)) return fail('This card has expired.');
    if (!/^\d{3,4}$/.test(cvc)) return fail('Enter the 3-digit security code (CVC).');
    const test = TEST_CARDS[number];
    if (!test) return fail('This is a demo checkout — no real cards are accepted. Use the test card 4242 4242 4242 4242.');
    await pause(900); // feel like a real bank round-trip
    if (test.outcome === 'declined') return fail('Your card was declined by the issuing bank. Try a different card.', 402);
    if (test.outcome === 'insufficient') return fail('Your card has insufficient funds. Try a different card.', 402);
    detail = `${test.brand} •••• ${number.slice(-4)}`;
  }
  if (method === 'GCash') await pause(900);

  const reference = `PAY-${randomBytes(5).toString('hex').toUpperCase()}`;
  const { error } = await supabaseService().rpc('musical_pay_order', {
    p_order_id: orderId,
    p_user_id: user.id,
    p_reference: reference,
    p_detail: detail,
  });
  if (error) {
    console.error('musical_pay_order failed:', error.message);
    const expired = /payment_expired/.test(error.message);
    return fail(expired ? 'The payment window for this order has expired. Please place a new order.' : 'We could not record your payment. You have not been charged — please try again.', expired ? 409 : 500);
  }
  return Response.json({ ok: true, reference, detail });
}

function luhn(number: string) {
  let sum = 0;
  let double = false;
  for (let i = number.length - 1; i >= 0; i--) {
    let digit = Number(number[i]);
    if (double) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    double = !double;
  }
  return sum % 10 === 0;
}

const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
