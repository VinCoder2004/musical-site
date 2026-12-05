import { supabaseServer } from '@/lib/supabase/server';
import { supabaseService } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Managers create staff logins here (needs the service role to create an auth user). */
export async function POST(request: Request) {
  const supabase = await supabaseServer('admin');
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: 'Sign in required' }, { status: 401 });

  const { data: me } = await supabase
    .from('musical_admins')
    .select('role, active')
    .eq('user_id', user.id)
    .maybeSingle();
  if (!me?.active || me.role !== 'Manager') {
    return Response.json({ error: 'Only managers can add staff' }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Invalid request' }, { status: 400 });
  }
  const email = String(body.email ?? '').trim().toLowerCase();
  const fullName = String(body.fullName ?? '').trim();
  const password = String(body.password ?? '');
  const role = body.role === 'Manager' ? 'Manager' : 'Staff';
  if (!EMAIL.test(email) || email.length > 254) return Response.json({ error: 'Enter a valid email' }, { status: 400 });
  if (fullName.length < 2 || fullName.length > 100) return Response.json({ error: 'Enter the staff member’s name' }, { status: 400 });
  if (password.length < 10 || password.length > 72) return Response.json({ error: 'Password must be 10–72 characters' }, { status: 400 });

  const service = supabaseService();
  const created = await service.auth.admin.createUser({ email, password, email_confirm: true });
  if (created.error || !created.data.user) {
    const taken = /already|registered|exists/i.test(created.error?.message ?? '');
    return Response.json({ error: taken ? 'That email already has an account' : 'Could not create the account' }, { status: taken ? 409 : 400 });
  }
  const { error } = await service
    .from('musical_admins')
    .insert({ user_id: created.data.user.id, full_name: fullName, email, role });
  if (error) {
    await service.auth.admin.deleteUser(created.data.user.id);
    console.error('create staff failed:', error.message);
    return Response.json({ error: 'Could not save the staff record' }, { status: 500 });
  }
  return Response.json({ ok: true });
}
