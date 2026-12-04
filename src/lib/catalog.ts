// Every product of the shop: the ones written in src/data plus what was added or changed in the
// admin panel (table product_pages). Starts with src/data, so pages render right away and keep
// working if the table cannot be read; the rest is merged in when it arrives.

import { useEffect, useSyncExternalStore } from 'react';
import { products as dataProducts } from '../data/products';
import { outletDefectProducts } from '../data/dataOutletDefect';
import { outletUsedProducts } from '../data/dataOutletUsed';
import type { Product } from '../types';
import { supabase } from './supabase';

export type Section = 'shop' | 'defect' | 'used' | 'hidden';

/** What can be changed on a product's page; null = as written in src/data */
export interface ProductPageRow {
  product_id: string;
  section: Section | 'deleted' | null; // 'deleted': removed in the admin, shown nowhere
  title: string | null;
  description: string | null;
  color: string | null;
  condition: string | null;
  shipping: string | null;
  location: string | null;
  images: string[] | null;
  created_at?: string;
}

export interface CatalogProduct extends Product {
  section: Section;
  fromData: boolean; // written in src/data: deleting it only marks it deleted
}

export interface Catalog {
  loaded: boolean;
  all: CatalogProduct[]; // hidden ones too
  byId: Record<string, CatalogProduct>;
  shop: CatalogProduct[];
  defect: CatalogProduct[];
  used: CatalogProduct[];
  visible: CatalogProduct[];
  deleted: Set<string>; // ids deleted in the admin
}

const fromData = (list: Product[], section: Section): CatalogProduct[] =>
  list.map((p) => ({ ...p, section, fromData: true }));

/** Products exactly as written in src/data */
export const dataCatalog: CatalogProduct[] = [
  ...fromData(dataProducts, 'shop'),
  ...fromData(outletDefectProducts, 'defect'),
  ...fromData(outletUsedProducts, 'used')
];
export const dataById: Record<string, CatalogProduct> = Object.fromEntries(dataCatalog.map((p) => [p.id, p]));

function mergePage(base: CatalogProduct, page: ProductPageRow): CatalogProduct {
  return {
    ...base,
    section: page.section && page.section !== 'deleted' ? page.section : base.section,
    title: page.title ?? base.title,
    description: page.description ?? base.description,
    color: page.color ?? base.color,
    // Empty = the usual text of the product page
    condition: (page.condition ?? base.condition) || undefined,
    shipping: (page.shipping ?? base.shipping) || undefined,
    location: (page.location ?? base.location) || undefined,
    ...(page.images?.length ? { image: page.images[0], images: page.images } : {})
  };
}

function buildCatalog(allPages: ProductPageRow[], loaded: boolean): Catalog {
  const deleted = new Set(allPages.filter((p) => p.section === 'deleted').map((p) => p.product_id));
  const pages = allPages.filter((p) => !deleted.has(p.product_id));
  const pageById = new Map(pages.map((p) => [p.product_id, p]));
  const added = pages
    .filter((p) => !dataById[p.product_id])
    .sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? '')) // newest first
    .map((p) => mergePage({
      id: p.product_id, title: p.product_id, price: 0, stock: 0, image: '', section: 'hidden', fromData: false
    }, p));
  const all = [
    ...added,
    ...dataCatalog.filter((p) => !deleted.has(p.id)).map((p) => {
      const page = pageById.get(p.id);
      return page ? mergePage(p, page) : p;
    })
  ];
  const visible = all.filter((p) => p.section !== 'hidden');
  return {
    loaded,
    deleted,
    all,
    visible,
    byId: Object.fromEntries(all.map((p) => [p.id, p])),
    shop: visible.filter((p) => p.section === 'shop'),
    defect: visible.filter((p) => p.section === 'defect'),
    used: visible.filter((p) => p.section === 'used')
  };
}

let current = buildCatalog([], false);
let request: Promise<Catalog> | null = null;
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

/** The catalog as known right now (complete after loadCatalog). */
export const getCatalog = () => current;

export function loadCatalog(refresh = false): Promise<Catalog> {
  if (refresh) request = null;
  request ??= (async () => {
    try {
      const { data, error } = await supabase.from('product_pages').select('*');
      if (error) throw error;
      current = buildCatalog(data as ProductPageRow[], true);
    } catch (e) {
      // Not migrated yet or offline: what we already have stays
      console.error('Failed to load product pages:', e);
      current = { ...current, loaded: true };
      request = null;
    }
    listeners.forEach((listener) => listener());
    return current;
  })();
  return request;
}

export function useCatalog(): Catalog {
  const catalog = useSyncExternalStore(subscribe, getCatalog);
  useEffect(() => { void loadCatalog(); }, []);
  return catalog;
}
