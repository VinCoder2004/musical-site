"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Warehouse } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { friendlyError } from "@/lib/errors";
import {
  Dialog,
  Field,
  linkButton,
  num,
  PageShell,
  peso,
  Pill,
  SelectField,
  shortDate,
  smallButton,
  TableCard,
  toCsv,
  downloadText,
  useToast,
} from "../ui";
import { useAdminStats } from "../useAdminStats";
import { productStatus, type PageProps, type ProductRow } from "./types";

interface SupplierOpt {
  id: string;
  name: string;
  brands: string[];
}
interface RestockRow {
  id: number;
  qty: number;
  unit_cost: number | string;
  status: string;
  requested_at: string;
  received_at?: string | null;
  musical_products: { name: string; brand: string } | null;
  musical_suppliers: { name: string } | null;
}

interface MovementRow {
  id: number;
  delta: number;
  reason: string;
  actor: string;
  balance_after: number | null;
  created_at: string;
}

const stockBar = (p: ProductRow) => {
  const status = productStatus(p);
  const pct = Math.min(
    100,
    Math.round((p.stock / Math.max(p.low_stock_at * 4, 1)) * 100),
  );
  const color =
    status === "Out of Stock"
      ? "#DC2626"
      : status === "Low Stock"
        ? "#D97706"
        : "#16A34A";
  return (
    <span className="flex items-center gap-2">
      <span className="w-8 tabular-nums">{num(p.stock)}</span>
      <span
        className="block h-1.5 w-16 overflow-hidden rounded-full bg-[#F0EDE8]"
        aria-hidden
      >
        <span
          className="block h-full rounded-full"
          style={{ width: `${pct}%`, background: color }}
        />
      </span>
    </span>
  );
};

export default function InventoryPage({ onChanged, filter }: PageProps) {
  const { stats, reload } = useAdminStats();
  const toast = useToast();
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierOpt[]>([]);
  const [restocks, setRestocks] = useState<RestockRow[]>([]);
  const [received, setReceived] = useState<RestockRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [view, setView] = useState<"all" | "attention">(
    filter === "attention" ? "attention" : "all",
  );
  const [history, setHistory] = useState<ProductRow | null>(null);
  const [dialog, setDialog] = useState<"adjust" | "reorder" | null>(null);
  const [form, setForm] = useState({
    product: "",
    delta: "",
    reason: "",
    supplier: "",
    qty: "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const supabase = supabaseBrowser();
    const [p, s, r, rec] = await Promise.all([
      supabase.from("musical_products").select("*").order("sku"),
      supabase
        .from("musical_suppliers")
        .select("id, name, brands")
        .eq("active", true)
        .order("id"),
      supabase
        .from("musical_restock_orders")
        .select(
          "id, qty, unit_cost, status, requested_at, musical_products(name, brand), musical_suppliers(name)",
        )
        .order("requested_at", { ascending: false })
        .limit(12),
      supabase
        .from("musical_restock_orders")
        .select(
          "id, qty, unit_cost, status, requested_at, received_at, musical_products(name, brand), musical_suppliers(name)",
        )
        .eq("status", "Received")
        .order("received_at", { ascending: false })
        .limit(50),
    ]);
    setProducts((p.data ?? []) as ProductRow[]);
    setSuppliers((s.data ?? []) as SupplierOpt[]);
    setRestocks((r.data ?? []) as unknown as RestockRow[]);
    setReceived((rec.data ?? []) as unknown as RestockRow[]);
    setLoading(false);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const refresh = async () => {
    await load();
    void reload();
    onChanged();
  };

  const recent30 = useMemo(() => {
    const since = Date.now() - 30 * 86_400_000;
    return received.filter(
      (r) => r.received_at && new Date(r.received_at).getTime() >= since,
    );
  }, [received]);
  const units30 = recent30.reduce((sum, r) => sum + r.qty, 0);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter(
      (p) => p.active && (view === "all" || p.stock <= p.low_stock_at),
    );
    return q
      ? list.filter((p) =>
          `${p.sku} ${p.name} ${p.brand} ${p.category} ${productStatus(p)}`
            .toLowerCase()
            .includes(q),
        )
      : list;
  }, [products, search, view]);

  const supplierFor = (productId: string) => {
    const brand = products.find((p) => p.id === productId)?.brand;
    return (
      suppliers.find((s) => brand && s.brands.includes(brand))?.id ??
      suppliers[0]?.id ??
      ""
    );
  };

  const open = (kind: "adjust" | "reorder", productId?: string) => {
    const first = productId ?? filtered[0]?.id ?? "";
    setForm({
      product: first,
      delta: "",
      reason: "",
      supplier: supplierFor(first),
      qty: "",
    });
    setError("");
    setDialog(kind);
  };

  async function submit() {
    setBusy(true);
    setError("");
    const supabase = supabaseBrowser();
    if (dialog === "adjust") {
      const delta = Number(form.delta);
      if (!Number.isInteger(delta) || delta === 0) {
        setBusy(false);
        return setError(
          "Enter a whole number other than 0 (use a minus sign to remove stock).",
        );
      }
      const { error: rpcError } = await supabase.rpc("musical_adjust_stock", {
        p_product_id: form.product,
        p_delta: delta,
        p_reason: form.reason.trim(),
      });
      setBusy(false);
      if (rpcError) return setError(friendlyError(rpcError));
      toast.show("Stock adjusted.");
    } else {
      const qty = Number(form.qty);
      if (!Number.isInteger(qty) || qty < 1) {
        setBusy(false);
        return setError("Enter the quantity to order.");
      }
      const { error: rpcError } = await supabase.rpc("musical_create_restock", {
        p_supplier_id: form.supplier,
        p_product_id: form.product,
        p_qty: qty,
        p_unit_cost: null,
      });
      setBusy(false);
      if (rpcError) return setError(friendlyError(rpcError));
      toast.show("Restock order created.");
    }
    setDialog(null);
    await refresh();
  }

  async function restockAction(id: number, action: "receive" | "cancel") {
    const { error: rpcError } = await supabaseBrowser().rpc(
      action === "receive"
        ? "musical_receive_restock"
        : "musical_cancel_restock",
      { p_id: id },
    );
    if (rpcError) return toast.show(friendlyError(rpcError), true);
    toast.show(
      action === "receive"
        ? "Stock received and added to inventory."
        : "Restock order cancelled.",
    );
    await refresh();
  }

  const exportCsv = () => {
    downloadText(
      `szkc-inventory-${new Date().toISOString().slice(0, 10)}.csv`,
      toCsv(
        [
          "SKU",
          "Product",
          "Category",
          "On Hand",
          "Reorder Point",
          "Unit Cost",
          "Status",
        ],
        filtered.map((p) => [
          p.sku,
          `${p.brand} ${p.name}`,
          p.category,
          p.stock,
          p.low_stock_at,
          p.cost,
          productStatus(p),
        ]),
      ),
    );
    toast.show("Inventory report downloaded.");
  };

  const productOptions = products
    .filter((p) => p.active)
    .map((p) => ({
      value: p.id,
      label: `${p.sku} · ${p.brand} ${p.name} (${p.stock} on hand)`,
    }));

  return (
    <PageShell
      icon={Warehouse}
      color="#1F7A73"
      bg="#E6F4F3"
      title="Inventory"
      subtitle="Track stock levels, movements, and reorder points."
      actions={[
        { label: "Adjust Stock", onClick: () => open("adjust"), icon: "plus" },
        { label: "Reorder", onClick: () => open("reorder") },
        { label: "Export Report", onClick: exportCsv, icon: "download" },
      ]}
      stats={[
        { label: "Total SKUs", value: stats ? num(stats.inventory.skus) : "—" },
        {
          label: "Low Stock Alerts",
          value: stats ? num(stats.inventory.lowStock) : "—",
        },
        {
          label: "Reorder Pending",
          value: stats ? num(stats.inventory.reorderPending) : "—",
        },
        {
          label: "Warehouse Value",
          value: stats ? peso(stats.inventory.warehouseValue) : "—",
        },
      ]}
    >
      <TableCard
        title="Inventory Records"
        color="#1F7A73"
        search={search}
        onSearch={setSearch}
        loading={loading}
        toolbar={
          <label className="text-[10px] font-medium text-gray-500">
            Show
            <select
              value={view}
              onChange={(e) => setView(e.target.value as "all" | "attention")}
              className="ml-1.5 rounded-lg border border-[#E5E1DC] bg-[#F7F5F2] px-2 py-1.5 text-xs text-gray-700 outline-none"
            >
              <option value="all">All products</option>
              <option value="attention">Needs attention (low or out)</option>
            </select>
          </label>
        }
        empty={
          view === "attention"
            ? "Nothing needs attention — every product is above its reorder point."
            : "No products found"
        }
        columns={[
          "SKU",
          "Product",
          "Category",
          "On Hand",
          "Reorder Point",
          "Status",
          "",
        ]}
        rows={filtered.map((p) => [
          p.sku,
          `${p.brand} ${p.name}`,
          p.category,
          stockBar(p),
          num(p.low_stock_at),
          <Pill key="s" text={productStatus(p)} />,
          <span key="a" className="flex items-center gap-3">
            <button
              className={linkButton}
              style={{ color: "#1F7A73" }}
              onClick={() => open("adjust", p.id)}
            >
              Adjust
            </button>
            <button
              className={linkButton}
              style={{ color: "#6B7280" }}
              onClick={() => setHistory(p)}
            >
              History
            </button>
          </span>,
        ])}
      />

      <TableCard
        title="Restock Orders"
        color="#1F7A73"
        loading={loading}
        empty="No restock orders yet. Use Reorder to request stock from a supplier."
        columns={[
          "Order",
          "Product",
          "Supplier",
          "Qty",
          "Unit Cost",
          "Requested",
          "Status",
          "",
        ]}
        rows={restocks.map((r) => [
          `RST-${String(r.id).padStart(4, "0")}`,
          r.musical_products
            ? `${r.musical_products.brand} ${r.musical_products.name}`
            : "—",
          r.musical_suppliers?.name ?? "—",
          num(r.qty),
          peso(r.unit_cost),
          shortDate(r.requested_at),
          <Pill key="s" text={r.status} />,
          r.status === "Requested" ? (
            <span key="x" className="flex gap-1.5">
              <button
                className={smallButton}
                onClick={() => void restockAction(r.id, "receive")}
              >
                Mark received
              </button>
              <button
                className={smallButton}
                onClick={() => void restockAction(r.id, "cancel")}
              >
                Cancel
              </button>
            </span>
          ) : (
            ""
          ),
        ])}
      />

      <TableCard
        title="Recent Restocks"
        color="#1F7A73"
        loading={loading}
        toolbar={
          <span className="text-[10px] font-medium text-gray-500">
            Last 30 days: {num(units30)} unit{units30 === 1 ? "" : "s"} in{" "}
            {recent30.length} restock{recent30.length === 1 ? "" : "s"}
          </span>
        }
        empty="No restocks received yet. When you mark a restock order as received, it shows up here."
        columns={[
          "Received",
          "Product",
          "Supplier",
          "Units Added",
          "Total Cost",
        ]}
        rows={received.slice(0, 10).map((r) => [
          r.received_at ? shortDate(r.received_at) : "—",
          r.musical_products
            ? `${r.musical_products.brand} ${r.musical_products.name}`
            : "—",
          r.musical_suppliers?.name ?? "—",
          `+${num(r.qty)}`,
          peso(Number(r.unit_cost) * r.qty),
        ])}
      />

      {dialog && (
        <Dialog
          title={dialog === "adjust" ? "Adjust stock" : "Reorder from supplier"}
          description={
            dialog === "adjust"
              ? "Record a correction or stock movement. Use a negative number to remove units."
              : "Create a restock order. Mark it received when the delivery arrives."
          }
          onClose={() => setDialog(null)}
          onSubmit={() => void submit()}
          busy={busy}
          error={error}
          submitLabel={dialog === "adjust" ? "Save adjustment" : "Create order"}
        >
          <SelectField
            label="Product"
            value={form.product}
            required
            options={productOptions}
            onChange={(v) =>
              setForm((f) => ({ ...f, product: v, supplier: supplierFor(v) }))
            }
          />
          {dialog === "adjust" ? (
            <>
              <Field
                label="Quantity change"
                type="number"
                step={1}
                value={form.delta}
                required
                placeholder="e.g. 12 or -2"
                onChange={(v) => setForm((f) => ({ ...f, delta: v }))}
              />
              <Field
                label="Reason"
                value={form.reason}
                required
                placeholder="Recount, damaged, returned…"
                onChange={(v) => setForm((f) => ({ ...f, reason: v }))}
              />
            </>
          ) : (
            <>
              <SelectField
                label="Supplier"
                value={form.supplier}
                required
                options={suppliers.map((s) => ({ value: s.id, label: s.name }))}
                onChange={(v) => setForm((f) => ({ ...f, supplier: v }))}
              />
              <Field
                label="Order quantity"
                type="number"
                min={1}
                step={1}
                value={form.qty}
                required
                onChange={(v) => setForm((f) => ({ ...f, qty: v }))}
              />
            </>
          )}
        </Dialog>
      )}
      {history && (
        <StockHistoryDialog
          product={history}
          onClose={() => setHistory(null)}
        />
      )}
      {toast.node}
    </PageShell>
  );
}

function StockHistoryDialog({
  product,
  onClose,
}: {
  product: ProductRow;
  onClose: () => void;
}) {
  const [rows, setRows] = useState<MovementRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    void supabaseBrowser()
      .from("musical_inventory_movements")
      .select("id, delta, reason, actor, balance_after, created_at")
      .eq("product_id", product.id)
      .order("created_at", { ascending: false })
      .limit(50)
      .then(({ data, error }) => {
        if (error) setFailed(true);
        setRows((data ?? []) as MovementRow[]);
      });
  }, [product.id]);
  const when = (iso: string) =>
    new Date(iso).toLocaleString("en-PH", {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZone: "Asia/Manila",
    });
  return (
    <Dialog
      wide
      title={`Stock history — ${product.brand} ${product.name}`}
      description={`${product.sku} · ${num(product.stock)} on hand now · last 50 movements`}
      onClose={onClose}
      hideSubmit
    >
      <div className="max-h-[50vh] overflow-y-auto rounded-xl border border-[#F0EDE8]">
        <table className="w-full text-xs">
          <thead className="sticky top-0 bg-white">
            <tr className="border-b border-[#F0EDE8] text-left text-[10px] font-semibold uppercase tracking-wider text-gray-400">
              <th className="px-3 py-2">When</th>
              <th className="px-3 py-2">Change</th>
              <th className="px-3 py-2">Reason</th>
              <th className="px-3 py-2">By</th>
              <th className="px-3 py-2 text-right">Balance</th>
            </tr>
          </thead>
          <tbody>
            {rows === null &&
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i}>
                  <td colSpan={5} className="px-3 py-3">
                    <span className="sk-bar" />
                  </td>
                </tr>
              ))}
            {rows?.map((m) => (
              <tr key={m.id} className="border-b border-[#F7F5F2]">
                <td className="whitespace-nowrap px-3 py-2 text-gray-500">
                  {when(m.created_at)}
                </td>
                <td
                  className="px-3 py-2 font-bold tabular-nums"
                  style={{ color: m.delta > 0 ? "#16A34A" : "#DC2626" }}
                >
                  {m.delta > 0 ? "+" : ""}
                  {num(m.delta)}
                </td>
                <td className="px-3 py-2 text-gray-700">{m.reason}</td>
                <td className="px-3 py-2 text-gray-400">{m.actor}</td>
                <td className="px-3 py-2 text-right tabular-nums text-gray-700">
                  {m.balance_after === null ? "—" : num(m.balance_after)}
                </td>
              </tr>
            ))}
            {rows !== null && rows.length === 0 && (
              <tr>
                <td colSpan={5} className="px-3 py-8 text-center text-gray-400">
                  {failed
                    ? "Could not load the history."
                    : "No movements recorded yet."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </Dialog>
  );
}
