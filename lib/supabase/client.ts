import { createBrowserClient } from '@supabase/ssr';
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
