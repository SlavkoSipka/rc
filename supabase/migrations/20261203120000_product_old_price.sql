/*
  # "Items on Discount"

  A product is on discount while old_price is higher than price. price stays the amount that is
  charged; old_price is only shown crossed out. Empty old_price = not on discount.
*/

ALTER TABLE products ADD COLUMN IF NOT EXISTS old_price numeric(10,2);
