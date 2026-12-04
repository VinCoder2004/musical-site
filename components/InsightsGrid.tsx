'use client';
import { Star, Zap, TrendingDown, DollarSign, Package, AlertTriangle } from 'lucide-react';
import type { InsightData } from '@/lib/dashboard';

interface Props { insights: InsightData; }

export default function InsightsGrid({ insights }: Props) {
  const cards = [
    { icon: Star, label: 'Most Purchased', value: insights.mostPurchased, color: '#C8963E', bg: '#FEF3E2' },
    { icon: Zap, label: 'Fastest Selling', value: insights.fastestSelling, color: '#1F7A73', bg: '#E6F4F3' },
    { icon: TrendingDown, label: 'Lowest Selling', value: insights.lowestSelling, color: '#EF4444', bg: '#FEF2F2' },
    { icon: DollarSign, label: 'Top Revenue Category', value: insights.highestRevenueCategory, color: '#8B5CF6', bg: '#F5F3FF' },
    { icon: Package, label: 'Products Sold', value: insights.productsSold.toLocaleString('en-PH') + ' units', color: '#3B82F6', bg: '#EFF6FF' },
    { icon: AlertTriangle, label: 'Declining Products', value: null, color: '#EF4444', bg: '#FEF2F2', declining: true },
  ];

  return (
    <div className="bg-white rounded-2xl p-5 shadow-sm border border-[#E5E1DC]">
      <div className="mb-4">
        <h3 className="font-bold text-gray-800 text-sm" style={{ fontFamily: 'Manrope, sans-serif' }}>Inventory & Sales Insights</h3>
        <p className="text-xs text-gray-400 mt-0.5">Key performance indicators</p>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {cards.map(({ icon: Icon, label, value, color, bg, declining }) => (
          <div key={label} className="rounded-xl p-3 flex flex-col gap-2" style={{ background: bg }}>
            <div className="flex items-center gap-2">
              <Icon size={14} style={{ color }} />
              <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color }}>{label}</span>
            </div>
            {!declining ? (
              <div className="text-sm font-bold text-gray-800">{value}</div>
            ) : (
              <div>
                <div className="flex items-center gap-1.5 mb-1">
                  <span className="bg-red-500 text-white text-xs font-bold px-1.5 py-0.5 rounded-full">{insights.decliningCount}</span>
                  <span className="text-xs text-gray-600 font-medium">products</span>
                </div>
                <div className="text-[10px] text-gray-500 leading-relaxed">{insights.decliningProducts.join(', ')}</div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
