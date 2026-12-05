export type Product = {
  id: string;
  sku?: string;
  name: string;
  brand: string;
  model: string;
  category: string;
  type: string;
  price: number;
  rating: number;
  reviews: number;
  stock: number;
  badge?: 'Sale' | 'Bestseller' | 'New';
  description: string;
  specs: string[];
  compatible: string[];
  color: string;
  imageUrl?: string;
};

/** Row of the public `musical_store_products` view (numerics may arrive as strings). */
export function toProduct(row: Record<string, unknown>): Product {
  return {
    id: String(row.id),
    sku: row.sku ? String(row.sku) : undefined,
    name: String(row.name),
    brand: String(row.brand),
    model: String(row.model),
    category: String(row.category),
    type: String(row.type),
    price: Number(row.price),
    rating: Number(row.rating),
    reviews: Number(row.reviews),
    stock: Number(row.stock),
    badge: (row.badge as Product['badge']) ?? undefined,
    description: String(row.description ?? ''),
    specs: (row.specs as string[]) ?? [],
    compatible: (row.compatible as string[]) ?? [],
    color: String(row.color ?? '#B79261'),
    imageUrl: row.image_url ? String(row.image_url) : undefined,
  };
}

export type StoreSettings = { freeShippingMin: number; shippingFee: number; storeName: string; paymentWindowMinutes: number };

export type AdminProfile = { userId: string; fullName: string; email: string; role: 'Manager' | 'Staff' };

export const formatPeso = (value: number) => `₱${Math.round(value).toLocaleString('en-PH')}`;
