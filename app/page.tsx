import Storefront from '@/components/storefront/Storefront';
import { supabaseServer } from '@/lib/supabase/server';
import { toProduct, type StoreSettings } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function StorePage() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return <Setup message="Add your Supabase URL and key to .env.local (see .env.example), then restart." />;
  }
  const supabase = await supabaseServer();
  const [products, settings, auth] = await Promise.all([
    supabase.from('musical_store_products').select('*').order('sku'),
    supabase.from('musical_public_settings').select('key, value'),
    supabase.auth.getUser(),
  ]);
  if (products.error) {
    console.error('store products failed:', products.error.message);
    return <Setup message="The catalog could not be loaded. Did you run supabase/schema.sql and seed.sql?" />;
  }

  const map = new Map((settings.data ?? []).map(row => [row.key as string, row.value]));
  const config: StoreSettings = {
    storeName: String(map.get('store_name') ?? 'SZKC Musical Instrument Store'),
    freeShippingMin: Number(map.get('free_shipping_min') ?? 5000),
    shippingFee: Number(map.get('shipping_fee') ?? 250),
    paymentWindowMinutes: Number(map.get('payment_window_minutes') ?? 30),
  };
  const user = auth.data.user ? { id: auth.data.user.id, email: auth.data.user.email ?? '' } : null;

  return <Storefront products={(products.data ?? []).map(toProduct)} settings={config} initialUser={user} />;
}

function Setup({ message }: { message: string }) {
  return (
    <main style={{ maxWidth: 520, margin: '15vh auto', padding: 24, fontFamily: 'Inter, sans-serif' }}>
      <h1 style={{ fontFamily: 'Manrope, sans-serif' }}>SZKC Music Store</h1>
      <p style={{ color: '#6B7280' }}>{message}</p>
    </main>
  );
}
