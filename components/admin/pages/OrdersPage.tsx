"use client";

import { useCallback, useEffect, useState } from "react";
import { ShoppingCart, TrendingUp } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { friendlyError } from "@/lib/errors";
import {
  Dialog,
  linkButton,
  num,
  PageShell,
  Pager,
  peso,
  Pill,
  shortDate,
  smallButton,
  TableCard,
  toCsv,
  downloadText,
  useToast,
} from "../ui";
import { useAdminStats } from "../useAdminStats";
import SaleDialog from "./SaleDialog";
import type { PageProps } from "./types";

const PAGE_SIZE = 15;

interface OrderRow {
  id: string;
  ordered_at: string;
  status: string;
  customer_name: string;
  product_label: string | null;
  brand: string | null;
  model: string | null;
  total: number | string;
  subtotal: number | string;
  units: number;
  payment_method: string;
  payment_status: string | null;
  items_summary: string | null;
  channel: string;
}

interface OrderDetail {
  id: string;
  status: string;
  channel: string;
  payment_method: string;
  subtotal: number | string;
  shipping_fee: number | string;
  total: number | string;
  ship_name: string | null;
  ship_phone: string | null;
  ship_address: string | null;
  ship_city: string | null;
  ship_postal: string | null;
  notes: string | null;
  ordered_at: string;
  musical_customers: {
    name: string;
    email: string | null;
    phone: string | null;
  } | null;
  musical_order_items: {
    qty: number;
    unit_price: number | string;
    musical_products: { name: string; brand: string } | null;
  }[];
  musical_payments: PaymentInfo | PaymentInfo[] | null;
}
interface PaymentInfo {
  status: string;
  method: string;
  reference: string | null;
  detail: string | null;
  paid_at: string | null;
  due_at: string | null;
}

const waitingForCustomer = (r: OrderRow) =>
  r.channel === "Online" &&
  r.payment_method !== "Cash on Delivery" &&
  r.payment_status !== "Paid";

const manilaStart = (date: string) => `${date}T00:00:00+08:00`;
const manilaNextDay = (date: string) =>
  new Date(
    new Date(`${date}T00:00:00+08:00`).getTime() + 86_400_000,
  ).toISOString();
const cleanSearch = (text: string) => text.replace(/[,()%*\\"]/g, " ").trim();

export default function OrdersPage({
  variant,
  onNavigate,
  onChanged,
  filter,
}: PageProps & { variant: "purchases" | "sales" }) {
  const isSales = variant === "sales";
  const { stats, reload } = useAdminStats();
  const toast = useToast();
  const [rows, setRows] = useState<OrderRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [status, setStatus] = useState(
    filter &&
      ["Processing", "Completed", "Cancelled", "Refunded"].includes(filter)
      ? filter
      : "All",
  );
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [confirm, setConfirm] = useState<{
    id: string;
    status: "Completed" | "Cancelled" | "Refunded";
    paid: boolean;
  } | null>(null);
  const [detail, setDetail] = useState<OrderDetail | null>(null);
  const [detailBusy, setDetailBusy] = useState(false);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [sale, setSale] = useState(false);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setDebounced(cleanSearch(search));
      setPage(0);
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [search]);

  const buildQuery = useCallback(
    (from: number, to: number, withCount: boolean) => {
      let query = supabaseBrowser()
        .from("musical_order_list")
        .select("*", withCount ? { count: "exact" } : undefined)
        .order("ordered_at", { ascending: false })
        .range(from, to);
      if (isSales) query = query.eq("status", "Completed");
      else if (status !== "All") query = query.eq("status", status);
      if (dateFrom) query = query.gte("ordered_at", manilaStart(dateFrom));
      if (dateTo) query = query.lt("ordered_at", manilaNextDay(dateTo));
      if (debounced)
        query = query.or(
          `id.ilike.%${debounced}%,customer_name.ilike.%${debounced}%,items_summary.ilike.%${debounced}%`,
        );
      return query;
    },
    [isSales, status, dateFrom, dateTo, debounced],
  );

  const load = useCallback(async () => {
    setLoading(true);
    const { data, count, error } = await buildQuery(
      page * PAGE_SIZE,
      page * PAGE_SIZE + PAGE_SIZE - 1,
      true,
    );
    if (error) toast.show(friendlyError(error), true);
    setRows((data ?? []) as OrderRow[]);
    setTotal(count ?? 0);
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buildQuery, page]);
  useEffect(() => {
    void load();
  }, [load]);

  async function runStatus() {
    if (!confirm) return;
    setConfirmBusy(true);
    const { error } = await supabaseBrowser().rpc("musical_set_order_status", {
      p_order_id: confirm.id,
      p_status: confirm.status,
    });
    setConfirmBusy(false);
    if (error) {
      toast.show(friendlyError(error), true);
      setConfirm(null);
      return;
    }
    toast.show(`Order ${confirm.id} marked ${confirm.status.toLowerCase()}.`);
    setConfirm(null);
    await load();
    void reload();
    onChanged();
  }

  async function openDetail(id: string) {
    setDetailBusy(true);
    const { data, error } = await supabaseBrowser()
      .from("musical_orders")
      .select(
        "id, status, channel, payment_method, subtotal, shipping_fee, total, ship_name, ship_phone, ship_address, ship_city, ship_postal, notes, ordered_at, musical_customers(name, email, phone), musical_order_items(qty, unit_price, musical_products(name, brand)), musical_payments(status, method, reference, detail, paid_at, due_at)",
      )
      .eq("id", id)
      .single();
    setDetailBusy(false);
    if (error || !data) return toast.show(friendlyError(error), true);
    setDetail(data as unknown as OrderDetail);
  }

  async function exportCsv() {
    const all: OrderRow[] = [];
    for (let from = 0; from < 5000; from += 1000) {
      const { data, error } = await buildQuery(from, from + 999, false);
      if (error) return toast.show(friendlyError(error), true);
      all.push(...((data ?? []) as OrderRow[]));
      if ((data ?? []).length < 1000) break;
    }
    const columns = isSales
      ? ["Transaction ID", "Date", "Customer", "Product", "Units", "Revenue"]
      : [
          "Order ID",
          "Date",
          "Customer",
          "Items",
          "Total",
          "Payment Method",
          "Payment Status",
          "Status",
        ];
    const lines = all.map((r) =>
      isSales
        ? [
            r.id,
            shortDate(r.ordered_at),
            r.customer_name,
            r.items_summary,
            r.units,
            r.subtotal,
          ]
        : [
            r.id,
            shortDate(r.ordered_at),
            r.customer_name,
            r.items_summary,
            r.total,
            r.payment_method,
            r.payment_status,
            r.status,
          ],
    );
    downloadText(
      `szkc-${variant}-${new Date().toISOString().slice(0, 10)}.csv`,
      toCsv(columns, lines),
    );
    toast.show(
      `${num(all.length)} records exported${all.length === 5000 ? " (first 5,000)" : ""}.`,
    );
  }

  const growth = stats
    ? `${stats.sales.growth > 0 ? "+" : ""}${stats.sales.growth}%`
    : "—";
  const statCards = isSales
    ? [
        {
          label: "YTD Revenue",
          value: stats ? peso(stats.sales.ytdRevenue) : "—",
        },
        {
          label: "Units Sold",
          value: stats ? num(stats.sales.unitsSold) : "—",
        },
        {
          label: "Avg. Order Value",
          value: stats ? peso(stats.sales.avgOrder) : "—",
        },
        { label: `Growth vs ${new Date().getFullYear() - 1}`, value: growth },
      ]
    : [
        { label: "Total Orders", value: stats ? num(stats.orders.total) : "—" },
        {
          label: "Completed",
          value: stats ? num(stats.orders.completed) : "—",
        },
        {
          label: "Processing",
          value: stats ? num(stats.orders.processing) : "—",
        },
        {
          label: "Cancelled / Refunded",
          value: stats ? num(stats.orders.cancelledRefunded) : "—",
        },
      ];

  const paid = (r: OrderRow) => r.payment_status === "Paid";
  const rowActions = (r: OrderRow) => (
    <span className="flex items-center gap-1.5">
      {r.status === "Processing" && (
        <>
          <button
            className={smallButton}
            disabled={waitingForCustomer(r)}
            title={
              waitingForCustomer(r)
                ? "Waiting for the customer to pay"
                : undefined
            }
            onClick={() =>
              setConfirm({ id: r.id, status: "Completed", paid: paid(r) })
            }
          >
            Complete
          </button>
          <button
            className={smallButton}
            onClick={() =>
              setConfirm({ id: r.id, status: "Cancelled", paid: paid(r) })
            }
          >
            Cancel
          </button>
        </>
      )}
      {r.status === "Completed" && (
        <button
          className={smallButton}
          onClick={() =>
            setConfirm({ id: r.id, status: "Refunded", paid: true })
          }
        >
          Refund
        </button>
      )}
      <button
        className={linkButton}
        style={{ color: "#3B82F6" }}
        onClick={() => void openDetail(r.id)}
      >
        View
      </button>
    </span>
  );

  const inputClass =
    "ml-1.5 rounded-lg border border-[#E5E1DC] bg-[#F7F5F2] px-2 py-1.5 text-xs text-gray-700 outline-none focus:ring-2";

  return (
    <PageShell
      icon={isSales ? TrendingUp : ShoppingCart}
      color={isSales ? "#16A34A" : "#3B82F6"}
      bg={isSales ? "#DCFCE7" : "#EFF6FF"}
      title={isSales ? "Sales" : "Purchases"}
      subtitle={
        isSales
          ? "Monitor completed sales transactions and revenue trends."
          : "View all customer orders including processing and cancelled."
      }
      actions={
        isSales
          ? [
              { label: "Record Sale", onClick: () => setSale(true) },
              { label: "Sales Report", onClick: () => onNavigate("Reports") },
              {
                label: "Export",
                onClick: () => void exportCsv(),
                icon: "download",
              },
            ]
          : [
              { label: "New Order", onClick: () => setSale(true) },
              {
                label: "Export",
                onClick: () => void exportCsv(),
                icon: "download",
              },
            ]
      }
      stats={statCards}
    >
      <TableCard
        title={isSales ? "Sales Records" : "Purchases Records"}
        color={isSales ? "#16A34A" : "#3B82F6"}
        search={search}
        onSearch={setSearch}
        loading={loading}
        toolbar={
          <>
            {!isSales && (
              <label className="text-[10px] font-medium text-gray-500">
                Status
                <select
                  value={status}
                  onChange={(e) => {
                    setStatus(e.target.value);
                    setPage(0);
                  }}
                  className={inputClass}
                >
                  {[
                    "All",
                    "Processing",
                    "Completed",
                    "Cancelled",
                    "Refunded",
                  ].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
            )}
            <label className="text-[10px] font-medium text-gray-500">
              From
              <input
                type="date"
                value={dateFrom}
                max={dateTo || undefined}
                onChange={(e) => {
                  setDateFrom(e.target.value);
                  setPage(0);
                }}
                className={inputClass}
              />
            </label>
            <label className="text-[10px] font-medium text-gray-500">
              To
              <input
                type="date"
                value={dateTo}
                min={dateFrom || undefined}
                onChange={(e) => {
                  setDateTo(e.target.value);
                  setPage(0);
                }}
                className={inputClass}
              />
            </label>
            {(dateFrom || dateTo) && (
              <button
                onClick={() => {
                  setDateFrom("");
                  setDateTo("");
                  setPage(0);
                }}
                className="text-[11px] font-semibold text-gray-500 hover:text-gray-700 cursor-pointer"
              >
                Clear
              </button>
            )}
          </>
        }
        columns={
          isSales
            ? [
                "Transaction ID",
                "Date",
                "Customer",
                "Product",
                "Units",
                "Revenue",
                "",
              ]
            : [
                "Order ID",
                "Date",
                "Customer",
                "Instrument",
                "Brand",
                "Model",
                "Total",
                "Payment",
                "Status",
                "",
              ]
        }
        rows={rows.map((r) =>
          isSales
            ? [
                r.id,
                shortDate(r.ordered_at),
                r.customer_name,
                r.product_label ?? "—",
                num(r.units),
                peso(r.subtotal),
                <button
                  key="v"
                  className={linkButton}
                  style={{ color: "#16A34A" }}
                  onClick={() => void openDetail(r.id)}
                >
                  View
                </button>,
              ]
            : [
                r.id,
                shortDate(r.ordered_at),
                r.customer_name,
                r.product_label ?? "—",
                r.brand ?? "—",
                r.model ?? "—",
                peso(r.total),
                <Pill key="p" text={r.payment_status ?? "Pending"} />,
                <Pill key="s" text={r.status} />,
                rowActions(r),
              ],
        )}
        footer={
          <Pager
            page={page}
            pageSize={PAGE_SIZE}
            total={total}
            onPage={setPage}
          />
        }
      />

      {confirm && (
        <Dialog
          title={`${confirm.status === "Completed" ? "Complete" : confirm.status === "Cancelled" ? "Cancel" : "Refund"} order ${confirm.id}?`}
          description={
            confirm.status === "Completed"
              ? confirm.paid
                ? "The customer has paid. Completing marks the order as delivered."
                : "Confirms payment was received on delivery. This cannot be undone."
              : confirm.paid
                ? "The items go back into stock and the payment is marked refunded. This cannot be undone."
                : "The items go back into stock and the unpaid payment is voided. This cannot be undone."
          }
          onClose={() => setConfirm(null)}
          onSubmit={() => void runStatus()}
          busy={confirmBusy}
          submitLabel="Yes, continue"
        >
          <p className="text-xs text-gray-500">
            Order <span className="font-mono">{confirm.id}</span> will be marked{" "}
            <strong>{confirm.status}</strong>.
          </p>
        </Dialog>
      )}
      {sale && (
        <SaleDialog
          mode={isSales ? "sale" : "order"}
          onClose={() => setSale(false)}
          onDone={(orderId) => {
            setSale(false);
            toast.show(`${isSales ? "Sale" : "Order"} ${orderId} saved.`);
            void load();
            void reload();
            onChanged();
          }}
        />
      )}
      {detail && (
        <OrderDetailDialog order={detail} onClose={() => setDetail(null)} />
      )}
      {detailBusy && (
        <div className="fixed inset-0 z-[55] cursor-progress" aria-hidden />
      )}
      {toast.node}
    </PageShell>
  );
}

function OrderDetailDialog({
  order,
  onClose,
}: {
  order: OrderDetail;
  onClose: () => void;
}) {
  const pay = Array.isArray(order.musical_payments)
    ? (order.musical_payments[0] ?? null)
    : order.musical_payments;
  const row = (label: string, value: string | null | undefined) => (
    <div className="flex justify-between gap-6 py-1.5 text-xs">
      <dt className="text-gray-400">{label}</dt>
      <dd className="text-right font-medium text-gray-800">{value || "—"}</dd>
    </div>
  );
  return (
    <Dialog
      wide
      title={`Order ${order.id}`}
      description={`${order.channel} order · ${shortDate(order.ordered_at)}`}
      onClose={onClose}
      hideSubmit
    >
      <div className="flex items-center gap-2">
        <Pill text={order.status} />
        {pay && <Pill text={pay.status} />}
      </div>
      <div className="rounded-xl border border-[#F0EDE8] divide-y divide-[#F0EDE8]">
        {order.musical_order_items.map((item, i) => (
          <div
            key={i}
            className="flex items-center justify-between px-4 py-2.5 text-xs"
          >
            <span className="text-gray-800">
              {item.musical_products
                ? `${item.musical_products.brand} ${item.musical_products.name}`
                : "Item"}{" "}
              <span className="text-gray-400">× {item.qty}</span>
            </span>
            <span className="font-semibold text-gray-800">
              {peso(Number(item.unit_price) * item.qty)}
            </span>
          </div>
        ))}
        <div className="px-4 py-2.5 text-xs">
          <div className="flex justify-between text-gray-500">
            <span>Subtotal</span>
            <span>{peso(order.subtotal)}</span>
          </div>
          <div className="flex justify-between text-gray-500">
            <span>Shipping</span>
            <span>
              {Number(order.shipping_fee) ? peso(order.shipping_fee) : "Free"}
            </span>
          </div>
          <div className="mt-1 flex justify-between text-sm font-bold text-gray-900">
            <span>Total</span>
            <span>{peso(order.total)}</span>
          </div>
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <dl>
          <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-gray-500">
            Customer
          </div>
          {row("Name", order.musical_customers?.name)}
          {row("Email", order.musical_customers?.email)}
          {row("Phone", order.ship_phone ?? order.musical_customers?.phone)}
          {order.channel === "Online" && (
            <>
              {row(
                "Deliver to",
                [order.ship_address, order.ship_city, order.ship_postal]
                  .filter(Boolean)
                  .join(", "),
              )}
            </>
          )}
          {order.notes && row("Note", order.notes)}
        </dl>
        <dl>
          <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-gray-500">
            Payment
          </div>
          {row("Method", order.payment_method)}
          {row("Status", pay?.status)}
          {row("Paid with", pay?.detail)}
          {row("Reference", pay?.reference)}
          {row("Paid on", pay?.paid_at ? shortDate(pay.paid_at) : null)}
        </dl>
      </div>
    </Dialog>
  );
}
