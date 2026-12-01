/**
 * Single source of truth for shipping costs.
 *
 * The shop prices and charges in EUR (see PAYPAL_CONFIG.CURRENCY), so the
 * rate to the United States is a fixed EUR amount, not a converted one:
 * the checkout total never depends on a live FX call.
 */

/** Flat rate to the United States, regardless of quantity. */
export const US_SHIPPING_EUR = 30;

/** Rest of the world: first item, then a surcharge per additional item. */
export const BASE_SHIPPING_EUR = 8.50;
export const EXTRA_ITEM_SHIPPING_EUR = 2;

/** Australia: higher first-item rate, same surcharge per additional item. */
export const AUSTRALIA_BASE_SHIPPING_EUR = 10.50;

export function isAustralia(country?: string): boolean {
  return !!country && ['australia', 'au'].includes(country.trim().toLowerCase());
}

/** Country name as stored by the checkout form. */
export const US_COUNTRY = 'United States';

/** Country the cart assumes before the buyer picks one at checkout. */
export const DEFAULT_COUNTRY = US_COUNTRY;

const US_ALIASES = [
  'united states',
  'united states of america',
  'usa',
  'us'
];

export function isUnitedStates(country?: string): boolean {
  if (!country) return false;
  return US_ALIASES.includes(country.trim().toLowerCase());
}

/**
 * Shipping cost in EUR for a given basket size and destination.
 * United States is a flat rate; everywhere else scales with quantity.
 */
export function calculateShipping(totalQuantity: number, country?: string): number {
  if (totalQuantity <= 0) return 0;
  if (isUnitedStates(country)) return US_SHIPPING_EUR;
  const base = isAustralia(country) ? AUSTRALIA_BASE_SHIPPING_EUR : BASE_SHIPPING_EUR;
  return base + Math.max(0, totalQuantity - 1) * EXTRA_ITEM_SHIPPING_EUR;
}

const STORAGE_KEY = 'shippingCountry';

/** Remember the checkout country so the cart panel shows the same rate. */
export function storeShippingCountry(country: string): void {
  try {
    localStorage.setItem(STORAGE_KEY, country);
  } catch {
    // Storage can be unavailable (private mode); the default rate still applies.
  }
}

export function readShippingCountry(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) || DEFAULT_COUNTRY;
  } catch {
    return DEFAULT_COUNTRY;
  }
}
