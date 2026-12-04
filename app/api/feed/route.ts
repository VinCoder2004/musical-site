import { timingSafeEqual } from 'node:crypto';
import { supabaseService } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

/**
 * Read-only feed for the SZKC super admin.
 *   GET /api/feed   Authorization: Bearer <MUSICAL_FEED_TOKEN>
 * Returns the same summary shape as the vehicle/appliance divisions plus a `detail` block.
 */
export async function GET(request: Request) {
  const token = process.env.MUSICAL_FEED_TOKEN;
  if (!token || token.length < 16) {
    return Response.json({ error: 'Feed is not configured' }, { status: 503 });
  }
  const header = request.headers.get('authorization') ?? '';
  const supplied = header.startsWith('Bearer ') ? header.slice(7) : '';
  const a = Buffer.from(supplied);
  const b = Buffer.from(token);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { data, error } = await supabaseService().rpc('musical_feed');
  if (error) {
    console.error('musical_feed failed:', error.message);
    return Response.json({ error: 'Feed unavailable' }, { status: 502 });
  }
  return Response.json(data, { headers: { 'Cache-Control': 'no-store' } });
}
