"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  ChevronDown,
  Menu,
  ShoppingBag,
  BarChart2,
  DollarSign,
  Hash,
  Calculator,
  Music,
  Check,
  Settings,
  FileText,
  PackageSearch,
  CalendarRange,
  LogOut,
} from "lucide-react";
import Sidebar, { type NavPage } from "@/components/Sidebar";
import AdminPages from "@/components/admin/AdminPages";
import KPICard from "@/components/KPICard";
import SalesChart from "@/components/SalesChart";
import DonutChart from "@/components/DonutChart";
import TopProducts from "@/components/TopProducts";
import ComparisonChart from "@/components/ComparisonChart";
import InsightsGrid from "@/components/InsightsGrid";
import RecentPurchases from "@/components/RecentPurchases";
import {
  PERIOD_LABELS,
  type DashboardState,
  type Period,
} from "@/lib/dashboard";
import type { AdminProfile } from "@/lib/types";
import { supabaseBrowser } from "@/lib/supabase/client";
import { friendlyError } from "@/lib/errors";

const PERIODS: Period[] = ["day", "week", "month", "year", "all"];
const PERIOD_SHORT: Record<Period, string> = {
  day: "Day",
  week: "Week",
  month: "Month",
  year: "Year",
  all: "All",
};

type Notice = {
  id: string;
  title: string;
  detail: string;
  time: string;
  page: NavPage;
  filter?: string;
  icon: typeof Bell;
};

const isoDate = (d: Date) => {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

export default function AdminApp({ admin }: { admin: AdminProfile }) {
  const router = useRouter();
  const today = isoDate(new Date());
  const monthStart = isoDate(
    new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  );
  const [period, setPeriod] = useState<Period>("month");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [fadeKey, setFadeKey] = useState(0);
  const [activePage, setActivePage] = useState<NavPage>("Dashboard");
  const [pageFilter, setPageFilter] = useState<{
    page: NavPage;
    value: string;
  } | null>(null);
  const [openHeaderMenu, setOpenHeaderMenu] = useState<
    "notifications" | "profile" | null
  >(null);
  const [readNotifications, setReadNotifications] = useState<string[]>([]);
  const [showCustomRange, setShowCustomRange] = useState(false);
  const [customRange, setCustomRange] = useState<{
    from: string;
    to: string;
  } | null>(null);
  const [customDraft, setCustomDraft] = useState({
    from: monthStart,
    to: today,
  });
  const prevPeriod = useRef(period);
  const headerActionsRef = useRef<HTMLDivElement>(null);

  const [data, setData] = useState<DashboardState | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [stats, setStats] = useState<{
    inventory: { lowStock: number; reorderPending: number };
    orders: { processing: number };
  } | null>(null);
  const requestId = useRef(0);

  const loadDashboard = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    setLoadError("");
    const args = customRange
      ? { p_period: "custom", p_from: customRange.from, p_to: customRange.to }
      : { p_period: period, p_from: null, p_to: null };
    const { data: result, error } = await supabaseBrowser().rpc(
      "musical_dashboard",
      args,
    );
    if (id !== requestId.current) return; // a newer request superseded this one
    if (error || !result) {
      setLoadError(friendlyError(error));
      setLoading(false);
      return;
    }
    const next = result as DashboardState;
    setData({ ...next, weeklyComparison: next.weeklyComparison ?? undefined });
    setLoading(false);
  }, [period, customRange]);

  const loadStats = useCallback(async () => {
    const { data: result } = await supabaseBrowser().rpc("musical_admin_stats");
    if (result) setStats(result as typeof stats);
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);
  useEffect(() => {
    void loadStats();
  }, [loadStats]);

  const refreshAll = useCallback(() => {
    void loadStats();
    void loadDashboard();
  }, [loadStats, loadDashboard]);

  const signOut = async () => {
    await supabaseBrowser().auth.signOut();
    const portal = process.env.NEXT_PUBLIC_PORTAL_URL;
    if (portal) {
      window.location.href = portal;
      return;
    }
    router.replace("/admin/login");
    router.refresh();
  };

  const notifications: Notice[] = [];
  if (stats && stats.inventory.lowStock > 0) {
    notifications.push({
      id: `low-${stats.inventory.lowStock}`,
      title: `${stats.inventory.lowStock} products need attention`,
      detail: "Low-stock or sold-out items are ready for review.",
      time: "Live",
      page: "Inventory",
      filter: "attention",
      icon: PackageSearch,
    });
  }
  if (stats && stats.orders.processing > 0) {
    notifications.push({
      id: `proc-${stats.orders.processing}`,
      title: `${stats.orders.processing} orders are processing`,
      detail: "Confirm payment and complete or cancel them.",
      time: "Live",
      page: "Purchases",
      filter: "Processing",
      icon: ShoppingBag,
    });
  }
  if (stats && stats.inventory.reorderPending > 0) {
    notifications.push({
      id: `restock-${stats.inventory.reorderPending}`,
      title: `${stats.inventory.reorderPending} restock orders awaiting delivery`,
      detail: "Mark them received when the supplier delivers.",
      time: "Live",
      page: "Inventory",
      icon: FileText,
    });
  }
  const NOTIFICATIONS = notifications;

  const dashboardReady = data !== null;

  const switchPeriod = (p: Period) => {
    if (p === period && !customRange) return;
    prevPeriod.current = period;
    setPeriod(p);
    setCustomRange(null);
    setShowCustomRange(false);
    setFadeKey((k) => k + 1);
  };

  const applyCustomRange = () => {
    if (
      !customDraft.from ||
      !customDraft.to ||
      customDraft.from > customDraft.to
    )
      return;
    setCustomRange({ ...customDraft });
    setShowCustomRange(false);
    setFadeKey((key) => key + 1);
  };

  const customRangeControl = () => (
    <div className="relative flex-shrink-0">
      <button
        onClick={() => setShowCustomRange((open) => !open)}
        className="px-3 py-1.5 rounded-lg border text-xs font-semibold transition-all duration-200 cursor-pointer whitespace-nowrap flex items-center gap-1.5"
        style={
          customRange
            ? { background: "#C8963E", borderColor: "#C8963E", color: "#fff" }
            : {
                background: "#FFFDF9",
                borderColor: "#C8963E",
                color: "#8B6428",
              }
        }
        aria-expanded={showCustomRange}
      >
        <CalendarRange size={12} />
        Custom Date Range
      </button>
      {showCustomRange && (
        <div className="fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 top-auto mt-2 z-50 sm:w-80 rounded-2xl border border-[#E5E1DC] bg-white p-4 shadow-xl">
          <div className="mb-3">
            <div
              className="text-sm font-bold text-gray-900"
              style={{ fontFamily: "Manrope, sans-serif" }}
            >
              Custom date range
            </div>
            <div className="text-[11px] text-gray-400 mt-0.5">
              Update all dashboard results and revenue analytics.
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">
              Start date
              <input
                type="date"
                min="2023-12-01"
                max={customDraft.to || today}
                value={customDraft.from}
                onChange={(event) =>
                  setCustomDraft((draft) => ({
                    ...draft,
                    from: event.target.value,
                  }))
                }
                className="mt-1.5 w-full rounded-lg border border-[#E5E1DC] bg-[#F7F5F2] px-2.5 py-2 text-xs font-normal normal-case tracking-normal text-gray-700 outline-none focus:ring-2 focus:ring-[#C8963E]/30"
              />
            </label>
            <label className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">
              End date
              <input
                type="date"
                min={customDraft.from || "2023-12-01"}
                max={today}
                value={customDraft.to}
                onChange={(event) =>
                  setCustomDraft((draft) => ({
                    ...draft,
                    to: event.target.value,
                  }))
                }
                className="mt-1.5 w-full rounded-lg border border-[#E5E1DC] bg-[#F7F5F2] px-2.5 py-2 text-xs font-normal normal-case tracking-normal text-gray-700 outline-none focus:ring-2 focus:ring-[#C8963E]/30"
              />
            </label>
          </div>
          <div className="mt-4 flex items-center justify-between">
            {customRange ? (
              <button
                onClick={() => {
                  setCustomRange(null);
                  setShowCustomRange(false);
                  setFadeKey((key) => key + 1);
                }}
                className="text-[11px] font-semibold text-gray-500 hover:text-gray-700 cursor-pointer"
              >
                Clear custom range
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <button
                onClick={() => setShowCustomRange(false)}
                className="rounded-lg border border-[#E5E1DC] px-3 py-1.5 text-[11px] font-semibold text-gray-600 hover:bg-[#F7F5F2] cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={applyCustomRange}
                disabled={
                  !customDraft.from ||
                  !customDraft.to ||
                  customDraft.from > customDraft.to
                }
                className="rounded-lg bg-[#C8963E] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#B58432] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                Apply range
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  useEffect(() => {
    const handler = () => {
      if (window.innerWidth >= 1024) setMobileSidebarOpen(false);
    };
    window.addEventListener("resize", handler);
    return () => window.removeEventListener("resize", handler);
  }, []);

  useEffect(() => {
    const closeMenus = (event: PointerEvent) => {
      if (!headerActionsRef.current?.contains(event.target as Node))
        setOpenHeaderMenu(null);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenHeaderMenu(null);
    };
    document.addEventListener("pointerdown", closeMenus);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeMenus);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  const navigateFromMenu = (page: NavPage, filter?: string) => {
    setActivePage(page);
    setPageFilter(filter ? { page, value: filter } : null);
    setOpenHeaderMenu(null);
  };
  const navigateTo = (page: NavPage) => {
    setActivePage(page);
    setPageFilter(null);
  };
  const badges = {
    Purchases: stats?.orders.processing ?? 0,
    Inventory: stats?.inventory.lowStock ?? 0,
  };

  const unreadCount = NOTIFICATIONS.filter(
    (notification) => !readNotifications.includes(notification.id),
  ).length;

  return (
    <div
      className="flex h-screen overflow-hidden"
      style={{ background: "#F7F5F2" }}
    >
      {/* Desktop sidebar */}
      <div
        className="hidden lg:flex flex-col h-full flex-shrink-0 transition-all duration-300"
        style={{ width: sidebarCollapsed ? 64 : 220 }}
      >
        <Sidebar
          collapsed={sidebarCollapsed}
          onToggle={() => setSidebarCollapsed((c) => !c)}
          activePage={activePage}
          onNavigate={navigateTo}
          adminName={admin.fullName}
          adminRole={admin.role === "Manager" ? "Store Manager" : "Staff"}
          badges={badges}
        />
      </div>

      {/* Mobile sidebar overlay */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 h-full flex flex-col shadow-2xl">
            <Sidebar
              collapsed={false}
              onToggle={() => setMobileSidebarOpen(false)}
              activePage={activePage}
              onNavigate={(p) => {
                navigateTo(p);
                setMobileSidebarOpen(false);
              }}
              adminName={admin.fullName}
              adminRole={admin.role === "Manager" ? "Store Manager" : "Staff"}
              badges={badges}
            />
          </div>
          <div
            className="flex-1"
            style={{ background: "rgba(0,0,0,0.5)" }}
            onClick={() => setMobileSidebarOpen(false)}
          />
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 flex flex-col h-full overflow-hidden min-w-0">
        {/* Header */}
        <header className="bg-white border-b border-[#E5E1DC] px-4 py-3 flex-shrink-0">
          {/* Top row */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <button
                className="lg:hidden p-2 rounded-lg hover:bg-[#F7F5F2] text-gray-600 cursor-pointer flex-shrink-0"
                onClick={() => setMobileSidebarOpen(true)}
              >
                <Menu size={18} />
              </button>
              <div className="min-w-0">
                <h1
                  className="text-base font-bold text-gray-900 leading-none truncate"
                  style={{ fontFamily: "Manrope, sans-serif" }}
                >
                  {activePage}
                </h1>
                <p className="text-[11px] text-gray-400 mt-0.5 hidden sm:block truncate">
                  {activePage === "Dashboard"
                    ? "Monitor store sales, purchases, and inventory performance."
                    : `Manage ${activePage.toLowerCase()} for SZKC Musical Instrument Store.`}
                </p>
              </div>
            </div>

            <div
              ref={headerActionsRef}
              className="relative flex items-center gap-1.5 flex-shrink-0"
            >
              <button
                onClick={() =>
                  setOpenHeaderMenu((menu) =>
                    menu === "notifications" ? null : "notifications",
                  )
                }
                className="relative p-2 rounded-xl hover:bg-[#F7F5F2] transition-colors cursor-pointer"
                aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`}
                aria-expanded={openHeaderMenu === "notifications"}
                aria-haspopup="menu"
              >
                <Bell size={16} className="text-gray-600" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-red-500 text-white text-[9px] font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>
              <button
                onClick={() =>
                  setOpenHeaderMenu((menu) =>
                    menu === "profile" ? null : "profile",
                  )
                }
                className="flex items-center gap-2 px-2 py-1.5 rounded-xl hover:bg-[#F7F5F2] cursor-pointer transition-colors text-left"
                aria-expanded={openHeaderMenu === "profile"}
                aria-haspopup="menu"
              >
                <div
                  className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white flex-shrink-0"
                  style={{ background: "#C8963E" }}
                >
                  {admin.fullName.charAt(0).toUpperCase()}
                </div>
                <div className="hidden md:block">
                  <div className="text-xs font-semibold text-gray-800 leading-none whitespace-nowrap">
                    {admin.fullName}
                  </div>
                  <div className="text-[10px] text-gray-400 mt-0.5">
                    {admin.role === "Manager" ? "Store Manager" : "Staff"}
                  </div>
                </div>
                <ChevronDown
                  size={12}
                  className={`text-gray-400 hidden md:block transition-transform ${openHeaderMenu === "profile" ? "rotate-180" : ""}`}
                />
              </button>

              {openHeaderMenu === "notifications" && (
                <div
                  role="menu"
                  className="absolute right-0 top-full mt-2 w-[min(22rem,calc(100vw-2rem))] bg-white rounded-2xl border border-[#E5E1DC] shadow-xl z-50 overflow-hidden"
                >
                  <div className="flex items-center justify-between px-4 py-3 border-b border-[#F0EDE8]">
                    <div>
                      <div
                        className="text-sm font-bold text-gray-900"
                        style={{ fontFamily: "Manrope, sans-serif" }}
                      >
                        Notifications
                      </div>
                      <div className="text-[11px] text-gray-400">
                        {unreadCount
                          ? `${unreadCount} unread updates`
                          : "You’re all caught up"}
                      </div>
                    </div>
                    {unreadCount > 0 && (
                      <button
                        onClick={() =>
                          setReadNotifications(
                            NOTIFICATIONS.map(
                              (notification) => notification.id,
                            ),
                          )
                        }
                        className="flex items-center gap-1 text-[11px] font-semibold text-[#1F7A73] hover:underline cursor-pointer"
                      >
                        <Check size={12} /> Mark all read
                      </button>
                    )}
                  </div>
                  <div className="p-2">
                    {NOTIFICATIONS.length === 0 && (
                      <div className="p-4 text-center text-xs text-gray-400">
                        Nothing needs your attention right now.
                      </div>
                    )}
                    {NOTIFICATIONS.map((notification) => {
                      const Icon = notification.icon;
                      const unread = !readNotifications.includes(
                        notification.id,
                      );
                      return (
                        <button
                          key={notification.id}
                          role="menuitem"
                          onClick={() => {
                            setReadNotifications((current) =>
                              current.includes(notification.id)
                                ? current
                                : [...current, notification.id],
                            );
                            navigateFromMenu(
                              notification.page,
                              notification.filter,
                            );
                          }}
                          className="w-full flex items-start gap-3 p-3 rounded-xl hover:bg-[#F7F5F2] transition-colors text-left cursor-pointer"
                        >
                          <span className="w-8 h-8 rounded-lg bg-[#F4EBDD] text-[#C8963E] flex items-center justify-center flex-shrink-0">
                            <Icon size={15} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-start justify-between gap-2">
                              <span className="text-xs font-semibold text-gray-800">
                                {notification.title}
                              </span>
                              {unread && (
                                <span className="w-2 h-2 mt-1 rounded-full bg-[#C8963E] flex-shrink-0" />
                              )}
                            </span>
                            <span className="block text-[11px] text-gray-500 mt-0.5">
                              {notification.detail}
                            </span>
                            <span className="block text-[10px] text-gray-400 mt-1">
                              {notification.time}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <button
                    onClick={() => navigateFromMenu("Settings")}
                    className="w-full py-3 border-t border-[#F0EDE8] text-xs font-semibold text-gray-600 hover:bg-[#F7F5F2] transition-colors cursor-pointer"
                  >
                    Notification settings
                  </button>
                </div>
              )}

              {openHeaderMenu === "profile" && (
                <div
                  role="menu"
                  className="absolute right-0 top-full mt-2 w-64 bg-white rounded-2xl border border-[#E5E1DC] shadow-xl z-50 overflow-hidden"
                >
                  <div className="p-4 border-b border-[#F0EDE8]">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center text-sm font-bold text-white"
                        style={{ background: "#C8963E" }}
                      >
                        {admin.fullName.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-gray-900 truncate">
                          {admin.fullName}
                        </div>
                        <div className="text-xs text-gray-400">
                          {admin.role === "Manager" ? "Store Manager" : "Staff"}
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="p-2">
                    <button
                      role="menuitem"
                      onClick={() => navigateFromMenu("Settings")}
                      className="w-full flex items-center gap-3 p-3 rounded-xl text-xs font-medium text-gray-700 hover:bg-[#F7F5F2] transition-colors cursor-pointer"
                    >
                      <Settings size={15} className="text-gray-400" />
                      Account settings
                    </button>
                    <button
                      role="menuitem"
                      onClick={() => navigateFromMenu("Reports")}
                      className="w-full flex items-center gap-3 p-3 rounded-xl text-xs font-medium text-gray-700 hover:bg-[#F7F5F2] transition-colors cursor-pointer"
                    >
                      <FileText size={15} className="text-gray-400" />
                      View manager activity
                    </button>
                  </div>
                  <div className="p-2 pt-0">
                    <button
                      role="menuitem"
                      onClick={() => void signOut()}
                      className="w-full flex items-center gap-3 p-3 rounded-xl text-xs font-medium text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                    >
                      <LogOut size={15} />
                      Sign out
                    </button>
                  </div>
                  <div className="px-4 py-3 border-t border-[#F0EDE8] text-[10px] text-gray-400">
                    Signed in to SZKC Analytics
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Period selector */}
          {activePage === "Dashboard" && (
            <div className="mt-3">
              {/* Mobile: compact pills row */}
              <div className="flex sm:hidden gap-1 overflow-x-auto pb-0.5 no-scrollbar">
                {PERIODS.map((p) => (
                  <button
                    key={p}
                    onClick={() => switchPeriod(p)}
                    className="flex-shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap"
                    style={
                      period === p && !customRange
                        ? { background: "#C8963E", color: "#fff" }
                        : { background: "#F0EDE8", color: "#6B7280" }
                    }
                  >
                    {PERIOD_SHORT[p]}
                  </button>
                ))}
                {customRangeControl()}
              </div>
              {/* Tablet+: full labels */}
              <div
                className="hidden sm:flex items-center gap-1 p-1 rounded-xl w-fit"
                style={{ background: "#F0EDE8" }}
              >
                {PERIODS.map((p) => (
                  <button
                    key={p}
                    onClick={() => switchPeriod(p)}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 cursor-pointer whitespace-nowrap"
                    style={
                      period === p && !customRange
                        ? { background: "#C8963E", color: "#fff" }
                        : { color: "#6B7280" }
                    }
                  >
                    {PERIOD_LABELS[p]}
                  </button>
                ))}
                {customRangeControl()}
              </div>
              <p className="text-[11px] text-gray-400 mt-1.5">
                {data?.rangeLabel ?? " "}
              </p>
            </div>
          )}
        </header>

        {/* Body */}
        {activePage !== "Dashboard" && (
          <AdminPages
            key={`${activePage}:${pageFilter?.page === activePage ? pageFilter.value : ""}`}
            page={activePage}
            admin={admin}
            filter={
              pageFilter?.page === activePage ? pageFilter.value : undefined
            }
            onNavigate={navigateTo}
            onChanged={refreshAll}
          />
        )}

        {activePage === "Dashboard" && !dashboardReady && (
          <div className="flex-1 flex items-center justify-center text-sm text-gray-400">
            {loadError ? (
              <div className="text-center">
                <p className="text-red-600 font-medium">{loadError}</p>
                <button
                  onClick={() => void loadDashboard()}
                  className="mt-3 rounded-lg border border-[#E5E1DC] bg-white px-3 py-1.5 text-xs font-semibold text-gray-600 cursor-pointer"
                >
                  Try again
                </button>
              </div>
            ) : (
              "Loading dashboard…"
            )}
          </div>
        )}

        {activePage === "Dashboard" && dashboardReady && data && (
          <div
            className="flex-1 overflow-y-auto px-3 sm:px-5 py-4 space-y-4"
            key={fadeKey}
            style={{ opacity: loading ? 0.6 : 1, transition: "opacity .15s" }}
          >
            {/* KPI cards — 2 cols on mobile, 3 on md, 6 on xl */}
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2 sm:gap-3">
              <KPICard
                label="Total Sales"
                value={data.kpi.totalSales.toLocaleString("en-PH") + " units"}
                change={data.kpi.salesChange}
                vsLabel={data.vsLabel}
                icon={<ShoppingBag size={15} style={{ color: "#C8963E" }} />}
                isText
              />
              <KPICard
                label="Purchases"
                value={data.kpi.totalPurchases.toLocaleString("en-PH")}
                change={data.kpi.purchasesChange}
                vsLabel={data.vsLabel}
                icon={<BarChart2 size={15} style={{ color: "#1F7A73" }} />}
                isText
              />
              <KPICard
                label="Revenue"
                value={data.kpi.totalRevenue}
                change={data.kpi.revenueChange}
                vsLabel={data.vsLabel}
                icon={<DollarSign size={15} style={{ color: "#C8963E" }} />}
              />
              <KPICard
                label="Transactions"
                value={data.kpi.transactions.toLocaleString("en-PH")}
                change={data.kpi.transactionsChange}
                vsLabel={data.vsLabel}
                icon={<Hash size={15} style={{ color: "#3B82F6" }} />}
                isText
              />
              <KPICard
                label="Avg. Order"
                value={data.kpi.aov}
                change={data.kpi.aovChange}
                vsLabel={data.vsLabel}
                icon={<Calculator size={15} style={{ color: "#8B5CF6" }} />}
              />
              <KPICard
                label="Best-Selling"
                value={data.kpi.bestSeller}
                change={0}
                vsLabel={data.vsLabel}
                icon={<Music size={15} style={{ color: "#EC4899" }} />}
                isText
              />
            </div>

            {/* Charts row — stacked on mobile, side-by-side on lg */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 sm:gap-5">
              <div className="lg:col-span-2">
                <SalesChart data={data.chartData} />
              </div>
              <div className="lg:col-span-1">
                <DonutChart
                  categories={data.categories}
                  totalRevenue={data.kpi.totalRevenue}
                />
              </div>
            </div>

            {/* Top products + comparison — stacked on mobile */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-5">
              <TopProducts products={data.topProducts} />
              <ComparisonChart
                data={data.comparison}
                label={data.comparisonLabel}
                weeklyData={data.weeklyComparison}
              />
            </div>

            <InsightsGrid insights={data.insights} />
            <RecentPurchases transactions={data.transactions} />

            <div className="h-4" />
          </div>
        )}
      </div>
    </div>
  );
}
