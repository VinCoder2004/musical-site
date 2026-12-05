import type { NavPage } from "@/components/Sidebar";
import type { AdminProfile } from "@/lib/types";

export interface PageProps {
  admin: AdminProfile;
  onNavigate: (page: NavPage) => void;
  /** call after any change so the dashboard/notifications refresh */
  onChanged: () => void;
  /** set when the admin arrives from an alert, e.g. 'Processing' or 'attention' */
  filter?: string;
}

export interface ProductRow {
  id: string;
  sku: string;
  name: string;
  brand: string;
  model: string;
  category: string;
  type: string;
  price: number | string;
  cost: number | string;
  stock: number;
  low_stock_at: number;
  badge: string | null;
  description: string;
  specs: string[];
  color: string;
  active: boolean;
  image_url?: string | null;
}

export const productStatus = (
  p: Pick<ProductRow, "active" | "stock" | "low_stock_at">,
) =>
  !p.active
    ? "Inactive"
    : p.stock === 0
      ? "Out of Stock"
      : p.stock <= p.low_stock_at
        ? "Low Stock"
        : "Active";

export const CATEGORIES = [
  "Guitars",
  "Strings",
  "Violins",
  "Keyboards",
  "Amps & Effects",
  "Accessories",
  "Ukuleles",
];
