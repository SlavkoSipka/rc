/*
  # Deleted products give back their M-PID code

  A product that is only marked deleted (section = 'deleted') kept its M-PID, so the same
  code (e.g. CRC-0110) could not be used on a new product. Now the deleted product gets
  its code renamed to CRC-0110~DEL-<random>, and the code is free again.
  Old orders and invoices keep their own copy of the code, so they do not change.
*/

-- Free the codes of products that are already deleted
UPDATE products p
SET merchant_product_id = p.merchant_product_id || '~DEL-' || substr(md5(p.id), 1, 6)
FROM product_pages pp
WHERE pp.product_id = p.id
  AND pp.section = 'deleted'
  AND p.merchant_product_id NOT LIKE '%~DEL-%';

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
    UPDATE products
    SET stock = 0,
        merchant_product_id = CASE
          WHEN merchant_product_id LIKE '%~DEL-%' THEN merchant_product_id
          ELSE merchant_product_id || '~DEL-' || substr(md5(p_id || clock_timestamp()::text), 1, 6)
        END
    WHERE id = p_id;
    RETURN 'deleted';
  END IF;

  DELETE FROM products WHERE id = p_id;
  RETURN 'removed';
END;
$$;

REVOKE ALL ON FUNCTION public.delete_product(text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_product(text, boolean) TO authenticated;
