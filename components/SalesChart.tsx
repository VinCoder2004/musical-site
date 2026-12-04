'use client';
import { useState } from 'react';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';
import type { ChartPoint } from '@/lib/dashboard';
import { fmtShort } from '@/lib/dashboard';

type Series = 'revenue' | 'purchases' | 'trend';

interface Props { data: ChartPoint[]; }

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-[#E5E1DC] rounded-xl shadow-lg p-3 text-sm">
      <div className="font-semibold text-gray-700 mb-2">{label}</div>
      {payload.map((p: any) => (
        <div key={p.dataKey} className="flex items-center gap-2 mb-1">
          <span className="w-2 h-2 rounded-full inline-block" style={{ background: p.color }} />
          <span className="text-gray-500 capitalize">{p.dataKey}:</span>
          <span className="font-semibold text-gray-800">{fmtShort(p.value)}</span>
        </div>
      ))}
    </div>
  );
};

export default function SalesChart({ data }: Props) {
  const [series, setSeries] = useState<Series>('revenue');

  const trendData = data.map((d, i) => {
    const first = data[0].revenue;
    const last = data[data.length - 1].revenue;
    const progress = data.length <= 1 ? 0 : i / (data.length - 1);
    return { ...d, trend: Math.round(first + (last - first) * progress) };
  });

  const chips: { key: Series; label: string }[] = [
    { key: 'revenue', label: 'Revenue' },
    { key: 'purchases', label: 'Purchases' },
    { key: 'trend', label: 'Trend' },
  ];

  return (
    <div className="bg-white rounded-2xl p-5 shadow-sm border border-[#E5E1DC]">
      <div className="flex items-center justify-between mb-5">
        <div>
          <h3 className="font-bold text-gray-800 text-sm" style={{ fontFamily: 'Manrope, sans-serif' }}>Sales Analytics</h3>
          <p className="text-xs text-gray-400 mt-0.5">Revenue over time</p>
        </div>
        <div className="flex gap-1.5 p-1 rounded-xl" style={{ background: '#F7F5F2' }}>
          {chips.map(c => (
            <button
              key={c.key}
              onClick={() => setSeries(c.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-150 cursor-pointer ${
                series === c.key ? 'text-white shadow-sm' : 'text-gray-500 hover:text-gray-700'
              }`}
              style={series === c.key ? { background: '#C8963E' } : {}}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <ResponsiveContainer width="100%" height={180}>
        <AreaChart data={series === 'trend' ? trendData : data} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#C8963E" stopOpacity={0.25} />
              <stop offset="95%" stopColor="#C8963E" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="purGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#1F7A73" stopOpacity={0.25} />
              <stop offset="95%" stopColor="#1F7A73" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="trendGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#6366F1" stopOpacity={0.15} />
              <stop offset="95%" stopColor="#6366F1" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#F0EDE8" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#9CA3AF' }} axisLine={false} tickLine={false} />
          <YAxis tickFormatter={fmtShort} tick={{ fontSize: 11, fill: '#9CA3AF' }} axisLine={false} tickLine={false} width={56} />
          <Tooltip content={<CustomTooltip />} />
          {series === 'revenue' && (
            <Area type="monotone" dataKey="revenue" stroke="#C8963E" strokeWidth={2.5} fill="url(#revGrad)" dot={false} activeDot={{ r: 5, fill: '#C8963E', stroke: '#fff', strokeWidth: 2 }} />
          )}
          {series === 'purchases' && (
            <Area type="monotone" dataKey="purchases" stroke="#1F7A73" strokeWidth={2.5} fill="url(#purGrad)" dot={false} activeDot={{ r: 5, fill: '#1F7A73', stroke: '#fff', strokeWidth: 2 }} />
          )}
          {series === 'trend' && (
            <Area type="monotone" dataKey="trend" stroke="#6366F1" strokeWidth={2} strokeDasharray="6 3" fill="url(#trendGrad)" dot={false} activeDot={{ r: 5, fill: '#6366F1', stroke: '#fff', strokeWidth: 2 }} />
          )}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
