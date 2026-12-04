"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, Handshake, Mail } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { friendlyError } from "@/lib/errors";
import {
  Check,
  Dialog,
  Field,
  linkButton,
  num,
  PageShell,
  Pill,
  SelectField,
  TableCard,
  toCsv,
  downloadText,
  useToast,
} from "../ui";
import { useAdminStats } from "../useAdminStats";
import type { PageProps } from "./types";

interface SupplierRow {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  products_supplied: string;
  brands: string[];
  relationship: string;
  account_manager: string | null;
  active: boolean;
  low_stock_skus: number;
}

const blank = {
  name: "",
  email: "",
  phone: "",
  products: "",
  brands: "",
  relationship: "Good",
  manager: "",
  active: true,
};

const mailto = (to: string, subject: string, body: string, bcc?: string) =>
  `mailto:${to}?${bcc ? `bcc=${encodeURIComponent(bcc)}&` : ""}subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

export default function SuppliersPage({ admin, onChanged }: PageProps) {
  const { stats, reload } = useAdminStats();
  const toast = useToast();
  const [rows, setRows] = useState<SupplierRow[]>([]);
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
      .from("musical_supplier_list")
      .select("*")
      .order("id");
    if (loadError) toast.show(friendlyError(loadError), true);
    setRows((data ?? []) as SupplierRow[]);
    setLoading(false);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q
      ? rows.filter((r) =>
          `${r.id} ${r.name} ${r.email} ${r.products_supplied} ${r.relationship}`
            .toLowerCase()
            .includes(q),
        )
      : rows;
  }, [rows, search]);

  const followUps = rows.filter((r) => r.active && r.low_stock_skus > 0);
  const body = (r: SupplierRow) =>
    `Hello ${r.name} team,\n\nSZKC currently has ${r.low_stock_skus} low-stock SKU${r.low_stock_skus === 1 ? "" : "s"} supplied by your company. Please confirm availability, lead time, and current wholesale pricing.\n\n— ${admin.fullName}, SZKC Musical Instrument Store`;
  const contactAll = followUps.length
    ? mailto(
        "",
        "SZKC low-stock replenishment request",
        "Please confirm availability, lead times, and current wholesale pricing for the low-stock products assigned to your account.\n\n— " +
          admin.fullName,
        followUps.map((r) => r.email).join(","),
      )
    : "";

  const openAdd = () => {
    setForm({ ...blank, manager: admin.fullName });
    setError("");
    setDialog({ mode: "add" });
  };
  const openEdit = (r: SupplierRow) => {
    setForm({
      name: r.name,
      email: r.email,
      phone: r.phone ?? "",
      products: r.products_supplied,
      brands: r.brands.join(", "),
      relationship: r.relationship,
      manager: r.account_manager ?? "",
      active: r.active,
    });
    setError("");
    setDialog({ mode: "edit", id: r.id });
  };

  async function submit() {
    if (
      form.name.trim().length < 2 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())
    )
      return setError("Enter the supplier name and a valid email.");
    setBusy(true);
    setError("");
    const payload = {
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim() || null,
      products_supplied: form.products.trim(),
      brands: form.brands
        .split(",")
        .map((b) => b.trim())
        .filter(Boolean),
      relationship: form.relationship,
      account_manager: form.manager.trim() || null,
      active: form.active,
    };
    const supabase = supabaseBrowser();
    let failure;
    if (dialog?.mode === "edit") {
      failure = (
        await supabase
          .from("musical_suppliers")
          .update(payload)
          .eq("id", dialog.id!)
      ).error;
    } else {
      const max = rows.reduce(
        (m, r) => Math.max(m, Number(/^SUP-(\d+)$/.exec(r.id)?.[1] ?? 0)),
        0,
      );
      failure = (
        await supabase
          .from("musical_suppliers")
          .insert({ ...payload, id: `SUP-${String(max + 1).padStart(3, "0")}` })
      ).error;
    }
    setBusy(false);
    if (failure) return setError(friendlyError(failure));
    toast.show(
      dialog?.mode === "edit" ? "Supplier updated." : "Supplier added.",
    );
    setDialog(null);
    await load();
    void reload();
    onChanged();
  }

  const exportCsv = () => {
    downloadText(
      `szkc-suppliers-${new Date().toISOString().slice(0, 10)}.csv`,
      toCsv(
        [
          "Supplier ID",
          "Supplier",
          "Email",
          "Products Supplied",
          "Low-Stock SKUs",
          "Relationship",
          "Account Manager",
        ],
        filtered.map((r) => [
          r.id,
          r.name,
          r.email,
          r.products_supplied,
          r.low_stock_skus,
          r.relationship,
          r.account_manager,
        ]),
      ),
    );
    toast.show("Suppliers exported.");
  };

  return (
    <PageShell
      icon={Handshake}
      color="#A66A3F"
      bg="#F8EDE5"
      title="Suppliers"
      subtitle="Coordinate stock replenishment and maintain supplier relationships."
      actions={[
        { label: "Add Supplier", onClick: openAdd },
        { label: "Export", onClick: exportCsv, icon: "download" },
      ]}
      stats={[
        {
          label: "Active Suppliers",
          value: stats ? num(stats.suppliers.active) : "—",
        },
        {
          label: "Preferred Partners",
          value: stats ? num(stats.suppliers.preferred) : "—",
        },
        {
          label: "Low-Stock Follow-ups",
          value: stats ? num(stats.suppliers.followups) : "—",
        },
        {
          label: "Pending Restocks",
          value: stats ? num(stats.suppliers.pendingRestocks) : "—",
        },
      ]}
    >
      {followUps.length > 0 && (
        <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#E8C98F] bg-[#FFF8E8] px-4 py-3 shadow-sm flex-wrap">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-[#F4E0B8] text-[#9A6B20]">
              <AlertTriangle size={16} />
            </span>
            <div>
              <div
                className="text-sm font-bold text-[#6F4A18]"
                style={{ fontFamily: "Manrope, sans-serif" }}
              >
                {num(stats?.suppliers.followups ?? 0)} low-stock SKUs need
                supplier follow-up
              </div>
              <div className="mt-0.5 text-xs text-[#9A7440]">
                {followUps.length} partner{followUps.length === 1 ? "" : "s"}{" "}
                can replenish the affected products.
              </div>
            </div>
          </div>
          <a
            href={contactAll}
            className="flex items-center gap-1.5 rounded-xl bg-[#A66A3F] px-3 py-2 text-xs font-semibold text-white hover:bg-[#8F5934]"
          >
            <Mail size={13} /> Contact low-stock suppliers
          </a>
        </div>
      )}
      <TableCard
        title="Suppliers Records"
        color="#A66A3F"
        search={search}
        onSearch={setSearch}
        loading={loading}
        columns={[
          "Supplier ID",
          "Supplier",
          "Contact",
          "Products Supplied",
          "Low-Stock SKUs",
          "Relationship",
          "Account Manager",
          "",
        ]}
        rows={filtered.map((r) => [
          r.id,
          r.active ? r.name : `${r.name} (inactive)`,
          r.email,
          r.products_supplied || "—",
          num(r.low_stock_skus),
          <Pill key="p" text={r.relationship} />,
          r.account_manager ?? "—",
          <span key="a" className="flex items-center gap-3">
            <a
              href={mailto(r.email, "SZKC replenishment request", body(r))}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9B99E] bg-[#FFF9F5] px-2.5 py-1.5 text-[11px] font-semibold text-[#8B5734] hover:bg-[#F8EDE5]"
            >
              <Mail size={11} /> Contact
            </a>
            <button
              className={linkButton}
              style={{ color: "#A66A3F" }}
              onClick={() => openEdit(r)}
            >
              Edit
            </button>
          </span>,
        ])}
      />

      {dialog && (
        <Dialog
          wide
          title={dialog.mode === "add" ? "Add supplier" : "Edit supplier"}
          description="Brands decide which low-stock products are matched to this supplier."
          onClose={() => setDialog(null)}
          onSubmit={() => void submit()}
          busy={busy}
          error={error}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field
              label="Supplier name"
              value={form.name}
              required
              onChange={(v) => setForm((f) => ({ ...f, name: v }))}
            />
            <Field
              label="Contact email"
              type="email"
              value={form.email}
              required
              onChange={(v) => setForm((f) => ({ ...f, email: v }))}
            />
            <Field
              label="Phone"
              value={form.phone}
              onChange={(v) => setForm((f) => ({ ...f, phone: v }))}
            />
            <Field
              label="Account manager"
              value={form.manager}
              onChange={(v) => setForm((f) => ({ ...f, manager: v }))}
            />
            <Field
              label="Products supplied"
              value={form.products}
              onChange={(v) => setForm((f) => ({ ...f, products: v }))}
              placeholder="Guitars, Strings"
            />
            <Field
              label="Brands (comma separated)"
              value={form.brands}
              onChange={(v) => setForm((f) => ({ ...f, brands: v }))}
              hint="Must match product brand names, e.g. Yamaha, D'Addario"
            />
            <SelectField
              label="Relationship"
              value={form.relationship}
              onChange={(v) => setForm((f) => ({ ...f, relationship: v }))}
              options={["Preferred", "Good", "Review Due"].map((v) => ({
                value: v,
                label: v,
              }))}
            />
          </div>
          <Check
            label="Active supplier"
            checked={form.active}
            onChange={(v) => setForm((f) => ({ ...f, active: v }))}
          />
        </Dialog>
      )}
      {toast.node}
    </PageShell>
  );
}
