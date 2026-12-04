"use client";

import { useCallback, useEffect, useState } from "react";
import { Users } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { friendlyError } from "@/lib/errors";
import {
  Dialog,
  Field,
  monthYear,
  num,
  PageShell,
  Pager,
  peso,
  TableCard,
  toCsv,
  downloadText,
  useToast,
} from "../ui";
import { useAdminStats } from "../useAdminStats";
import type { PageProps } from "./types";

const PAGE_SIZE = 15;

interface CustomerRow {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  city: string | null;
  created_at: string;
  orders: number;
  total_spent: number | string;
}

const cleanSearch = (text: string) => text.replace(/[,()%*\\"]/g, " ").trim();

export default function CustomersPage({ onChanged }: PageProps) {
  const { stats, reload } = useAdminStats();
  const toast = useToast();
  const [rows, setRows] = useState<CustomerRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [loading, setLoading] = useState(true);
  const [dialog, setDialog] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    city: "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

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
        .from("musical_customer_stats")
        .select("*", withCount ? { count: "exact" } : undefined)
        .order("created_at", { ascending: false })
        .range(from, to);
      if (debounced)
        query = query.or(
          `name.ilike.%${debounced}%,email.ilike.%${debounced}%,city.ilike.%${debounced}%`,
        );
      return query;
    },
    [debounced],
  );

  const load = useCallback(async () => {
    setLoading(true);
    const {
      data,
      count,
      error: loadError,
    } = await buildQuery(
      page * PAGE_SIZE,
      page * PAGE_SIZE + PAGE_SIZE - 1,
      true,
    );
    if (loadError) toast.show(friendlyError(loadError), true);
    setRows((data ?? []) as CustomerRow[]);
    setTotal(count ?? 0);
    setLoading(false);
  }, [buildQuery, page]);
  useEffect(() => {
    void load();
  }, [load]);

  async function submit() {
    const email = form.email.trim().toLowerCase();
    if (form.name.trim().length < 2)
      return setError("Enter the customer’s name.");
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      return setError("Enter a valid email address.");
    setBusy(true);
    setError("");
    const { error: insertError } = await supabaseBrowser()
      .from("musical_customers")
      .insert({
        name: form.name.trim(),
        email: email || null,
        phone: form.phone.trim() || null,
        city: form.city.trim() || null,
      });
    setBusy(false);
    if (insertError) return setError(friendlyError(insertError));
    toast.show("Customer added.");
    setDialog(false);
    setForm({ name: "", email: "", phone: "", city: "" });
    await load();
    void reload();
    onChanged();
  }

  async function exportCsv() {
    const all: CustomerRow[] = [];
    for (let from = 0; from < 5000; from += 1000) {
      const { data, error: exportError } = await buildQuery(
        from,
        from + 999,
        false,
      );
      if (exportError) return toast.show(friendlyError(exportError), true);
      all.push(...((data ?? []) as CustomerRow[]));
      if ((data ?? []).length < 1000) break;
    }
    downloadText(
      `szkc-customers-${new Date().toISOString().slice(0, 10)}.csv`,
      toCsv(
        [
          "Customer ID",
          "Name",
          "Email",
          "Phone",
          "City",
          "Orders",
          "Total Spent",
          "Joined",
        ],
        all.map((r) => [
          `CUS-${String(r.id).padStart(5, "0")}`,
          r.name,
          r.email,
          r.phone,
          r.city,
          r.orders,
          r.total_spent,
          monthYear(r.created_at),
        ]),
      ),
    );
    toast.show(`${num(all.length)} customers exported.`);
  }

  return (
    <PageShell
      icon={Users}
      color="#8B5CF6"
      bg="#F5F3FF"
      title="Customers"
      subtitle="Manage customer accounts, purchase history, and profiles."
      actions={[
        {
          label: "Add Customer",
          onClick: () => {
            setError("");
            setDialog(true);
          },
        },
        { label: "Export", onClick: () => void exportCsv(), icon: "download" },
      ]}
      stats={[
        {
          label: "Total Customers",
          value: stats ? num(stats.customers.total) : "—",
        },
        {
          label: "New This Month",
          value: stats ? num(stats.customers.newThisMonth) : "—",
        },
        {
          label: "Repeat Buyers",
          value: stats ? num(stats.customers.repeat) : "—",
        },
        {
          label: "Avg. Lifetime Value",
          value: stats ? peso(stats.customers.avgLtv) : "—",
        },
      ]}
    >
      <TableCard
        title="Customers Records"
        color="#8B5CF6"
        search={search}
        onSearch={setSearch}
        loading={loading}
        columns={[
          "Customer ID",
          "Name",
          "Email",
          "City",
          "Orders",
          "Total Spent",
          "Joined",
        ]}
        rows={rows.map((r) => [
          `CUS-${String(r.id).padStart(5, "0")}`,
          r.name,
          r.email ?? "—",
          r.city ?? "—",
          num(r.orders),
          peso(r.total_spent),
          monthYear(r.created_at),
        ])}
        footer={
          <Pager
            page={page}
            pageSize={PAGE_SIZE}
            total={total}
            onPage={setPage}
          />
        }
      />

      {dialog && (
        <Dialog
          title="Add customer"
          description="Create a customer profile for purchase tracking."
          onClose={() => setDialog(false)}
          onSubmit={() => void submit()}
          busy={busy}
          error={error}
          submitLabel="Add customer"
        >
          <Field
            label="Customer name"
            value={form.name}
            required
            onChange={(v) => setForm((f) => ({ ...f, name: v }))}
          />
          <Field
            label="Email address"
            type="email"
            value={form.email}
            onChange={(v) => setForm((f) => ({ ...f, email: v }))}
          />
          <Field
            label="Mobile number"
            value={form.phone}
            onChange={(v) => setForm((f) => ({ ...f, phone: v }))}
          />
          <Field
            label="City"
            value={form.city}
            onChange={(v) => setForm((f) => ({ ...f, city: v }))}
          />
        </Dialog>
      )}
      {toast.node}
    </PageShell>
  );
}
