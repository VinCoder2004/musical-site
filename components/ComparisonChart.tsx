'use client';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import type { ComparisonMetric } from '@/lib/dashboard';
import { fmtShort } from '@/lib/dashboard';

export interface WeeklyPoint { week: string; current: number; previous: number; }

interface Props {
  data: ComparisonMetric[];
  label: string;
  weeklyData?: WeeklyPoint[];
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-[#E5E1DC] rounded-xl shadow-lg p-3 text-xs">
      <div className="font-semibold text-gray-700 mb-2">{label}</div>
      {payload.map((p: any) => (
        <div key={p.name} className="flex items-center gap-2 mb-1">
          <span className="w-2 h-2 rounded-sm inline-block" style={{ background: p.fill }} />
          <span className="text-gray-500">{p.name}:</span>
          <span className="font-semibold text-gray-800">{fmtShort(p.value)}</span>
        </div>
      ))}
    </div>
  );
};

export default function ComparisonChart({ data, label, weeklyData }: Props) {
  const pctDiff = (cur: number, prev: number) => {
    if (prev === 0) return cur === 0 ? '0.0%' : 'New';
    const d = ((cur - prev) / prev) * 100;
    return d >= 0 ? `+${d.toFixed(1)}%` : `${d.toFixed(1)}%`;
  };

  return (
    <div className="bg-white rounded-2xl p-5 shadow-sm border border-[#E5E1DC]">
      <div className="mb-4">
        <h3 className="font-bold text-gray-800 text-sm" style={{ fontFamily: 'Manrope, sans-serif' }}>{label}</h3>
        <p className="text-xs text-gray-400 mt-0.5">Period-over-period comparison</p>
      </div>

      {/* % diff badges */}
      <div className="grid grid-cols-4 gap-2 mb-4">
        {data.map(m => {
          const diff = m.previous === 0 ? m.current : ((m.current - m.previous) / m.previous) * 100;
          const pos = diff >= 0;
          return (
            <div key={m.label} className="text-center">
              <div className="text-[10px] text-gray-400 mb-1 truncate">{m.label}</div>
              <div className={`text-[11px] font-bold px-1.5 py-0.5 rounded-full inline-block ${pos ? 'bg-green-50 text-green-600' : 'bg-red-50 text-red-500'}`}>
                {pctDiff(m.current, m.previous)}
              </div>
            </div>
          );
        })}
      </div>

      {/* Metrics comparison bar chart */}
      <ResponsiveContainer width="100%" height={160}>
        <BarChart data={data} barCategoryGap="30%" barGap={3} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#F0EDE8" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#9CA3AF' }} axisLine={false} tickLine={false} />
          <YAxis tickFormatter={fmtShort} tick={{ fontSize: 10, fill: '#9CA3AF' }} axisLine={false} tickLine={false} width={46} />
          <Tooltip content={<CustomTooltip />} />
          <Legend iconType="square" iconSize={8} wrapperStyle={{ fontSize: 11, paddingTop: 6 }} />
          <Bar dataKey="current" name="Current" fill="#C8963E" radius={[4, 4, 0, 0]} />
          <Bar dataKey="previous" name="Previous" fill="#D4C9BB" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>

      {/* Weekly revenue bar chart — only shown for month period */}
      {weeklyData && (
        <>
          <div className="mt-5 mb-3 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-gray-700">Weekly Revenue Breakdown</p>
              <p className="text-[10px] text-gray-400 mt-0.5">September 2026 vs August 2026</p>
            </div>
            <div className="flex items-center gap-3 text-[10px] text-gray-500">
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm inline-block" style={{ background: '#C8963E' }} />Sep 2026</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm inline-block" style={{ background: '#D4C9BB' }} />Aug 2026</span>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={150}>
            <BarChart data={weeklyData} barCategoryGap="25%" barGap={3} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F0EDE8" vertical={false} />
              <XAxis dataKey="week" tick={{ fontSize: 11, fill: '#9CA3AF' }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={fmtShort} tick={{ fontSize: 10, fill: '#9CA3AF' }} axisLine={false} tickLine={false} width={46} />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="current" name="Sep 2026" fill="#C8963E" radius={[5, 5, 0, 0]} />
              <Bar dataKey="previous" name="Aug 2026" fill="#D4C9BB" radius={[5, 5, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </>
      )}
    </div>
  );
}
