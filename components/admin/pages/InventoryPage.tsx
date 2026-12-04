'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Warehouse } from 'lucide-react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { friendlyError } from '@/lib/errors';
import { Dialog, Field, linkButton, num, PageShell, peso, Pill, SelectField, shortDate, smallButton, TableCard, toCsv, downloadText, useToast } from '../ui';
import { useAdminStats } from '../useAdminStats';
import { productStatus, type PageProps, type ProductRow } from './types';

interface SupplierOpt { id: string; name: string; brands: string[] }
interface RestockRow {
  id: number; qty: number; unit_cost: number | string; status: string; requested_at: string;
  musical_products: { name: string; brand: string } | null; musical_suppliers: { name: string } | null;
}

export default function InventoryPage({ onChanged }: PageProps) {
  const { stats, reload } = useAdminStats();
  const toast = useToast();
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierOpt[]>([]);
  const [restocks, setRestocks] = useState<RestockRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [dialog, setDialog] = useState<'adjust' | 'reorder' | null>(null);
  const [form, setForm] = useState({ product: '', delta: '', reason: '', supplier: '', qty: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    const supabase = supabaseBrowser();
    const [p, s, r] = await Promise.all([
      supabase.from('musical_products').select('*').order('sku'),
      supabase.from('musical_suppliers').select('id, name, brands').eq('active', true).order('id'),
      supabase.from('musical_restock_orders')
        .select('id, qty, unit_cost, status, requested_at, musical_products(name, brand), musical_suppliers(name)')
        .order('requested_at', { ascending: false }).limit(12),
    ]);
    setProducts((p.data ?? []) as ProductRow[]);
    setSuppliers((s.data ?? []) as SupplierOpt[]);
    setRestocks((r.data ?? []) as unknown as RestockRow[]);
    setLoading(false);
  }, []);
  useEffect(() => { void load(); }, [load]);

  const refresh = async () => { await load(); void reload(); onChanged(); };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter(p => p.active);
    return q ? list.filter(p => `${p.sku} ${p.name} ${p.brand} ${p.category} ${productStatus(p)}`.toLowerCase().includes(q)) : list;
  }, [products, search]);

  const supplierFor = (productId: string) => {
    const brand = products.find(p => p.id === productId)?.brand;
    return suppliers.find(s => brand && s.brands.includes(brand))?.id ?? suppliers[0]?.id ?? '';
  };

  const open = (kind: 'adjust' | 'reorder', productId?: string) => {
    const first = productId ?? filtered[0]?.id ?? '';
    setForm({ product: first, delta: '', reason: '', supplier: supplierFor(first), qty: '' });
    setError('');
    setDialog(kind);
  };

  async function submit() {
    setBusy(true);
    setError('');
    const supabase = supabaseBrowser();
    if (dialog === 'adjust') {
      const delta = Number(form.delta);
      if (!Number.isInteger(delta) || delta === 0) { setBusy(false); return setError('Enter a whole number other than 0 (use a minus sign to remove stock).'); }
      const { error: rpcError } = await supabase.rpc('musical_adjust_stock', { p_product_id: form.product, p_delta: delta, p_reason: form.reason.trim() });
      setBusy(false);
      if (rpcError) return setError(friendlyError(rpcError));
      toast.show('Stock adjusted.');
    } else {
      const qty = Number(form.qty);
      if (!Number.isInteger(qty) || qty < 1) { setBusy(false); return setError('Enter the quantity to order.'); }
      const { error: rpcError } = await supabase.rpc('musical_create_restock', { p_supplier_id: form.supplier, p_product_id: form.product, p_qty: qty, p_unit_cost: null });
      setBusy(false);
      if (rpcError) return setError(friendlyError(rpcError));
      toast.show('Restock order created.');
    }
    setDialog(null);
    await refresh();
  }

  async function restockAction(id: number, action: 'receive' | 'cancel') {
    const { error: rpcError } = await supabaseBrowser().rpc(action === 'receive' ? 'musical_receive_restock' : 'musical_cancel_restock', { p_id: id });
    if (rpcError) return toast.show(friendlyError(rpcError), true);
    toast.show(action === 'receive' ? 'Stock received and added to inventory.' : 'Restock order cancelled.');
    await refresh();
  }

  const exportCsv = () => {
    downloadText(`szkc-inventory-${new Date().toISOString().slice(0, 10)}.csv`,
      toCsv(['SKU', 'Product', 'Category', 'On Hand', 'Reorder Point', 'Unit Cost', 'Status'],
        filtered.map(p => [p.sku, `${p.brand} ${p.name}`, p.category, p.stock, p.low_stock_at, p.cost, productStatus(p)])));
    toast.show('Inventory report downloaded.');
  };

  const productOptions = products.filter(p => p.active).map(p => ({ value: p.id, label: `${p.sku} · ${p.brand} ${p.name} (${p.stock} on hand)` }));

  return (
    <PageShell icon={Warehouse} color="#1F7A73" bg="#E6F4F3" title="Inventory" subtitle="Track stock levels, movements, and reorder points."
      actions={[{ label: 'Adjust Stock', onClick: () => open('adjust'), icon: 'plus' }, { label: 'Reorder', onClick: () => open('reorder') }, { label: 'Export Report', onClick: exportCsv, icon: 'download' }]}
      stats={[
        { label: 'Total SKUs', value: stats ? num(stats.inventory.skus) : '—' },
        { label: 'Low Stock Alerts', value: stats ? num(stats.inventory.lowStock) : '—' },
        { label: 'Reorder Pending', value: stats ? num(stats.inventory.reorderPending) : '—' },
        { label: 'Warehouse Value', value: stats ? peso(stats.inventory.warehouseValue) : '—' },
      ]}>
      <TableCard title="Inventory Records" color="#1F7A73" search={search} onSearch={setSearch} loading={loading}
        columns={['SKU', 'Product', 'Category', 'On Hand', 'Reorder Point', 'Status', '']}
        rows={filtered.map(p => [
          p.sku, `${p.brand} ${p.name}`, p.category, num(p.stock), num(p.low_stock_at),
          <Pill key="s" text={productStatus(p)} />,
          <button key="a" className={linkButton} style={{ color: '#1F7A73' }} onClick={() => open('adjust', p.id)}>Adjust</button>,
        ])} />

      <TableCard title="Restock Orders" color="#1F7A73" loading={loading} empty="No restock orders yet. Use Reorder to request stock from a supplier."
        columns={['Order', 'Product', 'Supplier', 'Qty', 'Unit Cost', 'Requested', 'Status', '']}
        rows={restocks.map(r => [
          `RST-${String(r.id).padStart(4, '0')}`,
          r.musical_products ? `${r.musical_products.brand} ${r.musical_products.name}` : '—',
          r.musical_suppliers?.name ?? '—',
          num(r.qty), peso(r.unit_cost), shortDate(r.requested_at),
          <Pill key="s" text={r.status} />,
          r.status === 'Requested'
            ? <span key="x" className="flex gap-1.5">
                <button className={smallButton} onClick={() => void restockAction(r.id, 'receive')}>Mark received</button>
                <button className={smallButton} onClick={() => void restockAction(r.id, 'cancel')}>Cancel</button>
              </span>
            : '',
        ])} />

      {dialog && (
        <Dialog title={dialog === 'adjust' ? 'Adjust stock' : 'Reorder from supplier'}
          description={dialog === 'adjust' ? 'Record a correction or stock movement. Use a negative number to remove units.' : 'Create a restock order. Mark it received when the delivery arrives.'}
          onClose={() => setDialog(null)} onSubmit={() => void submit()} busy={busy} error={error}
          submitLabel={dialog === 'adjust' ? 'Save adjustment' : 'Create order'}>
          <SelectField label="Product" value={form.product} required options={productOptions}
            onChange={v => setForm(f => ({ ...f, product: v, supplier: supplierFor(v) }))} />
          {dialog === 'adjust' ? (
            <>
              <Field label="Quantity change" type="number" step={1} value={form.delta} required placeholder="e.g. 12 or -2" onChange={v => setForm(f => ({ ...f, delta: v }))} />
              <Field label="Reason" value={form.reason} required placeholder="Recount, damaged, returned…" onChange={v => setForm(f => ({ ...f, reason: v }))} />
            </>
          ) : (
            <>
              <SelectField label="Supplier" value={form.supplier} required options={suppliers.map(s => ({ value: s.id, label: s.name }))} onChange={v => setForm(f => ({ ...f, supplier: v }))} />
              <Field label="Order quantity" type="number" min={1} step={1} value={form.qty} required onChange={v => setForm(f => ({ ...f, qty: v }))} />
            </>
          )}
        </Dialog>
      )}
      {toast.node}
    </PageShell>
  );
}
