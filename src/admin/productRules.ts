import type { ProductPageChanges, ProductRow } from './adminData';
import type { CatalogProduct, Section } from '../lib/catalog';

// Everything the product editor changes: the products row and the page shown on the shop
export interface ProductDraft {
  section: Section;
  title: string;
  description: string;
  color: string;
  condition: string;
  shipping: string;
  location: string;
  images: string[];
  price: number | null;
  old_price: number | null;
  stock: number | null;
  is_new: boolean;
  merchant_product_id: string;
  manufacturer_product_id: string;
  standard_product_id: string;
  invoice_description: string;
  material: string;
  net_weight_kg: number | null;
  pieces_per_unit: number | null;
  country_of_origin: string;
  hs_code: string;
}

export const EMPTY_DRAFT: ProductDraft = {
  section: 'shop', title: '', description: '', color: '', condition: '', shipping: '', location: '', images: [],
  price: null, old_price: null, stock: 1, is_new: true,
  merchant_product_id: '', manufacturer_product_id: '', standard_product_id: '',
  invoice_description: '', material: '', net_weight_kg: null, pieces_per_unit: 1, country_of_origin: 'Serbia', hs_code: '9503.0090'
};

export function draftOf(row: ProductRow, page: CatalogProduct | undefined): ProductDraft {
  return {
    section: page?.section ?? 'hidden',
    title: page?.title ?? row.title ?? '',
    description: page?.description ?? '',
    color: page?.color ?? '',
    condition: page?.condition ?? '',
    shipping: page?.shipping ?? '',
    location: page?.location ?? '',
    images: page ? page.images ?? (page.image ? [page.image] : []) : [],
    price: row.price,
    old_price: row.old_price,
    stock: row.stock,
    is_new: row.is_new,
    merchant_product_id: row.merchant_product_id ?? '',
    manufacturer_product_id: row.manufacturer_product_id ?? '',
    standard_product_id: row.standard_product_id ?? '',
    invoice_description: row.invoice_description ?? '',
    material: row.material ?? '',
    net_weight_kg: row.net_weight_kg,
    pieces_per_unit: row.pieces_per_unit,
    country_of_origin: row.country_of_origin ?? '',
    hs_code: row.hs_code
  };
}

export function quickProblem(d: { price: number | null; old_price: number | null; stock: number | null }): string | null {
  if (d.price == null || d.price <= 0) return 'Cena mora biti veća od nule.';
  if (d.old_price != null && d.old_price <= d.price) return 'Stara cena mora biti veća od cene. Ako nema popusta, ostavi je praznu.';
  if (d.stock == null || d.stock < 0 || !Number.isInteger(d.stock)) return 'Stanje mora biti ceo broj, 0 ili više.';
  return null;
}

export function draftProblems(d: ProductDraft, isNew: boolean): string[] {
  const problems: string[] = [];
  if (!d.title.trim()) problems.push('Upiši naziv.');
  const quick = quickProblem(d);
  if (quick) problems.push(quick);
  if (d.section !== 'hidden') {
    if (d.images.length === 0) problems.push('Dodaj bar jednu sliku (ili izaberi „Sakriveno“ dok ne bude spremno).');
    if (!d.description.trim()) problems.push('Upiši opis (ili izaberi „Sakriveno“ dok ne bude spremno).');
  }
  if (!isNew && (!d.merchant_product_id.trim() || !d.manufacturer_product_id.trim())) problems.push('M-PID i NS-PID su obavezni.');
  if (d.standard_product_id.trim() && !/^([0-9]{8}|[0-9]{12,14})$/.test(d.standard_product_id.trim())) {
    problems.push('EAN / GTIN mora imati 8, 12, 13 ili 14 cifara, ili ostavi prazno.');
  }
  if (d.pieces_per_unit == null || d.pieces_per_unit < 1 || !Number.isInteger(d.pieces_per_unit)) problems.push('Komada u pakovanju mora biti ceo broj, 1 ili više.');
  if (d.net_weight_kg != null && d.net_weight_kg < 0) problems.push('Težina ne može biti manja od nule.');
  return problems;
}

const text = (value: string) => value.trim() || null;

/** The products columns that differ from what was loaded (all of them for a new product). */
export function productChanges(d: ProductDraft, before: ProductDraft | null): Partial<ProductRow> {
  const columns = (x: ProductDraft): Partial<ProductRow> => ({
    title: x.title.trim(),
    price: x.price ?? 0,
    old_price: x.old_price,
    stock: x.stock ?? 0,
    is_new: x.is_new,
    merchant_product_id: text(x.merchant_product_id),
    manufacturer_product_id: text(x.manufacturer_product_id),
    standard_product_id: text(x.standard_product_id),
    invoice_description: text(x.invoice_description),
    material: text(x.material),
    net_weight_kg: x.net_weight_kg,
    pieces_per_unit: x.pieces_per_unit ?? 1,
    country_of_origin: text(x.country_of_origin),
    hs_code: x.hs_code.trim() || '9503.0090'
  });
  const now = columns(d);
  if (!before) {
    // Empty codes are assigned by the database (next CRC-xxxx / CRCP-xxxx)
    if (!now.merchant_product_id) delete now.merchant_product_id;
    if (!now.manufacturer_product_id) delete now.manufacturer_product_id;
    return now;
  }
  const then = columns(before);
  return Object.fromEntries(Object.entries(now).filter(([key, value]) => value !== then[key as keyof ProductRow])) as Partial<ProductRow>;
}

/** The page row: null where it is the same as in src/data, so later changes there still apply. */
export function pageChanges(d: ProductDraft, data: CatalogProduct | undefined): ProductPageChanges {
  const differs = (value: string, original: string | undefined) => (data && value === (original ?? '') ? null : value);
  const dataImages = data ? data.images ?? [data.image] : null;
  return {
    section: data && d.section === data.section ? null : d.section,
    title: differs(d.title.trim(), data?.title),
    description: differs(d.description, data?.description),
    color: differs(d.color.trim(), data?.color),
    condition: differs(d.condition.trim(), data?.condition),
    shipping: differs(d.shipping.trim(), data?.shipping),
    location: differs(d.location.trim(), data?.location),
    images: dataImages && JSON.stringify(dataImages) === JSON.stringify(d.images) ? null : d.images
  };
}

/** Address of a new product, made from its name: "Tamiya TT-02 Blue" -> "tamiya-tt-02-blue" */
export function slugFor(title: string, taken: (id: string) => boolean): string {
  const base = title
    .toLowerCase()
    .replace(/đ/g, 'dj')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120)
    .replace(/-+$/, '') || 'product';
  // "new" is the address of the empty form in the admin
  let slug = base === 'new' ? 'new-product' : base;
  for (let n = 2; taken(slug); n++) slug = `${base}-${n}`;
  return slug;
}
