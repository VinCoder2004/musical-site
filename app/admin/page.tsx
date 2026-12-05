import { redirect } from 'next/navigation';
import AdminApp from '@/components/admin/AdminApp';
import { supabaseServer } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const supabase = await supabaseServer('admin');
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/admin/login');

  const { data: admin } = await supabase
    .from('musical_admins')
    .select('user_id, full_name, email, role, active')
    .eq('user_id', user.id)
    .maybeSingle();
  if (!admin || !admin.active) redirect('/admin/login?denied=1');

  return (
    <AdminApp
      admin={{
        userId: admin.user_id,
        fullName: admin.full_name,
        email: admin.email,
        role: admin.role === 'Manager' ? 'Manager' : 'Staff',
      }}
    />
  );
}
