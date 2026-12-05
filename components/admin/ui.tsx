'use client';

import { useEffect, useRef, useState, type CSSProperties, type ElementType, type ReactNode } from 'react';
import { CheckCircle2, ChevronLeft, ChevronRight, Download, PlusCircle, Search, X, AlertTriangle } from 'lucide-react';

export const STATUS_PILL: Record<string, { bg: string; color: string }> = {
  Active: { bg: '#DCFCE7', color: '#16A34A' },
  Inactive: { bg: '#F3F4F6', color: '#6B7280' },
  'Out of Stock': { bg: '#FEE2E2', color: '#DC2626' },
  'Low Stock': { bg: '#FEF3C7', color: '#D97706' },
  Sufficient: { bg: '#DCFCE7', color: '#16A34A' },
  Completed: { bg: '#DCFCE7', color: '#16A34A' },
  Processing: { bg: '#FEF3C7', color: '#D97706' },
  Cancelled: { bg: '#F3F4F6', color: '#EF4444' },
  Refunded: { bg: '#F3E8FF', color: '#7C3AED' },
  Preferred: { bg: '#FEF3E2', color: '#9A6B20' },
  Good: { bg: '#E6F4F3', color: '#1F7A73' },
  'Review Due': { bg: '#FEF3C7', color: '#D97706' },
  Requested: { bg: '#FEF3C7', color: '#D97706' },
  Paid: { bg: '#DCFCE7', color: '#16A34A' },
  Pending: { bg: '#FEF3C7', color: '#D97706' },
  Failed: { bg: '#FEE2E2', color: '#DC2626' },
  Received: { bg: '#DCFCE7', color: '#16A34A' },
  Manager: { bg: '#FEF3E2', color: '#9A6B20' },
  Staff: { bg: '#E6F4F3', color: '#1F7A73' },
};

export function Pill({ text }: { text: string }) {
  const pill = STATUS_PILL[text] ?? { bg: '#F3F4F6', color: '#6B7280' };
  return (
    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap" style={{ background: pill.bg, color: pill.color }}>
      {text}
    </span>
  );
}

export const peso = (n: number | string | null | undefined) =>
  `₱${Math.round(Number(n ?? 0)).toLocaleString('en-PH')}`;

export const num = (n: number | string | null | undefined) => Number(n ?? 0).toLocaleString('en-PH');

export const shortDate = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'Asia/Manila' }) : '—';

export const monthYear = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString('en-PH', { month: 'short', year: 'numeric', timeZone: 'Asia/Manila' }) : '—';

/** CSV with protection against spreadsheet formula injection (cells starting with = + - @). */
export function toCsv(columns: string[], rows: (string | number | null | undefined)[][]): string {
  const cell = (value: string | number | null | undefined) => {
    let text = value === null || value === undefined ? '' : String(value);
    if (/^[=+\-@\t\r]/.test(text) && Number.isNaN(Number(text))) text = `'${text}`;
    return `"${text.replaceAll('"', '""')}"`;
  };
  return [columns, ...rows].map(row => row.map(cell).join(',')).join('\n');
}

export function downloadText(filename: string, content: string, type = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function useToast() {
  const [toast, setToast] = useState<{ text: string; error?: boolean } | null>(null);
  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(null), 3600);
    return () => window.clearTimeout(timeout);
  }, [toast]);
  const node = toast ? (
    <div
      role="status"
      className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[70] flex items-center gap-2 rounded-xl px-4 py-3 text-xs font-semibold text-white shadow-xl"
      style={{ background: toast.error ? '#B91C1C' : '#2B1B14' }}
    >
      {toast.error ? <AlertTriangle size={15} /> : <CheckCircle2 size={15} className="text-[#C8963E]" />}
      {toast.text}
    </div>
  ) : null;
  return { show: (text: string, error = false) => setToast({ text, error }), node };
}

export type PageAction = { label: string; onClick: () => void; icon?: 'plus' | 'download' | ReactNode };

export function PageShell({
  icon: Icon, color, bg, title, subtitle, actions, stats, children,
}: {
  icon: ElementType; color: string; bg: string; title: string; subtitle: string;
  actions: PageAction[]; stats: { label: string; value: string }[]; children: ReactNode;
}) {
  return (
    <div className="flex-1 overflow-y-auto px-3 sm:px-5 py-4 space-y-4" style={{ animation: 'fadeIn 0.2s ease' }}>
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: bg }}>
            <Icon size={20} style={{ color }} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-gray-900 leading-none" style={{ fontFamily: 'Manrope, sans-serif' }}>{title}</h2>
            <p className="text-xs text-gray-400 mt-1">{subtitle}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {actions.map((action, index) => (
            <button
              key={action.label}
              onClick={action.onClick}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                index === 0 ? 'text-white hover:opacity-90' : 'border border-[#E5E1DC] text-gray-600 hover:bg-[#F0EDE8] bg-white'
              }`}
              style={index === 0 ? { background: color } : {}}
            >
              {action.icon === 'plus' || (index === 0 && !action.icon) ? <PlusCircle size={13} /> : null}
              {action.icon === 'download' ? <Download size={13} /> : null}
              {action.icon && action.icon !== 'plus' && action.icon !== 'download' ? action.icon : null}
              {action.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {stats.map(stat => (
          <div key={stat.label} className="bg-white rounded-2xl p-4 border border-[#E5E1DC] shadow-sm">
            <div className="text-[11px] font-medium uppercase tracking-wider text-gray-400 mb-1">{stat.label}</div>
            <div className="text-xl font-bold text-gray-900" style={{ fontFamily: 'Manrope, sans-serif' }}>{stat.value}</div>
          </div>
        ))}
      </div>

      {children}
      <div className="h-4" />
    </div>
  );
}

export function TableCard({
  title, color, search, onSearch, toolbar, columns, rows, loading, empty = 'No records found', footer,
}: {
  title: string; color: string; search?: string; onSearch?: (value: string) => void; toolbar?: ReactNode;
  columns: string[]; rows: ReactNode[][]; loading?: boolean; empty?: string; footer?: ReactNode;
}) {
  return (
    <div className="bg-white rounded-2xl border border-[#E5E1DC] shadow-sm overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#F0EDE8] flex-wrap">
        <h3 className="font-bold text-gray-800 text-sm" style={{ fontFamily: 'Manrope, sans-serif' }}>{title}</h3>
        <div className="flex items-center gap-2 flex-wrap">
          {toolbar}
          {onSearch && (
            <div className="relative">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                value={search ?? ''}
                onChange={event => onSearch(event.target.value)}
                placeholder="Search..."
                className="pl-8 pr-3 py-1.5 text-xs border border-[#E5E1DC] rounded-lg bg-[#F7F5F2] outline-none focus:ring-2 w-40"
                style={{ '--tw-ring-color': color + '40' } as CSSProperties}
              />
            </div>
          )}
        </div>
      </div>
      <div className="overflow-x-auto" style={{ opacity: loading ? 0.55 : 1, transition: 'opacity .15s' }}>
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-[#F0EDE8]">
              {columns.map(column => (
                <th key={column} className="text-left py-2.5 px-4 text-[11px] font-semibold text-gray-400 uppercase tracking-wider whitespace-nowrap">{column}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i} className={`border-b border-[#F7F5F2] hover:bg-[#F7F5F2] transition-colors duration-100 ${i % 2 !== 0 ? 'bg-[#FAFAF9]' : ''}`}>
                {row.map((cell, j) => (
                  <td key={j} className="py-3 px-4 text-gray-700 whitespace-nowrap">
                    {j === 0 && typeof cell === 'string' ? <span className="font-mono text-[10px] text-gray-500">{cell}</span> : cell}
                  </td>
                ))}
              </tr>
            ))}
            {rows.length === 0 && loading && Array.from({ length: 6 }).map((_, i) => (
              <tr key={`sk${i}`} className="border-b border-[#F7F5F2]">
                {columns.map((column, j) => (
                  <td key={column + j} className="py-3.5 px-4"><span className="sk-bar" style={{ width: `${55 + ((i * 7 + j * 13) % 40)}%` }} /></td>
                ))}
              </tr>
            ))}
            {rows.length === 0 && !loading && (
              <tr><td colSpan={columns.length} className="text-center py-10 text-gray-400">{empty}</td></tr>
            )}
          </tbody>
        </table>
      </div>
      {footer}
    </div>
  );
}

export function Pager({ page, pageSize, total, onPage }: { page: number; pageSize: number; total: number; onPage: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (total <= pageSize) return <div className="px-5 py-3 text-[11px] text-gray-400">{num(total)} record{total === 1 ? '' : 's'}</div>;
  const from = page * pageSize + 1;
  const to = Math.min(total, (page + 1) * pageSize);
  return (
    <div className="flex items-center justify-between px-5 py-3 border-t border-[#F0EDE8] text-[11px] text-gray-500">
      <span>Showing {num(from)}–{num(to)} of {num(total)}</span>
      <div className="flex items-center gap-1">
        <button disabled={page === 0} onClick={() => onPage(page - 1)} className="p-1.5 rounded-lg border border-[#E5E1DC] disabled:opacity-40 cursor-pointer hover:bg-[#F7F5F2]" aria-label="Previous page"><ChevronLeft size={13} /></button>
        <span className="px-2">Page {page + 1} / {num(pages)}</span>
        <button disabled={page + 1 >= pages} onClick={() => onPage(page + 1)} className="p-1.5 rounded-lg border border-[#E5E1DC] disabled:opacity-40 cursor-pointer hover:bg-[#F7F5F2]" aria-label="Next page"><ChevronRight size={13} /></button>
      </div>
    </div>
  );
}

export function Dialog({
  title, description, onClose, onSubmit, submitLabel = 'Save', busy, error, wide, children, hideSubmit,
}: {
  title: string; description?: string; onClose: () => void; onSubmit?: () => void; submitLabel?: string;
  busy?: boolean; error?: string; wide?: boolean; children: ReactNode; hideSubmit?: boolean;
}) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', close);
    return () => document.removeEventListener('keydown', close);
  }, [onClose]);
  useEffect(() => {
    panel.current?.querySelector<HTMLElement>('input:not([disabled]):not([type=hidden]), select, textarea')?.focus();
  }, []);
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.45)' }}
      onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
      <div ref={panel} role="dialog" aria-modal="true" aria-label={title}
        className={`w-full ${wide ? 'max-w-2xl' : 'max-w-md'} max-h-[90vh] overflow-y-auto bg-white rounded-2xl border border-[#E5E1DC] shadow-2xl`}>
        <div className="flex items-start justify-between gap-4 px-5 pt-5">
          <div>
            <h3 className="text-base font-bold text-gray-900" style={{ fontFamily: 'Manrope, sans-serif' }}>{title}</h3>
            {description && <p className="text-xs text-gray-400 mt-1">{description}</p>}
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-[#F7F5F2] text-gray-400 cursor-pointer" aria-label="Close"><X size={16} /></button>
        </div>
        <form className="px-5 py-4 space-y-3" onSubmit={event => { event.preventDefault(); onSubmit?.(); }}>
          {children}
          {error && <p role="alert" className="text-xs font-medium text-red-600">{error}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="rounded-xl border border-[#E5E1DC] px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-[#F7F5F2] cursor-pointer">{hideSubmit ? 'Close' : 'Cancel'}</button>
            {!hideSubmit && (
              <button type="submit" disabled={busy} className="rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer" style={{ background: '#C8963E' }}>
                {busy ? 'Working…' : submitLabel}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

const inputClass = 'mt-1.5 w-full rounded-lg border border-[#E5E1DC] bg-[#F7F5F2] px-3 py-2 text-xs font-normal normal-case tracking-normal text-gray-800 outline-none focus:ring-2 focus:ring-[#C8963E]/30';
const labelClass = 'block text-[10px] font-semibold uppercase tracking-wider text-gray-500';

export function Field({
  label, value, onChange, type = 'text', required, placeholder, min, max, step, hint, disabled,
}: {
  label: string; value: string; onChange: (value: string) => void; type?: string; required?: boolean;
  placeholder?: string; min?: number | string; max?: number | string; step?: number | string; hint?: string; disabled?: boolean;
}) {
  return (
    <label className={labelClass}>
      {label}
      <input type={type} value={value} required={required} placeholder={placeholder} min={min} max={max} step={step}
        disabled={disabled} onChange={event => onChange(event.target.value)} className={inputClass} />
      {hint && <span className="block mt-1 text-[10px] font-normal normal-case tracking-normal text-gray-400">{hint}</span>}
    </label>
  );
}

export function TextArea({ label, value, onChange, rows = 3 }: { label: string; value: string; onChange: (value: string) => void; rows?: number }) {
  return (
    <label className={labelClass}>
      {label}
      <textarea rows={rows} value={value} onChange={event => onChange(event.target.value)} className={inputClass} />
    </label>
  );
}

export function SelectField({
  label, value, onChange, options, required,
}: {
  label: string; value: string; onChange: (value: string) => void; required?: boolean;
  options: { value: string; label: string }[];
}) {
  return (
    <label className={labelClass}>
      {label}
      <select value={value} required={required} onChange={event => onChange(event.target.value)} className={inputClass}>
        {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>
  );
}

export function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 text-xs text-gray-700 cursor-pointer">
      <input type="checkbox" checked={checked} onChange={event => onChange(event.target.checked)} />
      {label}
    </label>
  );
}

export const linkButton = 'text-xs font-semibold cursor-pointer hover:underline';
export const smallButton = 'inline-flex items-center gap-1.5 rounded-lg border border-[#E5E1DC] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-gray-600 hover:bg-[#F7F5F2] cursor-pointer disabled:opacity-50';
