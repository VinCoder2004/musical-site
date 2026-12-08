import { createBrowserClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { AUTH_COOKIE, scopeForPath, type AuthScope } from './scope';

const clients: Partial<Record<AuthScope, ReturnType<typeof createBrowserClient>>> = {};

/**
 * Browser client (anon/publishable key + the signed-in user's session).
 * Pages under /admin use the staff session; everything else uses the customer session.
 */
export function supabaseBrowser(scope?: AuthScope) {
  const s: AuthScope = scope ?? (typeof window !== 'undefined' ? scopeForPath(window.location.pathname) : 'store');
  if (!clients[s]) {
    clients[s] = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { cookieOptions: { name: AUTH_COOKIE[s] } },
    );
  }
  return clients[s]!;
}

/**
 * One-off client used ONLY to request a password-reset email. It uses the "implicit" flow, so the
 * emailed link carries its own tokens and works on any phone or browser (the default link only
 * works in the browser that asked for it). It never stores a session.
 */
export function supabaseImplicit() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { flowType: 'implicit', persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } },
  );
}
