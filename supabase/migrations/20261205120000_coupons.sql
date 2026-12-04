/*
  # Coupon codes

  - coupons: one row per code (stored upper case), percent off the items (not shipping).
    Optional last day and maximum number of uses. Combines with prices that are already
    discounted. Only admins can read or change the list.
  - check_coupon(code): the shop asks if a code works and gets the percent, or null.
    Callable by anyone, but does not reveal the list of codes.
  - coupon_uses: one row per paid PayPal order that used a code, written by
    use_coupon(code, paypal_order_id) right after the payment (idempotent per order).
*/

CREATE TABLE IF NOT EXISTS coupons (
  code text PRIMARY KEY CHECK (code = upper(code) AND code ~ '^[A-Z0-9_-]{2,40}$'),
  percent integer NOT NULL CHECK (percent BETWEEN 1 AND 90),
  active boolean NOT NULL DEFAULT true,
  ends_on date,
  max_uses integer CHECK (max_uses IS NULL OR max_uses > 0),
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS coupon_uses (
  paypal_order_id text PRIMARY KEY,
  code text NOT NULL REFERENCES coupons(code) ON UPDATE CASCADE ON DELETE CASCADE,
  percent integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS coupon_uses_code_idx ON coupon_uses (code);

ALTER TABLE coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE coupon_uses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage coupons" ON coupons;
CREATE POLICY "Admins manage coupons" ON coupons
FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins read coupon uses" ON coupon_uses;
CREATE POLICY "Admins read coupon uses" ON coupon_uses
FOR SELECT TO authenticated USING (public.is_admin());

GRANT SELECT, INSERT, UPDATE, DELETE ON coupons TO authenticated;
GRANT SELECT ON coupon_uses TO authenticated;

CREATE OR REPLACE FUNCTION public.check_coupon(p_code text)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT c.percent
  FROM coupons c
  WHERE c.code = upper(trim(p_code))
    AND c.active
    AND (c.ends_on IS NULL OR c.ends_on >= (now() AT TIME ZONE 'Europe/Belgrade')::date)
    AND (c.max_uses IS NULL OR (SELECT count(*) FROM coupon_uses u WHERE u.code = c.code) < c.max_uses);
$$;

CREATE OR REPLACE FUNCTION public.use_coupon(p_code text, p_paypal_order_id text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_percent integer;
BEGIN
  IF coalesce(p_paypal_order_id, '') = '' THEN
    RAISE EXCEPTION 'paypal_order_id is required';
  END IF;
  SELECT percent INTO v_percent FROM coupons WHERE code = upper(trim(p_code));
  IF v_percent IS NULL THEN
    RETURN;
  END IF;
  INSERT INTO coupon_uses (paypal_order_id, code, percent)
  VALUES (left(p_paypal_order_id, 64), upper(trim(p_code)), v_percent)
  ON CONFLICT (paypal_order_id) DO NOTHING;
END;
$$;

REVOKE ALL ON FUNCTION public.check_coupon(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.use_coupon(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_coupon(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.use_coupon(text, text) TO anon, authenticated;
