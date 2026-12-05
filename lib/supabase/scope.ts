/**
 * The store (customers) and the admin dashboard (staff) keep SEPARATE login sessions
 * so that signing in as staff never signs you in as a customer, and vice versa.
 */
export type AuthScope = 'store' | 'admin';

export const AUTH_COOKIE: Record<AuthScope, string> = {
  store: 'sb-szkc-store-auth',
  admin: 'sb-szkc-admin-auth',
};

export const scopeForPath = (pathname: string): AuthScope =>
  pathname === '/admin' || pathname.startsWith('/admin/') ? 'admin' : 'store';
