import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import { AUTH_COOKIE, type AuthScope } from "./scope";

/** Server-component / route-handler client that acts as the signed-in user. */
export async function supabaseServer(scope: AuthScope = "store") {
  const store = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieOptions: { name: AUTH_COOKIE[scope] },
      cookies: {
        getAll: () => store.getAll(),
        setAll(
          list: { name: string; value: string; options: CookieOptions }[],
        ) {
          try {
            list.forEach(({ name, value, options }) =>
              store.set(name, value, options),
            );
          } catch {
            /* called from a Server Component: the proxy refreshes the session instead */
          }
        },
      },
    },
  );
}
