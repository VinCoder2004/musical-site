export type Period = "day" | "week" | "month" | "year" | "all";

export interface KPIData {
  totalSales: number;
  totalPurchases: number;
  totalRevenue: number;
  transactions: number;
  aov: number;
  bestSeller: string;
  salesChange: number;
  purchasesChange: number;
  revenueChange: number;
  transactionsChange: number;
  aovChange: number;
}

export interface ChartPoint {
  label: string;
  revenue: number;
  purchases: number;
}
export interface WeeklyPoint {
  week: string;
  current: number;
  previous: number;
}
export interface CategoryData {
  name: string;
  value: number;
  amount: number;
}
export interface TopProduct {
  rank: number;
  name: string;
  category: string;
  units: number;
  revenue: number;
  pct: number;
  trend: "up" | "down" | "flat";
}
export interface ComparisonMetric {
  label: string;
  current: number;
  previous: number;
}
export interface InsightData {
  mostPurchased: string;
  fastestSelling: string;
  lowestSelling: string;
  highestRevenueCategory: string;
  productsSold: number;
  decliningProducts: string[];
  decliningCount: number;
}
export interface Transaction {
  id: string;
  date: string;
  customer: string;
  product: string;
  brand?: string;
  model?: string;
  category: string;
  qty: number;
  total: number;
  status: "Completed" | "Processing" | "Cancelled" | "Refunded";
}

export interface DashboardState {
  kpi: KPIData;
  chartData: ChartPoint[];
  categories: CategoryData[];
  topProducts: TopProduct[];
  comparison: ComparisonMetric[];
  comparisonLabel: string;
  weeklyComparison?: WeeklyPoint[];
  insights: InsightData;
  transactions: Transaction[];
  rangeLabel: string;
  vsLabel: string;
}

export const PERIOD_LABELS: Record<Period, string> = {
  day: "This Day",
  week: "This Week",
  month: "This Month",
  year: "This Year",
  all: "All Time",
};

export const VS_LABELS: Record<Period, string> = {
  day: "vs yesterday",
  week: "vs last week",
  month: "vs last month",
  year: "vs last year",
  all: "vs previous period",
};

export function fmt(n: number, prefix = "₱"): string {
  if (n >= 1_000_000) return `${prefix}${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${prefix}${n.toLocaleString("en-PH")}`;
  return `${prefix}${n.toLocaleString("en-PH")}`;
}

export function fmtShort(n: number): string {
  if (n >= 1_000_000) return `₱${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `₱${(n / 1_000).toFixed(0)}K`;
  return `₱${n}`;
}
