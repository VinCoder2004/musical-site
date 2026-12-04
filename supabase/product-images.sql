-- Run once in the musical Supabase SQL editor.
-- 1) image column + store view
alter table public.musical_products add column if not exists image_url text;

create or replace view public.musical_store_products as
  select id, sku, name, brand, model, category, type, price, stock, badge,
         description, specs, compatible, color, rating, reviews, image_url
  from public.musical_products
  where active;

-- 2) public storage bucket for product photos (5 MB, images only)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update
  set public = true, file_size_limit = 5242880, allowed_mime_types = array['image/webp', 'image/jpeg', 'image/png'];

-- 3) only musical admins may upload / replace / delete (everyone can view: the bucket is public)
drop policy if exists "musical admins upload product images" on storage.objects;
drop policy if exists "musical admins update product images" on storage.objects;
drop policy if exists "musical admins delete product images" on storage.objects;
create policy "musical admins upload product images" on storage.objects
  for insert to authenticated with check (bucket_id = 'product-images' and public.is_musical_admin());
create policy "musical admins update product images" on storage.objects
  for update to authenticated using (bucket_id = 'product-images' and public.is_musical_admin())
  with check (bucket_id = 'product-images' and public.is_musical_admin());
create policy "musical admins delete product images" on storage.objects
  for delete to authenticated using (bucket_id = 'product-images' and public.is_musical_admin());
