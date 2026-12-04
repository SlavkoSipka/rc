/*
  # Tracking number per order

  The admin enters the tracking number and carrier when the parcel is sent and the buyer
  gets a "your order has shipped" email (EmailJS). tracking_sent_at = when that email went
  out, so it is not sent twice by mistake. Orders are already admin-only (RLS).
*/

ALTER TABLE orders
ADD COLUMN IF NOT EXISTS tracking_number text,
ADD COLUMN IF NOT EXISTS tracking_carrier text,
ADD COLUMN IF NOT EXISTS tracking_sent_at timestamptz;
