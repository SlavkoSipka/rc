import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

type OldPrices = Record<string, number>;

const NONE: OldPrices = {};
let cached: Promise<OldPrices> | null = null;

// Read apart from the prices themselves, so prices keep working if old_price is not in the database
async function fetchOldPrices(): Promise<OldPrices> {
  const { data, error } = await supabase.from('products').select('id, old_price').not('old_price', 'is', null);
  if (error || !data) {
    cached = null;
    return NONE;
  }
  return Object.fromEntries(data.map((row: { id: string; old_price: number }) => [row.id, Number(row.old_price)]));
}

/** Prices before the discount, by product id (one request shared by all cards). */
export function useOldPrices(): OldPrices {
  const [oldPrices, setOldPrices] = useState<OldPrices>(NONE);
  useEffect(() => {
    let cancelled = false;
    cached ??= fetchOldPrices();
    cached.then((result) => { if (!cancelled) setOldPrices(result); });
    return () => { cancelled = true; };
  }, []);
  return oldPrices;
}

/** Whole percent off, or 0 when the product is not on discount. */
export function percentOff(oldPrice: number | undefined, price: number | null | undefined): number {
  if (!oldPrice || !price || oldPrice <= price) return 0;
  return Math.max(1, Math.round((1 - price / oldPrice) * 100));
}
