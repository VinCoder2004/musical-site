'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';

export interface AdminStats {
  products: { total: number; active: number; outOfStock: number; avgPrice: number };
  inventory: { skus: number; lowStock: number; reorderPending: number; warehouseValue: number };
  suppliers: { active: number; preferred: number; followups: number; pendingRestocks: number };
  orders: { total: number; completed: number; processing: number; cancelledRefunded: number };
  sales: { ytdRevenue: number; unitsSold: number; avgOrder: number; growth: number };
  customers: { total: number; newThisMonth: number; repeat: number; avgLtv: number };
  reports: { generated: number; last: string | null };
  staff: { accounts: number; roles: number };
}

export function useAdminStats() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const reload = useCallback(async () => {
    const { data } = await supabaseBrowser().rpc('musical_admin_stats');
    if (data) setStats(data as AdminStats);
  }, []);
  useEffect(() => { void reload(); }, [reload]);
  return { stats, reload };
}
