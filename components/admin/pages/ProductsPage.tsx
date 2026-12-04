"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Package } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { friendlyError } from "@/lib/errors";
import {
  Check,
  Dialog,
  Field,
  linkButton,
  num,
  PageShell,
  peso,
  Pill,
  SelectField,
  TableCard,
  TextArea,
  toCsv,
  downloadText,
  useToast,
} from "../ui";
import { useAdminStats } from "../useAdminStats";
import {
  CATEGORIES,
  productStatus,
  type PageProps,
  type ProductRow,
} from "./types";

const COLORS: Record<string, string> = {
  Guitars: "#D69A58",
  Strings: "#B79261",
  Violins: "#A0522D",
  Keyboards: "#4B5563",
  "Amps & Effects": "#374151",
  Accessories: "#9A6B20",
  Ukuleles: "#C8963E",
};

const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 56);

const blank = {
  name: "",
  brand: "",
  model: "",
  sku: "",
  category: "Guitars",
  type: "",
  price: "",
  cost: "",
  stock: "0",
  low_stock_at: "5",
  badge: "",
  description: "",
  specs: "",
  active: true,
};

export default function ProductsPage({ onChanged }: PageProps) {
  const { stats, reload } = useAdminStats();
  const toast = useToast();
  const [rows, setRows] = useState<ProductRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [dialog, setDialog] = useState<{
    mode: "add" | "edit";
    id?: string;
  } | null>(null);
  const [form, setForm] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error: loadError } = await supabaseBrowser()
      .from("musical_products")
      .select("*")
      .order("sku");
    if (loadError) toast.show(friendlyError(loadError), true);
    setRows((data ?? []) as ProductRow[]);
    setLoading(false);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q
      ? rows.filter((r) =>
          `${r.sku} ${r.name} ${r.brand} ${r.model} ${r.category} ${productStatus(r)}`
            .toLowerCase()
            .includes(q),
        )
      : rows;
  }, [rows, search]);

  const nextSku = () => {
    const max = rows.reduce(
      (m, r) => Math.max(m, Number(/^SKU-(\d+)$/.exec(r.sku)?.[1] ?? 0)),
      0,
    );
    return `SKU-${String(max + 1).padStart(4, "0")}`;
  };

  const openAdd = () => {
    setForm({ ...blank, sku: nextSku() });
    setError("");
    setDialog({ mode: "add" });
  };
  const openEdit = (row: ProductRow) => {
    setForm({
      name: row.name,
      brand: row.brand,
      model: row.model,
      sku: row.sku,
      category: row.category,
      type: row.type,
      price: String(row.price),
      cost: String(row.cost),
      stock: String(row.stock),
      low_stock_at: String(row.low_stock_at),
      badge: row.badge ?? "",
      description: row.description,
      specs: (row.specs ?? []).join("\n"),
      active: row.active,
    });
    setError("");
    setDialog({ mode: "edit", id: row.id });
  };
  const set = <K extends keyof typeof blank>(
    key: K,
    value: (typeof blank)[K],
  ) => setForm((f) => ({ ...f, [key]: value }));

  async function submit() {
    const price = Number(form.price);
    const cost = Number(form.cost);
    const stock = Number(form.stock);
    const lowAt = Number(form.low_stock_at);
    if (
      form.name.trim().length < 2 ||
      !form.brand.trim() ||
      !form.model.trim() ||
      !form.type.trim()
    )
      return setError("Name, brand, model and type are required.");
    if (!(price > 0) || !(cost >= 0))
      return setError("Enter a valid price and cost.");
    if (
      !Number.isInteger(lowAt) ||
      lowAt < 0 ||
      (dialog?.mode === "add" && (!Number.isInteger(stock) || stock < 0))
    )
      return setError("Stock numbers must be whole numbers.");
    setBusy(true);
    setError("");
    const supabase = supabaseBrowser();
    const specs = form.specs
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    const common = {
      name: form.name.trim(),
      brand: form.brand.trim(),
      model: form.model.trim(),
      category: form.category,
      type: form.type.trim(),
      price,
      cost,
      low_stock_at: lowAt,
      badge: form.badge || null,
      description: form.description.trim(),
      specs,
      active: form.active,
    };
    if (dialog?.mode === "edit") {
      const { error: updateError } = await supabase
        .from("musical_products")
        .update(common)
        .eq("id", dialog.id!);
      setBusy(false);
      if (updateError) return setError(friendlyError(updateError));
      toast.show("Product updated.");
    } else {
      let id = slug(`${form.brand}-${form.model}`) || "product";
      const taken = new Set(rows.map((r) => r.id));
      for (let n = 2; taken.has(id); n++)
        id = `${slug(`${form.brand}-${form.model}`)}-${n}`.slice(0, 60);
      const { error: insertError } = await supabase
        .from("musical_products")
        .insert({
          ...common,
          id,
          sku: form.sku.trim() || nextSku(),
          stock: 0,
          color: COLORS[form.category] ?? "#B79261",
        });
      if (insertError) {
        setBusy(false);
        return setError(friendlyError(insertError));
      }
      if (stock > 0) {
        const { error: stockError } = await supabase.rpc(
          "musical_adjust_stock",
          { p_product_id: id, p_delta: stock, p_reason: "Opening stock" },
        );
        if (stockError)
          toast.show(
            `Product added, but opening stock failed: ${friendlyError(stockError)}`,
            true,
          );
      }
      setBusy(false);
      toast.show("Product added.");
    }
    setDialog(null);
    await load();
    void reload();
    onChanged();
  }

  const exportCsv = () => {
    downloadText(
      `szkc-products-${new Date().toISOString().slice(0, 10)}.csv`,
      toCsv(
        [
          "SKU",
          "Name",
          "Brand",
          "Model",
          "Category",
          "Price",
          "Cost",
          "Stock",
          "Status",
        ],
        filtered.map((r) => [
          r.sku,
          r.name,
          r.brand,
          r.model,
          r.category,
          r.price,
          r.cost,
          r.stock,
          productStatus(r),
        ]),
      ),
    );
    toast.show("Products exported.");
  };

  return (
    <PageShell
      icon={Package}
      color="#C8963E"
      bg="#FEF3E2"
      title="Products"
      subtitle="Manage your instrument catalog and pricing."
      actions={[
        { label: "Add Product", onClick: openAdd },
        { label: "Export", onClick: exportCsv, icon: "download" },
      ]}
      stats={[
        {
          label: "Total Products",
          value: stats ? num(stats.products.total) : "—",
        },
        {
          label: "Active Listings",
          value: stats ? num(stats.products.active) : "—",
        },
        {
          label: "Out of Stock",
          value: stats ? num(stats.products.outOfStock) : "—",
        },
        {
          label: "Avg. Price",
          value: stats ? peso(stats.products.avgPrice) : "—",
        },
      ]}
    >
      <TableCard
        title="Products Records"
        color="#C8963E"
        search={search}
        onSearch={setSearch}
        loading={loading}
        columns={[
          "SKU",
          "Product Name",
          "Category",
          "Price",
          "Stock",
          "Status",
          "",
        ]}
        rows={filtered.map((r) => [
          r.sku,
          <span key="n">
            {r.brand} {r.name}
          </span>,
          r.category,
          peso(r.price),
          num(r.stock),
          <Pill key="s" text={productStatus(r)} />,
          <button
            key="e"
            className={linkButton}
            style={{ color: "#C8963E" }}
            onClick={() => openEdit(r)}
          >
            Edit
          </button>,
        ])}
      />

      {dialog && (
        <Dialog
          wide
          title={dialog.mode === "add" ? "Add product" : "Edit product"}
          description={
            dialog.mode === "add"
              ? "Create a new product listing in the SZKC catalog."
              : "Update this listing. Use Inventory to change stock."
          }
          onClose={() => setDialog(null)}
          onSubmit={() => void submit()}
          busy={busy}
          error={error}
          submitLabel={dialog.mode === "add" ? "Add product" : "Save changes"}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field
              label="Brand"
              value={form.brand}
              onChange={(v) => set("brand", v)}
              required
            />
            <Field
              label="Model"
              value={form.model}
              onChange={(v) => set("model", v)}
              required
            />
            <Field
              label="Product name"
              value={form.name}
              onChange={(v) => set("name", v)}
              required
            />
            <Field
              label="SKU"
              value={form.sku}
              onChange={(v) => set("sku", v)}
              disabled={dialog.mode === "edit"}
            />
            <SelectField
              label="Category"
              value={form.category}
              onChange={(v) => set("category", v)}
              options={CATEGORIES.map((c) => ({ value: c, label: c }))}
            />
            <Field
              label="Type"
              value={form.type}
              onChange={(v) => set("type", v)}
              required
              placeholder="Acoustic, Violin Strings…"
            />
            <Field
              label="Price (₱)"
              type="number"
              min={1}
              step="0.01"
              value={form.price}
              onChange={(v) => set("price", v)}
              required
            />
            <Field
              label="Unit cost (₱)"
              type="number"
              min={0}
              step="0.01"
              value={form.cost}
              onChange={(v) => set("cost", v)}
              required
            />
            {dialog.mode === "add" ? (
              <Field
                label="Opening stock"
                type="number"
                min={0}
                value={form.stock}
                onChange={(v) => set("stock", v)}
              />
            ) : (
              <Field
                label="On hand"
                value={form.stock}
                onChange={() => undefined}
                disabled
                hint="Change stock from the Inventory page."
              />
            )}
            <Field
              label="Reorder point"
              type="number"
              min={0}
              value={form.low_stock_at}
              onChange={(v) => set("low_stock_at", v)}
            />
            <SelectField
              label="Badge"
              value={form.badge}
              onChange={(v) => set("badge", v)}
              options={[
                { value: "", label: "None" },
                { value: "Sale", label: "Sale" },
                { value: "Bestseller", label: "Bestseller" },
                { value: "New", label: "New" },
              ]}
            />
          </div>
          <TextArea
            label="Description"
            value={form.description}
            onChange={(v) => set("description", v)}
          />
          <TextArea
            label="Specifications (one per line)"
            rows={3}
            value={form.specs}
            onChange={(v) => set("specs", v)}
          />
          <Check
            label="Listed in the store (active)"
            checked={form.active}
            onChange={(v) => set("active", v)}
          />
        </Dialog>
      )}
      {toast.node}
    </PageShell>
  );
}
