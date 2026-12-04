'use client';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import type { ReactNode } from 'react';
import { fmt } from '@/lib/dashboard';

interface Props {
  label: string;
  value: string | number;
  change: number;
  vsLabel: string;
  icon: ReactNode;
  isText?: boolean;
}

export default function KPICard({ label, value, change, vsLabel, icon, isText }: Props) {
  const pos = change > 0;
  const neg = change < 0;

  return (
    <div className="bg-white rounded-2xl p-3 sm:p-4 shadow-sm border border-[#E5E1DC] hover:shadow-md transition-shadow duration-200 flex flex-col gap-2">
      <div className="flex items-start justify-between gap-1">
        <div className="p-1.5 rounded-xl flex-shrink-0" style={{ background: '#F7F5F2' }}>
          {icon}
        </div>
        {change !== 0 && (
          <span className={`flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded-full flex-shrink-0 ${
            pos ? 'bg-green-50 text-green-600' : neg ? 'bg-red-50 text-red-500' : 'bg-gray-100 text-gray-500'
          }`}>
            {pos ? <TrendingUp size={9} /> : neg ? <TrendingDown size={9} /> : <Minus size={9} />}
            {Math.abs(change)}%
          </span>
        )}
      </div>
      <div>
        <div className="text-[10px] font-medium uppercase tracking-wider text-gray-400 mb-0.5 truncate">{label}</div>
        <div className="text-lg sm:text-xl font-bold text-gray-900 leading-tight break-words" style={{ fontFamily: 'Manrope, sans-serif', wordBreak: 'break-word' }}>
          {isText ? value : typeof value === 'number' ? fmt(value) : value}
        </div>
      </div>
      <div className="text-[10px] text-gray-400 truncate">{vsLabel}</div>
    </div>
  );
}
