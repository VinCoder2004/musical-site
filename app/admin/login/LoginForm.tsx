'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Lock, Music2 } from 'lucide-react';
import { supabaseBrowser } from '@/lib/supabase/client';

export default function LoginForm({ denied }: { denied: boolean }) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(denied ? 'That account does not have admin access.' : '');
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const supabase = supabaseBrowser();
    const { data, error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (signInError || !data.user) {
      setBusy(false);
      setError('Incorrect email or password.');
      return;
    }
    const { data: admin } = await supabase
      .from('musical_admins')
      .select('active')
      .eq('user_id', data.user.id)
      .maybeSingle();
    if (!admin?.active) {
      await supabase.auth.signOut();
      setBusy(false);
      setError('That account does not have admin access.');
      return;
    }
    router.replace('/admin');
    router.refresh();
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-4" style={{ background: '#F7F5F2' }}>
      <form onSubmit={submit} className="w-full max-w-sm bg-white rounded-2xl border border-[#E5E1DC] shadow-sm p-7">
        <div className="flex items-center gap-3 mb-6">
          <span className="w-10 h-10 rounded-xl flex items-center justify-center text-white" style={{ background: '#C8963E' }}>
            <Music2 size={19} />
          </span>
          <div>
            <div className="font-bold text-gray-900 leading-none" style={{ fontFamily: 'Manrope, sans-serif' }}>SZKC Analytics</div>
            <div className="text-[11px] text-gray-400 mt-1">Musical Instruments · Admin sign-in</div>
          </div>
        </div>
        <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500">
          Email
          <input type="email" required autoComplete="username" value={email} onChange={e => setEmail(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-[#E5E1DC] bg-[#F7F5F2] px-3 py-2.5 text-sm font-normal normal-case tracking-normal text-gray-800 outline-none focus:ring-2 focus:ring-[#C8963E]/30" />
        </label>
        <label className="block mt-4 text-[11px] font-semibold uppercase tracking-wider text-gray-500">
          Password
          <input type="password" required autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-[#E5E1DC] bg-[#F7F5F2] px-3 py-2.5 text-sm font-normal normal-case tracking-normal text-gray-800 outline-none focus:ring-2 focus:ring-[#C8963E]/30" />
        </label>
        {error && <p role="alert" className="mt-4 text-xs font-medium text-red-600">{error}</p>}
        <button type="submit" disabled={busy}
          className="mt-5 w-full flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold text-white disabled:opacity-60 cursor-pointer"
          style={{ background: '#C8963E' }}>
          <Lock size={14} /> {busy ? 'Signing in…' : 'Sign in'}
        </button>
        <a href="/" className="block text-center mt-4 text-[11px] text-gray-400 hover:text-gray-600">← Back to the store</a>
      </form>
    </main>
  );
}
