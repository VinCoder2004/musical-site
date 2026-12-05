/** Turns Postgres/RPC error messages from the SQL functions into friendly text. */
const MESSAGES: Record<string, string> = {
  sign_in_required: 'Please sign in first.',
  invalid_items: 'Something is wrong with the items in this order.',
  invalid_input: 'Please check the details you entered.',
  limit_reached: 'You already have several open orders. Please wait for them to be processed.',
  account_conflict: 'This email is already linked to another account.',
  email_not_verified: 'Please verify your email address before ordering.',
  not_cancellable: 'This order can no longer be cancelled.',
  not_authorized: 'You do not have permission to do that.',
  order_not_found: 'Order not found.',
  invalid_transition: 'That status change is not allowed for this order.',
  invalid_adjustment: 'Stock cannot go below zero.',
  supplier_not_found: 'Supplier not found or inactive.',
  product_not_found: 'Product not found.',
  not_receivable: 'This restock order is no longer open.',
  cannot_demote_self: 'You cannot demote or deactivate your own account.',
  staff_not_found: 'Staff member not found.',
  payment_pending: 'Online orders can only be completed after the customer has paid.',
  payment_expired: 'The payment window for this order has expired.',
  already_paid: 'This order is already paid.',
  invalid_range: 'Please choose a valid date range.',
};

export function friendlyError(error: { message?: string } | null | undefined): string {
  const raw = error?.message ?? '';
  if (raw.startsWith('out_of_stock:')) return 'One of the items is out of stock or has too few units left.';
  const key = Object.keys(MESSAGES).find(k => raw.includes(k));
  if (key) return MESSAGES[key];
  if (/duplicate key|already exists/i.test(raw)) return 'That record already exists.';
  if (/violates check constraint|violates not-null|invalid input/i.test(raw)) return 'Please check the details you entered.';
  if (/row-level security|permission denied/i.test(raw)) return 'You do not have permission to do that.';
  return 'Something went wrong. Please try again.';
}
