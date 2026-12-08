import { NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/**
 * Password-reset links from the email land here (see docs/RESET_PASSWORD_EMAIL.md for the email template).
 * The token is verified on the server, so the link works on any device or browser - unlike the
 * default link, which only works in the browser that asked for it.
 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const tokenHash = params.get('token_hash');
  const type = params.get('type');

  if (tokenHash && type === 'recovery') {
    const supabase = await supabaseServer('store');
    const { error } = await supabase.auth.verifyOtp({ type: 'recovery', token_hash: tokenHash });
    if (!error) {
      const res = NextResponse.redirect(new URL('/?reset=1', request.url));
      res.headers.set('Cache-Control', 'no-store');
      res.headers.set('Referrer-Policy', 'no-referrer');
      return res;
    }
    console.warn('password reset link rejected:', error.message);
  }
  return NextResponse.redirect(new URL('/?reset=expired', request.url));
}
