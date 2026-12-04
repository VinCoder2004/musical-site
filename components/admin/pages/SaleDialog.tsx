'use client';

import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { friendlyError } from '@/lib/errors';
import { Dialog, Field, peso, SelectField, smallButton } from '../ui';

interface Opt { id: string; sku: string; name: string; brand: string; price: number | string; stock: number }

/** In-store order / sale. Prices and stock are enforced by the database function, not here. */
export default function SaleDialog({ mode, onClose, onDone }: { mode: 'order' | 'sale'; onClose: () => void; onDone: (orderId: string) => void }) {
  const [products, setProducts] = useState<Opt[]>([]);
  const [lines, setLines] = useState<{ id: string; qty: string }[]>([{ id: '', qty: '1' }]);
  const [form, setForm] = useState({ name: '', phone: '', email: '', payment: 'Cash' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    void supabaseBrowser().from('musical_products').select('id, sku, name, brand, price, stock')
      .eq('active', true).gt('stock', 0).order('sku')
      .then(({ data }) => {
        const list = (data ?? []) as Opt[];
        setProducts(list);
        setLines([{ id: list[0]?.id ?? '', qty: '1' }]);
      });
  }, []);

  const total = lines.reduce((sum, line) => sum + Number(products.find(p => p.id === line.id)?.price ?? 0) * (Number(line.qty) || 0), 0);

  async function submit() {
    const items = lines.filter(l => l.id).map(l => ({ id: l.id, qty: Number(l.qty) }));
    if (!items.length || items.some(i => !Number.isInteger(i.qty) || i.qty < 1 || i.qty > 10)) return setError('Choose at least one product (quantity 1–10).');
    setBusy(true);
    setError('');
    const { data, error: rpcError } = await supabaseBrowser().rpc('musical_record_sale', {
      p_name: form.name, p_phone: form.phone, p_email: form.email, p_items: items,
      p_payment: form.payment, p_status: mode === 'sale' ? 'Completed' : 'Processing',
    });
    setBusy(false);
    if (rpcError) return setError(friendlyError(rpcError));
    onDone((data as { order_id: string }).order_id);
  }

  return (
    <Dialog wide title={mode === 'sale' ? 'Record sale' : 'New order'}
      description={mode === 'sale' ? 'Record a completed in-store sale and update inventory.' : 'Start a customer order. Complete it once payment is confirmed.'}
      onClose={onClose} onSubmit={() => void submit()} busy={busy} error={error} submitLabel={mode === 'sale' ? 'Record sale' : 'Create order'}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Customer name" value={form.name} required onChange={v => setForm(f => ({ ...f, name: v }))} />
        <Field label="Mobile number" value={form.phone} placeholder="+63 917 555 0184" onChange={v => setForm(f => ({ ...f, phone: v }))} />
        <Field label="Email (optional)" type="email" value={form.email} hint="Links the sale to an existing customer." onChange={v => setForm(f => ({ ...f, email: v }))} />
        <SelectField label="Payment" value={form.payment} onChange={v => setForm(f => ({ ...f, payment: v }))}
          options={['Cash', 'GCash', 'Credit/Debit Card', 'Bank Transfer'].map(v => ({ value: v, label: v }))} />
      </div>
      <div className="space-y-2 pt-1">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">Items</div>
        {lines.map((line, index) => (
          <div key={index} className="flex items-end gap-2">
            <div className="flex-1">
              <SelectField label={index === 0 ? 'Product' : ''} value={line.id} required
                options={products.map(p => ({ value: p.id, label: `${p.brand} ${p.name} — ${peso(p.price)} (${p.stock} left)` }))}
                onChange={v => setLines(ls => ls.map((l, i) => i === index ? { ...l, id: v } : l))} />
            </div>
            <div className="w-20">
              <Field label={index === 0 ? 'Qty' : ''} type="number" min={1} max={10} step={1} value={line.qty} required
                onChange={v => setLines(ls => ls.map((l, i) => i === index ? { ...l, qty: v } : l))} />
            </div>
            {lines.length > 1 && (
              <button type="button" aria-label="Remove item" className="mb-0.5 p-2 rounded-lg text-gray-400 hover:bg-[#F7F5F2] cursor-pointer"
                onClick={() => setLines(ls => ls.filter((_, i) => i !== index))}><Trash2 size={14} /></button>
            )}
          </div>
        ))}
        <div className="flex items-center justify-between pt-1">
          <button type="button" className={smallButton} disabled={lines.length >= 10}
            onClick={() => setLines(ls => [...ls, { id: products[0]?.id ?? '', qty: '1' }])}>+ Add item</button>
          <div className="text-sm font-bold text-gray-900" style={{ fontFamily: 'Manrope, sans-serif' }}>Total {peso(total)}</div>
        </div>
      </div>
    </Dialog>
  );
}
