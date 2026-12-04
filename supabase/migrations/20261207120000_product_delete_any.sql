/*
  # Delete any product from the admin

  Products written in the site code (src/data, the original shop and outlet items) and
  products that were already ordered cannot simply disappear from the database: the code
  would show them again, and old orders and invoices point to them. Those are marked
  section = 'deleted' instead, which hides them from the shop and from the admin.
  Other products are removed for real. delete_product returns 'deleted' or 'removed'.
*/

ALTER TABLE product_pages DROP CONSTRAINT IF EXISTS product_pages_section_check;
ALTER TABLE product_pages ADD CONSTRAINT product_pages_section_check
  CHECK (section IN ('shop', 'defect', 'used', 'hidden', 'deleted'));

DROP FUNCTION IF EXISTS public.delete_product(text);

CREATE OR REPLACE FUNCTION public.delete_product(p_id text, p_keep_row boolean DEFAULT false)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admin access required';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM products WHERE id = p_id) THEN
    RAISE EXCEPTION 'Product not found';
  END IF;

  IF p_keep_row OR EXISTS (SELECT 1 FROM order_items WHERE product_id = p_id) THEN
    INSERT INTO product_pages (product_id, section)
    VALUES (p_id, 'deleted')
    ON CONFLICT (product_id) DO UPDATE SET section = 'deleted', updated_at = now();
    UPDATE products SET stock = 0 WHERE id = p_id;
    RETURN 'deleted';
  END IF;

  DELETE FROM products WHERE id = p_id;
  RETURN 'removed';
END;
$$;

REVOKE ALL ON FUNCTION public.delete_product(text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_product(text, boolean) TO authenticated;
