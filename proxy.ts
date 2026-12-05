import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { AUTH_COOKIE, scopeForPath } from "@/lib/supabase/scope";

/**
 * Keeps the Supabase session fresh on the store and the admin, and keeps signed-out
 * visitors out of /admin. Real authorization (is this user a musical admin?) is
 * enforced again in app/admin/page.tsx and — most importantly — by RLS in the database.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieOptions: { name: AUTH_COOKIE[scopeForPath(request.nextUrl.pathname)] },
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(
          list: { name: string; value: string; options: CookieOptions }[],
        ) {
          list.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          list.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/admin") && pathname !== "/admin/login" && !user) {
    const url = request.nextUrl.clone();
    url.pathname = "/admin/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = { matcher: ["/", "/admin/:path*"] };
