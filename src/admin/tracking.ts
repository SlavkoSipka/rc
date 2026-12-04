// "Your order has shipped" email with the tracking number, sent from the admin panel through
// EmailJS (same account as the order notification, see utils/orderEmail.ts). The order then
// remembers the number and when the email went out.

import { supabase } from '../lib/supabase';
import type { AdminOrder } from './adminData';

const EMAILJS_URL = 'https://api.emailjs.com/api/v1.0/email/send';
const SERVICE_ID = 'service_fhgz9k5';
const PUBLIC_KEY = 'Gc6J4VIypmQDaGtLS';
export const TRACKING_TEMPLATE_ID = 'template_tracking';

export type Carrier = 'posta' | 'fedex';

export const CARRIERS: Record<Carrier, { label: string; emailName: string; url: (n: string) => string }> = {
  posta: {
    label: 'Pošta Srbije',
    emailName: 'Post of Serbia',
    // Follows the parcel into the buyer's own postal service as well, in English
    url: (n) => `https://t.17track.net/en#nums=${encodeURIComponent(n)}`
  },
  fedex: {
    label: 'FedEx',
    emailName: 'FedEx',
    url: (n) => `https://www.fedex.com/fedextrack/?trknbr=${encodeURIComponent(n)}`
  }
};

export const cleanTracking = (value: string) => value.replace(/\s+/g, '').toUpperCase();

export interface TrackingFields {
  tracking_number?: string | null;
  tracking_carrier?: string | null;
  tracking_sent_at?: string | null;
}

export async function sendTrackingEmail(
  order: AdminOrder,
  { email, carrier, number, archive }: { email: string; carrier: Carrier; number: string; archive: boolean }
): Promise<TrackingFields & { archived?: boolean }> {
  const c = CARRIERS[carrier];
  const name = [order.first_name, order.last_name].filter(Boolean).join(' ') || order.payer_name || 'there';
  const response = await fetch(EMAILJS_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      service_id: SERVICE_ID,
      template_id: TRACKING_TEMPLATE_ID,
      user_id: PUBLIC_KEY,
      template_params: {
        to_email: email,
        customer_name: name,
        carrier: c.emailName,
        tracking_number: number,
        tracking_url: c.url(number),
        items_list: order.order_items
          .slice()
          .sort((a, b) => a.position - b.position)
          .map((i) => `${i.quantity}x ${i.title}`)
          .join('\n'),
        order_id: order.paypal_order_id ?? ''
      }
    })
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Mail nije poslat (EmailJS ${response.status}): ${text}`);
  }

  const changes = {
    tracking_number: number,
    tracking_carrier: carrier,
    tracking_sent_at: new Date().toISOString(),
    ...(archive ? { archived: true } : {})
  };
  const { error } = await supabase.from('orders').update(changes).eq('id', order.id);
  if (error) {
    const hint = /tracking_/.test(error.message) ? ' Pokreni SQL iz migracije 20261206120000_order_tracking.sql.' : '';
    throw new Error(`Mail je poslat kupcu, ali nije zapisan u porudžbinu: ${error.message}.${hint}`);
  }
  return changes;
}
