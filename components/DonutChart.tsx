'use client';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';
import type { CategoryData } from '@/lib/dashboard';
import { fmt } from '@/lib/dashboard';

const COLORS = ['#C8963E', '#1F7A73', '#3B82F6', '#8B5CF6', '#EC4899', '#F59E0B', '#10B981', '#6366F1'];

interface Props { categories: CategoryData[]; totalRevenue: number; }

const CustomTooltip = ({ active, payload }: any) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="bg-white border border-[#E5E1DC] rounded-xl shadow-lg p-3 text-xs">
      <div className="font-semibold text-gray-800 mb-1">{d.name}</div>
      <div className="text-gray-500">{d.value}% · {fmt(d.amount)}</div>
    </div>
  );
};

export default function DonutChart({ categories, totalRevenue }: Props) {
  return (
    <div className="bg-white rounded-2xl p-5 shadow-sm border border-[#E5E1DC] h-full">
      <h3 className="font-bold text-gray-800 text-sm mb-1" style={{ fontFamily: 'Manrope, sans-serif' }}>Sales by Category</h3>
      <p className="text-xs text-gray-400 mb-4">Revenue distribution</p>

      <div className="relative">
        <ResponsiveContainer width="100%" height={180}>
          <PieChart>
            <Pie
              data={categories}
              cx="50%"
              cy="50%"
              innerRadius={55}
              outerRadius={80}
              paddingAngle={2}
              dataKey="value"
              startAngle={90}
              endAngle={-270}
            >
              {categories.map((_, i) => (
                <Cell key={i} fill={COLORS[i % COLORS.length]} stroke="none" />
              ))}
            </Pie>
            <Tooltip content={<CustomTooltip />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <div className="text-[10px] text-gray-400 font-medium uppercase tracking-wider">Total</div>
          <div className="text-sm font-bold text-gray-800 mt-0.5" style={{ fontFamily: 'Manrope, sans-serif' }}>
            {fmt(totalRevenue)}
          </div>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5">
        {categories.map((cat, i) => (
          <div key={cat.name} className="flex items-center gap-1.5 min-w-0">
            <span className="w-2 h-2 rounded-sm flex-shrink-0" style={{ background: COLORS[i % COLORS.length] }} />
            <span className="text-[10px] text-gray-600 truncate flex-1">{cat.name}</span>
            <span className="text-[10px] font-semibold text-gray-800 tabular-nums flex-shrink-0">{cat.value}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}
