"use client";
import {
  LayoutDashboard,
  Package,
  Warehouse,
  ShoppingCart,
  TrendingUp,
  Users,
  FileText,
  Settings,
  ChevronLeft,
  ChevronRight,
  Music2,
  Handshake,
} from "lucide-react";

export type NavPage =
  | "Dashboard"
  | "Products"
  | "Inventory"
  | "Suppliers"
  | "Purchases"
  | "Sales"
  | "Customers"
  | "Reports"
  | "Settings";

const NAV: { icon: React.ElementType; label: NavPage }[] = [
  { icon: LayoutDashboard, label: "Dashboard" },
  { icon: Package, label: "Products" },
  { icon: Warehouse, label: "Inventory" },
  { icon: Handshake, label: "Suppliers" },
  { icon: ShoppingCart, label: "Purchases" },
  { icon: TrendingUp, label: "Sales" },
  { icon: Users, label: "Customers" },
  { icon: FileText, label: "Reports" },
  { icon: Settings, label: "Settings" },
];

import React from "react";

interface Props {
  collapsed: boolean;
  onToggle: () => void;
  activePage: NavPage;
  onNavigate: (page: NavPage) => void;
  adminName: string;
  adminRole: string;
  badges?: Partial<Record<NavPage, number>>;
}

export default function Sidebar({
  collapsed,
  onToggle,
  activePage,
  onNavigate,
  adminName,
  adminRole,
  badges,
}: Props) {
  return (
    <aside
      className="flex flex-col h-full transition-all duration-300"
      style={{ background: "#2B1B14", width: collapsed ? 64 : 220 }}
    >
      {/* Logo */}
      <div className="flex items-center gap-3 px-4 py-5 border-b border-white/10">
        <div
          className="flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center"
          style={{ background: "#C8963E" }}
        >
          <Music2 size={16} className="text-white" />
        </div>
        {!collapsed && (
          <div className="overflow-hidden">
            <div
              className="text-white font-bold text-base leading-none"
              style={{ fontFamily: "Manrope, sans-serif" }}
            >
              SZKC
            </div>
            <div className="text-xs mt-0.5" style={{ color: "#C8963E" }}>
              Musical Instrument Store
            </div>
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 py-4 overflow-y-auto">
        {NAV.map(({ icon: Icon, label }) => {
          const active = activePage === label;
          return (
            <button
              key={label}
              onClick={() => onNavigate(label)}
              className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium transition-all duration-150 rounded-lg mx-1 mb-0.5 cursor-pointer
                ${active ? "text-white" : "text-white/50 hover:text-white/80 hover:bg-white/5"}`}
              style={
                active
                  ? {
                      background: "rgba(200,150,62,0.18)",
                      color: "#C8963E",
                      width: "calc(100% - 8px)",
                    }
                  : { width: "calc(100% - 8px)" }
              }
              title={collapsed ? label : undefined}
            >
              <span className="relative flex-shrink-0">
                <Icon size={18} />
                {collapsed && !!badges?.[label] && (
                  <span className="absolute -top-1 -right-1 h-2 w-2 rounded-full bg-[#C8963E] ring-2 ring-[#2B1B14]" />
                )}
              </span>
              {!collapsed && <span className="truncate">{label}</span>}
              {!collapsed && !!badges?.[label] && (
                <span
                  className="ml-auto min-w-[20px] rounded-full bg-[#C8963E] px-1.5 py-0.5 text-center text-[10px] font-bold leading-none text-[#2B1B14]"
                  aria-label={`${badges?.[label]} need attention`}
                >
                  {badges[label]}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Profile card */}
      <div className="border-t border-white/10 p-3">
        <button
          onClick={() => onNavigate("Settings")}
          className={`w-full flex items-center gap-3 p-2 rounded-lg hover:bg-white/10 transition-colors cursor-pointer text-left ${collapsed ? "justify-center" : ""}`}
          style={{ background: "rgba(255,255,255,0.06)" }}
          title={collapsed ? "Account settings" : undefined}
          aria-label="Open account settings"
        >
          <div
            className="w-7 h-7 rounded-full flex-shrink-0 flex items-center justify-center text-xs font-bold text-white"
            style={{ background: "#C8963E" }}
          >
            {adminName.charAt(0).toUpperCase()}
          </div>
          {!collapsed && (
            <div className="overflow-hidden">
              <div className="text-white text-xs font-semibold truncate">
                {adminName}
              </div>
              <div className="text-white/40 text-xs truncate">{adminRole}</div>
            </div>
          )}
        </button>
      </div>

      {/* Collapse toggle */}
      <button
        onClick={onToggle}
        className="flex items-center justify-center py-3 text-white/30 hover:text-white/60 transition-colors border-t border-white/10 cursor-pointer"
      >
        {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
      </button>
    </aside>
  );
}
