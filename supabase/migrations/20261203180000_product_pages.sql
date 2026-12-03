/*
  # Products added and edited from the admin panel

  1. product_pages: what the shop shows for a product (texts, pictures, where it is listed).
     A product from src/data works without a row here; a row overrides it, and an empty (NULL)
     field keeps the value from src/data. A product added in the admin has only this row.
  2. save_product / delete_product: both tables in one step, only for admins
  3. Storage bucket product-images: public to read, only admins can upload
*/

CREATE TABLE IF NOT EXISTS product_pages (
  product_id text PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,
  section text CHECK (section IN ('shop', 'defect', 'used', 'hidden')),
  title text,
  description text,
  color text,
  condition text,
  shipping text,
  location text,
  images jsonb CHECK (images IS NULL OR jsonb_typeof(images) = 'array'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE product_pages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Product pages are viewable by everyone" ON product_pages;
CREATE POLICY "Product pages are viewable by everyone" ON product_pages FOR SELECT TO anon, authenticated USING (true);

GRANT SELECT ON product_pages TO anon, authenticated;

-- p_product: only the columns to change. p_page: the whole page row.
CREATE OR REPLACE FUNCTION public.save_product(p_id text, p_create boolean, p_product jsonb, p_page jsonb)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_code text;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admin access required';
  END IF;
  IF coalesce(trim(p_id), '') = '' THEN
    RAISE EXCEPTION 'Product id is required';
  END IF;

  IF p_create THEN
    INSERT INTO products (id, title, price, stock)
    VALUES (p_id, p_product->>'title', (p_product->>'price')::numeric, coalesce((p_product->>'stock')::integer, 0));
  END IF;

  UPDATE products SET
    title = CASE WHEN p_product ? 'title' THEN p_product->>'title' ELSE title END,
    price = CASE WHEN p_product ? 'price' THEN (p_product->>'price')::numeric ELSE price END,
    old_price = CASE WHEN p_product ? 'old_price' THEN (p_product->>'old_price')::numeric ELSE old_price END,
    stock = CASE WHEN p_product ? 'stock' THEN (p_product->>'stock')::integer ELSE stock END,
    is_new = CASE WHEN p_product ? 'is_new' THEN (p_product->>'is_new')::boolean ELSE is_new END,
    merchant_product_id = CASE WHEN p_product ? 'merchant_product_id' THEN p_product->>'merchant_product_id' ELSE merchant_product_id END,
    manufacturer_product_id = CASE WHEN p_product ? 'manufacturer_product_id' THEN p_product->>'manufacturer_product_id' ELSE manufacturer_product_id END,
    standard_product_id = CASE WHEN p_product ? 'standard_product_id' THEN p_product->>'standard_product_id' ELSE standard_product_id END,
    invoice_description = CASE WHEN p_product ? 'invoice_description' THEN p_product->>'invoice_description' ELSE invoice_description END,
    material = CASE WHEN p_product ? 'material' THEN p_product->>'material' ELSE material END,
    net_weight_kg = CASE WHEN p_product ? 'net_weight_kg' THEN (p_product->>'net_weight_kg')::numeric ELSE net_weight_kg END,
    pieces_per_unit = CASE WHEN p_product ? 'pieces_per_unit' THEN (p_product->>'pieces_per_unit')::integer ELSE pieces_per_unit END,
    country_of_origin = CASE WHEN p_product ? 'country_of_origin' THEN p_product->>'country_of_origin' ELSE country_of_origin END,
    hs_code = CASE WHEN p_product ? 'hs_code' THEN p_product->>'hs_code' ELSE hs_code END
  WHERE id = p_id
  RETURNING merchant_product_id INTO v_code;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Product not found';
  END IF;

  INSERT INTO product_pages (product_id, section, title, description, color, condition, shipping, location, images)
  VALUES (
    p_id, p_page->>'section', p_page->>'title', p_page->>'description', p_page->>'color',
    p_page->>'condition', p_page->>'shipping', p_page->>'location', nullif(p_page->'images', 'null'::jsonb)
  )
  ON CONFLICT (product_id) DO UPDATE SET
    section = EXCLUDED.section,
    title = EXCLUDED.title,
    description = EXCLUDED.description,
    color = EXCLUDED.color,
    condition = EXCLUDED.condition,
    shipping = EXCLUDED.shipping,
    location = EXCLUDED.location,
    images = EXCLUDED.images,
    updated_at = now();

  RETURN v_code;
END;
$$;

REVOKE ALL ON FUNCTION public.save_product(text, boolean, jsonb, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_product(text, boolean, jsonb, jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.delete_product(p_id text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admin access required';
  END IF;
  IF EXISTS (SELECT 1 FROM order_items WHERE product_id = p_id) THEN
    RAISE EXCEPTION 'PRODUCT_HAS_ORDERS';
  END IF;
  DELETE FROM products WHERE id = p_id;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_product(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_product(text) TO authenticated;

-- Pictures
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('product-images', 'product-images', true, 5242880, ARRAY['image/webp', 'image/jpeg', 'image/png'])
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "Admins upload product images" ON storage.objects;
CREATE POLICY "Admins upload product images" ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'product-images' AND public.is_admin());
