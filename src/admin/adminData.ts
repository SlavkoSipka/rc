// Supabase reads and writes of the admin panel. Every table used here is readable and
// writable only by admins (is_admin(), see migration 20261015120000_orders_invoices_admin.sql).

import { supabase } from '../lib/supabase';
import type { ProductPageRow } from '../lib/catalog';
import { shrinkImage } from './shrinkImage';
import type { InvoiceData, InvoiceLine, SavedInvoice } from './invoice/types';

export interface AdminOrderItem {
  id: number;
  position: number;
  product_id: string | null;
  title: string;
  quantity: number;
  unit_price: number;
  merchant_product_id: string | null;
  manufacturer_product_id: string | null;
  standard_product_id: string | null;
}

export interface AdminOrder {
  id: string;
  created_at: string;
  source: string;
  paypal_order_id: string | null;
  paypal_capture_id: string | null;
  payment_status: string | null;
  payer_email: string | null;
  payer_name: string | null;
  first_name: string | null;
  last_name: string | null;
  phone: string | null;
  address: string | null;
  address2: string | null;
  city: string | null;
  state: string | null;
  zip_code: string | null;
  country: string | null;
  country_code: string | null;
  currency: string;
  subtotal: number;
  shipping: number;
  total: number;
  notes: string | null;
  tracking_number?: string | null;   // migration 20261206120000
  tracking_carrier?: string | null;
  tracking_sent_at?: string | null;
  archived?: boolean;          // finished, shown under "Završene" (column from migration 20261123120000)
  order_items: AdminOrderItem[];
  invoices: { id: string; prefix: string; number: number; year: number }[];
}

export interface ProductInvoiceData {
  id: string;
  title: string | null;
  invoice_description: string | null;
  material: string | null;
  net_weight_kg: number | null;
  pieces_per_unit: number;
  country_of_origin: string | null;
  hs_code: string;
  merchant_product_id: string | null;
  manufacturer_product_id: string | null;
  standard_product_id: string | null;
}

const ORDER_SELECT = '*, order_items(*), invoices(id, prefix, number, year)';

// Practice order for trying the panel out: saved like a real one, marked by its PayPal order id
export const DEMO_ORDER_PREFIX = 'PRIMER-';
export const DEMO_INVOICE_PREFIX = 'PRIMER';
export const isDemoOrder = (order: Pick<AdminOrder, 'paypal_order_id'>) =>
  Boolean(order.paypal_order_id?.startsWith(DEMO_ORDER_PREFIX));

export async function deleteOrder(id: string) {
  const invoices = await supabase.from('invoices').delete().eq('order_id', id);
  if (invoices.error) throw new Error(invoices.error.message);
  const { error } = await supabase.from('orders').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

// Moves an order to "Završene" or back
export async function setOrderArchived(id: string, archived: boolean) {
  const { error } = await supabase.from('orders').update({ archived }).eq('id', id);
  if (error) {
    if (/archived/.test(error.message)) {
      throw new Error('U bazi još nema kolone "archived": pokreni SQL iz migracije 20261123120000_orders_archived.sql u Supabase.');
    }
    throw new Error(error.message);
  }
}

// Saves a changed delivery address in the invoice (used for the envelope and the next download)
export async function saveInvoiceShipTo(invoice: SavedInvoice, shipTo: string) {
  const { error } = await supabase.from('invoices').update({ data: { ...invoice.data, shipTo } }).eq('id', invoice.id);
  if (error) throw new Error(error.message);
}

// Orders that still need an invoice, for the badge in the admin menu (finished ones not counted)
export async function countOrdersWithoutInvoice(): Promise<number> {
  const { data, error } = await supabase.from('orders').select('*, invoices(id)');
  if (error) return 0;
  return (data ?? []).filter((order: { invoices: unknown[]; archived?: boolean }) => order.invoices.length === 0 && !order.archived).length;
}

export async function fetchOrders(): Promise<AdminOrder[]> {
  const { data, error } = await supabase
    .from('orders')
    .select(ORDER_SELECT)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as AdminOrder[];
}

export async function fetchOrder(id: string): Promise<AdminOrder> {
  const { data, error } = await supabase.from('orders').select(ORDER_SELECT).eq('id', id).single();
  if (error) throw new Error(error.message);
  const order = data as AdminOrder;
  order.order_items.sort((a, b) => a.position - b.position);
  return order;
}

const PRODUCT_INVOICE_SELECT =
  'id, title, invoice_description, material, net_weight_kg, pieces_per_unit, country_of_origin, hs_code, ' +
  'merchant_product_id, manufacturer_product_id, standard_product_id';

export async function fetchProductInvoiceData(ids?: string[]): Promise<Record<string, ProductInvoiceData>> {
  let query = supabase.from('products').select(PRODUCT_INVOICE_SELECT);
  if (ids) {
    if (ids.length === 0) return {};
    query = query.in('id', ids);
  }
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  const result: Record<string, ProductInvoiceData> = {};
  ((data ?? []) as unknown as ProductInvoiceData[]).forEach((row) => {
    result[row.id] = row;
  });
  return result;
}

// Row of the products table as the admin edits it
export interface ProductRow extends ProductInvoiceData {
  price: number;
  old_price: number | null;
  stock: number;
  is_new: boolean;
}

export async function fetchProductRows(): Promise<ProductRow[]> {
  const { data, error } = await supabase.from('products').select(`${PRODUCT_INVOICE_SELECT}, price, old_price, stock, is_new`);
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as ProductRow[];
}

export async function updateProduct(id: string, changes: Partial<ProductRow>) {
  const { data, error } = await supabase.from('products').update(changes).eq('id', id).select('id');
  if (error) throw new Error(error.message);
  if (!data?.length) throw new Error('Nije sačuvano. Odjavi se, prijavi ponovo i probaj opet.');
}

export type ProductPageChanges = Omit<ProductPageRow, 'product_id' | 'created_at'>;

const PRODUCT_MIGRATION = 'Baza nije spremna: pokreni SQL 20261203180000_product_pages.sql';

// Saves the product and its page together: both or nothing. Returns the CRC code.
export async function saveProduct(id: string, create: boolean, product: Partial<ProductRow>, page: ProductPageChanges): Promise<string> {
  const { data, error } = await supabase.rpc('save_product', { p_id: id, p_create: create, p_product: product, p_page: page });
  if (!error) return data as string;
  if (error.code === 'PGRST202') throw new Error(PRODUCT_MIGRATION);
  if (error.code === '23505') {
    throw new Error(/products_pkey/.test(error.message)
      ? 'Proizvod sa istim nazivom već postoji. Promeni naziv, npr. dodaj boju.'
      : 'Ta M-PID šifra već postoji na drugom proizvodu.');
  }
  throw new Error(error.message);
}

/** keepRow: the product is written in the site code, so it is only marked deleted. */
export async function deleteProduct(id: string, keepRow: boolean) {
  const { error } = await supabase.rpc('delete_product', { p_id: id, p_keep_row: keepRow });
  if (!error) return;
  if (error.code === 'PGRST202' || /p_keep_row|delete_product\(text, boolean\)/.test(error.message)) {
    throw new Error('Za brisanje treba pokrenuti SQL iz migracije 20261207120000_product_delete_any.sql.');
  }
  if (error.message.includes('PRODUCT_HAS_ORDERS')) {
    throw new Error('Za brisanje naručivanih proizvoda treba pokrenuti SQL iz migracije 20261207120000_product_delete_any.sql.');
  }
  throw new Error(error.message);
}

const IMAGE_BUCKET = 'product-images';

// Shrinks a photo in the browser and uploads it; returns its public address
export async function uploadProductImage(file: File): Promise<string> {
  const blob = await shrinkImage(file, 1600, 0.86);
  const path = `${crypto.randomUUID()}.${blob.type === 'image/webp' ? 'webp' : 'jpg'}`;
  const bucket = supabase.storage.from(IMAGE_BUCKET);
  const { error } = await bucket.upload(path, blob, { contentType: blob.type, cacheControl: '31536000' });
  if (error) throw new Error(/bucket not found/i.test(error.message) ? PRODUCT_MIGRATION : `Slika nije otpremljena: ${error.message}`);
  return bucket.getPublicUrl(path).data.publicUrl;
}

// Remembers what was written on an invoice line as the product's default for the next invoice
export async function rememberInvoiceLines(lines: InvoiceLine[]) {
  const updates = lines
    .filter((line) => line.productId)
    .map((line) =>
      updateProduct(line.productId as string, {
        invoice_description: line.description.trim() || null,
        material: line.material.trim() || null,
        net_weight_kg: line.unitNetWeightKg,
        pieces_per_unit: Math.max(1, Math.round(line.piecesPerUnit) || 1),
        country_of_origin: line.countryOfOrigin.trim() || null,
        hs_code: line.hsCode.trim() || '9503.0090'
      })
    );
  await Promise.all(updates);
}

export async function fetchInvoices(): Promise<SavedInvoice[]> {
  const { data, error } = await supabase
    .from('invoices')
    .select('*')
    .order('year', { ascending: false })
    .order('number', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as SavedInvoice[];
}

export async function fetchInvoice(id: string): Promise<SavedInvoice> {
  const { data, error } = await supabase.from('invoices').select('*').eq('id', id).single();
  if (error) throw new Error(error.message);
  return data as SavedInvoice;
}

// Company details / notes as edited on the most recent invoice, used for the next one
export async function fetchLatestFixedTexts(): Promise<Record<string, string> | null> {
  const { data, error } = await supabase
    .from('invoices')
    .select('data')
    .order('created_at', { ascending: false })
    .limit(1);
  if (error) return null;
  return (data?.[0]?.data as InvoiceData | undefined)?.fixedTexts ?? null;
}

export async function highestInvoiceNumber(prefix: string, year: number): Promise<number> {
  const { data, error } = await supabase
    .from('invoices')
    .select('number')
    .eq('prefix', prefix)
    .eq('year', year)
    .order('number', { ascending: false })
    .limit(1);
  if (error) throw new Error(error.message);
  return data?.[0]?.number ?? 0;
}

// Inserts a new invoice or updates the existing one (id given). Returns the invoice id.
export async function saveInvoice(
  invoice: InvoiceData,
  meta: { id?: string; orderId: string | null; customerName: string; total: number }
): Promise<string> {
  const row = {
    order_id: meta.orderId,
    prefix: invoice.prefix.trim(),
    number: invoice.number,
    year: invoice.year,
    invoice_date: invoice.invoiceDate,
    customer_name: meta.customerName,
    total: meta.total,
    data: invoice
  };
  const request = meta.id
    ? supabase.from('invoices').update(row).eq('id', meta.id).select('id').single()
    : supabase.from('invoices').insert(row).select('id').single();
  const { data, error } = await request;
  if (error) {
    if (error.code === '23505') {
      throw new Error(`Faktura ${row.prefix} ${row.number}/${row.year} već postoji. Promeni broj fakture.`);
    }
    throw new Error(error.message);
  }
  return data.id as string;
}
