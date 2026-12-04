'use client';
import { TrendingUp, TrendingDown, Minus, Music } from 'lucide-react';
import type { TopProduct } from '@/lib/dashboard';
import { fmt } from '@/lib/dashboard';

interface Props { products: TopProduct[]; }

const RANK_COLORS = ['#C8963E', '#9CA3AF', '#B45309', '#6B7280', '#6B7280'];

export default function TopProducts({ products }: Props) {
  const maxUnits = Math.max(...products.map(p => p.units));

  return (
    <div className="bg-white rounded-2xl p-5 shadow-sm border border-[#E5E1DC]">
      <div className="mb-4">
        <h3 className="font-bold text-gray-800 text-sm" style={{ fontFamily: 'Manrope, sans-serif' }}>Top Selling Instruments</h3>
        <p className="text-xs text-gray-400 mt-0.5">By units sold this period</p>
      </div>

      <div className="space-y-3">
        {products.map((p, i) => (
          <div key={p.name} className="flex items-center gap-3 group hover:bg-[#F7F5F2] rounded-xl p-2 -mx-2 transition-colors duration-150">
            {/* Rank */}
            <span
              className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
              style={{ background: i < 3 ? RANK_COLORS[i] + '22' : '#F3F4F6', color: i < 3 ? RANK_COLORS[i] : '#6B7280' }}
            >
              {p.rank}
            </span>

            {/* Icon */}
            <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: '#F7F5F2' }}>
              <Music size={14} style={{ color: '#C8963E' }} />
            </div>

            {/* Name + bar */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between mb-0.5">
                <span className="text-xs font-semibold text-gray-800 truncate">{p.name}</span>
                <span className="text-xs font-semibold text-gray-700 ml-2 tabular-nums">{fmt(p.revenue)}</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex-1 h-1.5 rounded-full bg-gray-100 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${(p.units / maxUnits) * 100}%`, background: '#C8963E' }}
                  />
                </div>
                <span className="text-[10px] text-gray-400 tabular-nums w-16 flex-shrink-0">{p.units.toLocaleString()} units</span>
              </div>
            </div>

            {/* Trend */}
            <div className="flex-shrink-0">
              {p.trend === 'up' && <TrendingUp size={13} className="text-green-500" />}
              {p.trend === 'down' && <TrendingDown size={13} className="text-red-400" />}
              {p.trend === 'flat' && <Minus size={13} className="text-gray-400" />}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
