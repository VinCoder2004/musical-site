'use client';

import { useCallback, useEffect, useState } from 'react';
import { Settings } from 'lucide-react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { friendlyError } from '@/lib/errors';
import { Dialog, Field, linkButton, num, PageShell, Pill, SelectField, shortDate, smallButton, TableCard, useToast } from '../ui';
import { useAdminStats } from '../useAdminStats';
import type { PageProps } from './types';

const DEFS: Record<string, { label: string; category: string; kind: 'text' | 'number'; format?: (v: unknown) => string; hint?: string }> = {
  store_name: { label: 'Store name', category: 'General', kind: 'text' },
  store_address: { label: 'Store address', category: 'General', kind: 'text' },
  currency: { label: 'Currency code', category: 'General', kind: 'text' },
  tax_rate: { label: 'VAT rate', category: 'Finance', kind: 'number', format: v => `${v}%`, hint: 'Shown for reference; prices are VAT-inclusive.' },
  free_shipping_min: { label: 'Free shipping from', category: 'Shipping', kind: 'number', format: v => `₱${Number(v).toLocaleString('en-PH')}`, hint: 'Orders at or above this subtotal ship free.' },
  payment_window_minutes: { label: 'Payment window', category: 'Payments', kind: 'number', format: v => `${v} min`, hint: 'Minutes a customer has to pay by GCash/card before the order is cancelled and restocked (1–1440).' },
  shipping_fee: { label: 'Standard shipping fee', category: 'Shipping', kind: 'number', format: v => `₱${Number(v).toLocaleString('en-PH')}` },
};

interface SettingRow { key: string; value: unknown; updated_at: string; updated_by: string | null }
interface StaffRow { user_id: string; full_name: string; email: string; role: 'Manager' | 'Staff'; active: boolean }

export default function SettingsPage({ admin, onChanged }: PageProps) {
  const isManager = admin.role === 'Manager';
  const { stats, reload } = useAdminStats();
  const toast = useToast();
  const [settings, setSettings] = useState<SettingRow[]>([]);
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [edit, setEdit] = useState<{ key: string; value: string } | null>(null);
  const [staffDialog, setStaffDialog] = useState(false);
  const [staffForm, setStaffForm] = useState({ fullName: '', email: '', password: '', role: 'Staff' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    const supabase = supabaseBrowser();
    const [s, a] = await Promise.all([
      supabase.from('musical_settings').select('key, value, updated_at, updated_by'),
      isManager ? supabase.from('musical_admins').select('user_id, full_name, email, role, active').order('created_at') : Promise.resolve({ data: [] as StaffRow[] }),
    ]);
    setSettings(((s.data ?? []) as SettingRow[]).filter(r => DEFS[r.key]));
    setStaff((a.data ?? []) as StaffRow[]);
    setLoading(false);
  }, [isManager]);
  useEffect(() => { void load(); }, [load]);

  async function saveSetting() {
    if (!edit) return;
    const def = DEFS[edit.key];
    const value = def.kind === 'number' ? Number(edit.value) : edit.value.trim();
    if (def.kind === 'number' && (edit.value.trim() === '' || !Number.isFinite(value as number) || (value as number) < 0)) return setError('Enter a valid number.');
    if (def.kind === 'text' && !(value as string)) return setError('This value cannot be empty.');
    setBusy(true);
    setError('');
    const { error: rpcError } = await supabaseBrowser().rpc('musical_update_setting', { p_key: edit.key, p_value: value });
    setBusy(false);
    if (rpcError) return setError(friendlyError(rpcError));
    toast.show('Setting saved.');
    setEdit(null);
    await load();
    onChanged();
  }

  async function addStaff() {
    setBusy(true);
    setError('');
    const response = await fetch('/api/admin/staff', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(staffForm),
    });
    const result = (await response.json().catch(() => ({}))) as { error?: string };
    setBusy(false);
    if (!response.ok) return setError(result.error ?? 'Could not add the staff member.');
    toast.show('Staff account created.');
    setStaffDialog(false);
    setStaffForm({ fullName: '', email: '', password: '', role: 'Staff' });
    await load();
    void reload();
  }

  async function updateStaff(row: StaffRow, role: 'Manager' | 'Staff', active: boolean) {
    const { error: rpcError } = await supabaseBrowser().rpc('musical_set_staff', { p_user_id: row.user_id, p_role: role, p_active: active });
    if (rpcError) return toast.show(friendlyError(rpcError), true);
    toast.show('Staff updated.');
    await load();
    void reload();
  }

  const order = Object.keys(DEFS);
  const sorted = [...settings].sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));

  return (
    <PageShell icon={Settings} color="#6B7280" bg="#F3F4F6" title="Settings" subtitle="Configure store details, shipping and staff access."
      actions={isManager ? [{ label: 'Add Staff', onClick: () => { setError(''); setStaffDialog(true); } }] : []}
      stats={[
        { label: 'Staff Accounts', value: stats ? num(stats.staff.accounts) : '—' },
        { label: 'Active Roles', value: stats ? num(stats.staff.roles) : '—' },
        { label: 'System Version', value: 'v1.0.0' },
        { label: 'Timezone', value: 'Asia/Manila' },
      ]}>
      <TableCard title="Settings Records" color="#6B7280" loading={loading}
        columns={['Setting', 'Category', 'Current Value', 'Last Modified', 'Modified By', '']}
        rows={sorted.map(r => [
          DEFS[r.key].label, DEFS[r.key].category,
          <span key="v" className="font-semibold text-gray-800">{DEFS[r.key].format ? DEFS[r.key].format!(r.value) : String(r.value)}</span>,
          shortDate(r.updated_at), r.updated_by ?? '—',
          isManager ? <button key="e" className={linkButton} style={{ color: '#6B7280' }} onClick={() => { setError(''); setEdit({ key: r.key, value: String(r.value) }); }}>Edit</button> : '',
        ])} />
      {!isManager && <p className="text-xs text-gray-400">Only managers can change settings or manage staff.</p>}

      {isManager && (
        <TableCard title="Staff Accounts" color="#6B7280" loading={loading} columns={['Name', 'Email', 'Role', 'Status', '']}
          rows={staff.map(s => [
            s.full_name, s.email, <Pill key="r" text={s.role} />, <Pill key="a" text={s.active ? 'Active' : 'Inactive'} />,
            s.user_id === admin.userId
              ? <span key="me" className="text-[11px] text-gray-400">You</span>
              : <span key="x" className="flex gap-1.5">
                  <button className={smallButton} onClick={() => void updateStaff(s, s.role === 'Manager' ? 'Staff' : 'Manager', s.active)}>Make {s.role === 'Manager' ? 'Staff' : 'Manager'}</button>
                  <button className={smallButton} onClick={() => void updateStaff(s, s.role, !s.active)}>{s.active ? 'Deactivate' : 'Reactivate'}</button>
                </span>,
          ])} />
      )}

      {edit && (
        <Dialog title={`Edit ${DEFS[edit.key].label.toLowerCase()}`} description={DEFS[edit.key].hint} onClose={() => setEdit(null)}
          onSubmit={() => void saveSetting()} busy={busy} error={error}>
          <Field label={DEFS[edit.key].label} type={DEFS[edit.key].kind === 'number' ? 'number' : 'text'} min={0} step="any" value={edit.value} required
            onChange={v => setEdit(e => (e ? { ...e, value: v } : e))} />
        </Dialog>
      )}
      {staffDialog && (
        <Dialog title="Add staff member" description="Creates a login for the admin. Share the password with them securely."
          onClose={() => setStaffDialog(false)} onSubmit={() => void addStaff()} busy={busy} error={error} submitLabel="Create account">
          <Field label="Full name" value={staffForm.fullName} required onChange={v => setStaffForm(f => ({ ...f, fullName: v }))} />
          <Field label="Email" type="email" value={staffForm.email} required onChange={v => setStaffForm(f => ({ ...f, email: v }))} />
          <Field label="Temporary password" type="password" value={staffForm.password} required hint="At least 10 characters." onChange={v => setStaffForm(f => ({ ...f, password: v }))} />
          <SelectField label="Role" value={staffForm.role} onChange={v => setStaffForm(f => ({ ...f, role: v }))} options={[{ value: 'Staff', label: 'Staff' }, { value: 'Manager', label: 'Manager' }]} />
        </Dialog>
      )}
      {toast.node}
    </PageShell>
  );
}
