// Coupon codes: a percent off the items (never shipping), on top of prices that are already
// discounted. The shop only learns the percent for a code it asks about (check_coupon), the
// list of codes stays private. A paid order that used a code is noted with use_coupon.

import { supabase } from './supabase';
import { createPendingQueue } from '../utils/pendingQueue';

export interface AppliedCoupon {
  code: string;
  percent: number;
}

const STORAGE_KEY = 'appliedCoupon';

export const normalizeCode = (code: string) => code.trim().toUpperCase();

const round2 = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

/** Unit price the buyer pays: site discount first (rounded like before), then the coupon. */
export function unitPrice(base: number, applyDiscount: (price: number) => number, coupon: AppliedCoupon | null): number {
  const discounted = round2(applyDiscount(base));
  return coupon ? round2(discounted * (1 - coupon.percent / 100)) : discounted;
}

/** Percent for a code, or null when it does not exist, is switched off, expired or used up. */
export async function checkCoupon(code: string): Promise<number | null> {
  const clean = normalizeCode(code);
  if (!clean) return null;
  const { data, error } = await supabase.rpc('check_coupon', { p_code: clean });
  if (error) {
    console.error('check_coupon failed:', error);
    return null;
  }
  return typeof data === 'number' && data > 0 ? data : null;
}

export function readAppliedCoupon(): AppliedCoupon | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || 'null');
    return value && typeof value.code === 'string' && typeof value.percent === 'number' ? value : null;
  } catch {
    return null;
  }
}

export function storeAppliedCoupon(coupon: AppliedCoupon | null) {
  try {
    if (coupon) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(coupon));
    else sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage unavailable: the coupon still works on this page
  }
}

const useQueue = createPendingQueue<{ code: string; paypalOrderId: string }>(
  'pendingCouponUses',
  'Coupon use',
  async ({ code, paypalOrderId }) => {
    const { error } = await supabase.rpc('use_coupon', { p_code: code, p_paypal_order_id: paypalOrderId });
    if (error) throw new Error(error.message);
  }
);

/** Notes that a paid order used the code (counts toward its maximum uses). */
export function recordCouponUse(code: string, paypalOrderId: string): Promise<boolean> {
  return useQueue.enqueue(paypalOrderId, { code, paypalOrderId });
}

export function flushPendingCouponUses() {
  useQueue.flush();
}
