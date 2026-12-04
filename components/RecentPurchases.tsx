'use client';
import { useEffect, useMemo, useState } from 'react';
import { Search, ChevronLeft, ChevronRight, ExternalLink, X, CalendarRange } from 'lucide-react';
import type { Transaction } from '@/lib/dashboard';
import { fmt } from '@/lib/dashboard';

type Status = Transaction['status'] | 'All';

interface Props { transactions: Transaction[]; }

const STATUS_STYLES: Record<Transaction['status'], { bg: string; text: string }> = {
  Completed: { bg: '#DCFCE7', text: '#16A34A' },
  Processing: { bg: '#FEF3C7', text: '#D97706' },
  Cancelled: { bg: '#F3F4F6', text: '#EF4444' },
  Refunded: { bg: '#F3E8FF', text: '#7C3AED' },
};

export default function RecentPurchases({ transactions }: Props) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<Status>('All');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [showDateRange, setShowDateRange] = useState(false);
  const [page, setPage] = useState(0);
  const [isViewingAll, setIsViewingAll] = useState(false);
  const PER_PAGE = isViewingAll ? 20 : 5;

  const filtered = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    return transactions.filter(t => {
      const matchSearch = !normalizedSearch || [t.id, t.customer, t.product, t.brand ?? '', t.model ?? '', t.category].some(v =>
        v.toLowerCase().includes(normalizedSearch)
      );
      const matchStatus = statusFilter === 'All' || t.status === statusFilter;
      const dateCode = t.id.match(/^TXN-(\d{2})(\d{2})(\d{2})-/);
      const transactionDate = dateCode ? `20${dateCode[1]}-${dateCode[2]}-${dateCode[3]}` : '';
      const matchDateFrom = !dateFrom || !transactionDate || transactionDate >= dateFrom;
      const matchDateTo = !dateTo || !transactionDate || transactionDate <= dateTo;
      return matchSearch && matchStatus && matchDateFrom && matchDateTo;
    });
  }, [dateFrom, dateTo, search, statusFilter, transactions]);

  const pages = Math.ceil(filtered.length / PER_PAGE);
  const visible = filtered.slice(page * PER_PAGE, page * PER_PAGE + PER_PAGE);

  useEffect(() => {
    setPage(0);
  }, [transactions]);

  useEffect(() => {
    setPage(current => Math.min(current, Math.max(0, pages - 1)));
  }, [pages]);

  useEffect(() => {
    if (!isViewingAll) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsViewingAll(false);
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [isViewingAll]);

  const toggleViewAll = () => {
    setIsViewingAll(current => !current);
    setPage(0);
  };

  return (
    <>
      {isViewingAll && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[1px]"
          onClick={() => setIsViewingAll(false)}
          aria-hidden="true"
        />
      )}
      <div className={`bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-[#E5E1DC] ${
        isViewingAll ? 'fixed inset-2 sm:inset-6 z-50 flex flex-col overflow-hidden shadow-2xl' : ''
      }`}>
      <div className="flex items-start justify-between mb-4 flex-wrap gap-2">
        <div>
          <h3 className="font-bold text-gray-800 text-sm" style={{ fontFamily: 'Manrope, sans-serif' }}>Recent Purchases</h3>
          <p className="text-xs text-gray-400 mt-0.5">
            {isViewingAll ? `Browsing all ${filtered.length.toLocaleString('en-PH')} transactions this period` : 'Latest transactions this period'}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              value={search}
              onChange={e => { setSearch(e.target.value); setPage(0); }}
              placeholder="Search..."
              className="pl-8 pr-3 py-1.5 text-xs border border-[#E5E1DC] rounded-lg bg-[#F7F5F2] outline-none focus:ring-2 focus:ring-[#C8963E]/30 w-40"
            />
          </div>
          <select
            value={statusFilter}
            onChange={e => { setStatusFilter(e.target.value as Status); setPage(0); }}
            className="px-3 py-1.5 text-xs border border-[#E5E1DC] rounded-lg bg-[#F7F5F2] outline-none cursor-pointer"
          >
            {(['All', 'Completed', 'Processing', 'Cancelled', 'Refunded'] as Status[]).map(s => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <div className="relative">
            <button
              onClick={() => setShowDateRange(current => !current)}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                dateFrom || dateTo
                  ? 'border-[#C8963E] bg-[#FEF3E2] text-[#9A6B20]'
                  : 'border-[#E5E1DC] text-gray-600 hover:bg-[#F7F5F2]'
              }`}
              aria-expanded={showDateRange}
            >
              <CalendarRange size={12} />
              {dateFrom || dateTo ? 'Custom range' : 'Date range'}
            </button>
            {showDateRange && (
              <div className="absolute right-0 top-full mt-2 z-20 w-72 rounded-xl border border-[#E5E1DC] bg-white p-3 shadow-xl">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 mb-2">Custom date range</div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-[10px] font-medium text-gray-500">
                    From
                    <input
                      type="date"
                      value={dateFrom}
                      max={dateTo || undefined}
                      onChange={event => { setDateFrom(event.target.value); setPage(0); }}
                      className="mt-1 w-full rounded-lg border border-[#E5E1DC] bg-[#F7F5F2] px-2 py-1.5 text-xs text-gray-700 outline-none focus:ring-2 focus:ring-[#C8963E]/30"
                    />
                  </label>
                  <label className="text-[10px] font-medium text-gray-500">
                    To
                    <input
                      type="date"
                      value={dateTo}
                      min={dateFrom || undefined}
                      onChange={event => { setDateTo(event.target.value); setPage(0); }}
                      className="mt-1 w-full rounded-lg border border-[#E5E1DC] bg-[#F7F5F2] px-2 py-1.5 text-xs text-gray-700 outline-none focus:ring-2 focus:ring-[#C8963E]/30"
                    />
                  </label>
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <button
                    onClick={() => { setDateFrom(''); setDateTo(''); setPage(0); }}
                    disabled={!dateFrom && !dateTo}
                    className="text-[11px] font-semibold text-gray-500 hover:text-gray-700 disabled:opacity-40 cursor-pointer"
                  >
                    Clear range
                  </button>
                  <button
                    onClick={() => setShowDateRange(false)}
                    className="rounded-lg bg-[#C8963E] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#B58432] cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>
            )}
          </div>
          <button
            onClick={toggleViewAll}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#E5E1DC] text-gray-600 hover:bg-[#F7F5F2] transition-colors cursor-pointer"
            aria-label={isViewingAll ? 'Close all purchases view' : 'View all purchases'}
          >
            {isViewingAll ? 'Close' : 'View all'}
            {isViewingAll ? <X size={12} /> : <ExternalLink size={11} />}
          </button>
        </div>
      </div>

      <div className={`overflow-auto ${isViewingAll ? 'flex-1 min-h-0 border-y border-[#F0EDE8]' : ''}`}>
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-[#F0EDE8]">
              {['Transaction ID', 'Date', 'Customer', 'Instrument', 'Brand', 'Model', 'Category', 'Qty', 'Total', 'Status'].map(h => (
                <th key={h} className="text-left py-2 px-2 text-[11px] font-semibold text-gray-400 uppercase tracking-wider whitespace-nowrap">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map((t, i) => (
              <tr key={t.id} className={`border-b border-[#F7F5F2] hover:bg-[#F7F5F2] transition-colors duration-100 ${i % 2 === 0 ? '' : 'bg-[#FAFAF9]'}`}>
                <td className="py-2.5 px-2 font-mono text-[10px] text-gray-500">{t.id}</td>
                <td className="py-2.5 px-2 text-gray-600 whitespace-nowrap">{t.date}</td>
                <td className="py-2.5 px-2 font-medium text-gray-800">{t.customer}</td>
                <td className="py-2.5 px-2 text-gray-700">{t.product}</td>
                <td className="py-2.5 px-2 text-gray-600 font-medium">{t.brand}</td>
                <td className="py-2.5 px-2 text-gray-500 whitespace-nowrap">{t.model}</td>
                <td className="py-2.5 px-2 text-gray-500">{t.category}</td>
                <td className="py-2.5 px-2 text-center text-gray-700 font-medium">{t.qty}</td>
                <td className="py-2.5 px-2 font-semibold text-gray-800 tabular-nums">{fmt(t.total)}</td>
                <td className="py-2.5 px-2">
                  <span
                    className="px-2 py-0.5 rounded-full text-[10px] font-semibold"
                    style={{ background: STATUS_STYLES[t.status].bg, color: STATUS_STYLES[t.status].text }}
                  >
                    {t.status}
                  </span>
                </td>
              </tr>
            ))}
            {visible.length === 0 && (
              <tr><td colSpan={10} className="text-center py-8 text-gray-400 text-xs">No transactions found for these filters</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {pages > 1 && (
        <div className="flex items-center justify-between mt-4">
          <span className="text-xs text-gray-400">
            Showing {page * PER_PAGE + 1}–{Math.min((page + 1) * PER_PAGE, filtered.length)} of {filtered.length.toLocaleString('en-PH')}
            {isViewingAll && ` · Page ${page + 1} of ${pages.toLocaleString('en-PH')}`}
          </span>
          <div className="flex gap-1">
            <button onClick={() => setPage(p => Math.max(0, p - 1))} disabled={page === 0}
              className="w-7 h-7 flex items-center justify-center rounded-lg border border-[#E5E1DC] text-gray-500 hover:bg-[#F7F5F2] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer">
              <ChevronLeft size={13} />
            </button>
            <button onClick={() => setPage(p => Math.min(pages - 1, p + 1))} disabled={page >= pages - 1}
              className="w-7 h-7 flex items-center justify-center rounded-lg border border-[#E5E1DC] text-gray-500 hover:bg-[#F7F5F2] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer">
              <ChevronRight size={13} />
            </button>
          </div>
        </div>
      )}
      </div>
    </>
  );
}
