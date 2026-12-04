// The brand menu of the header (Yokomo, Tamiya, ... and OTHER), edited in /admin/meni.
// Every item opens the search for its search word. Until it is saved in the admin (or if it
// cannot be read) the shop shows DEFAULT_MENU.

import { useEffect, useSyncExternalStore } from 'react';
import { supabase } from './supabase';

export interface MenuModel {
  label: string;
  query: string; // empty = search for the label
}

export interface MenuBrand {
  id: string;
  name: string;
  placement: 'bar' | 'other'; // a button of its own in the header, or inside OTHER
  query: string;              // what a brand without models searches for; empty = its name
  models: MenuModel[];        // empty = the brand itself is a link
}

const model = (label: string, query = ''): MenuModel => ({ label, query });

export const DEFAULT_MENU: MenuBrand[] = [
  { id: 'yokomo', name: 'Yokomo', placement: 'bar', query: '', models: [model('Super Dogfighter')] },
  {
    id: 'tamiya', name: 'Tamiya', placement: 'bar', query: '',
    models: ['DF01', 'TA01', 'TA02', 'TRF201', 'DF03', 'TT02', 'Dyna Storm', 'Astute'].map((m) => model(m))
  },
  { id: 'schumacher', name: 'Schumacher', placement: 'bar', query: '', models: [model('Pro Cat')] }
];

export const searchUrl = (text: string) => `/search?q=${encodeURIComponent(text.trim())}`;
export const brandSearch = (brand: MenuBrand) => brand.query.trim() || brand.name.trim();
export const modelSearch = (m: MenuModel) => m.query.trim() || m.label.trim();

const KEY = 'brand_menu';

function clean(value: unknown): MenuBrand[] | null {
  if (!Array.isArray(value)) return null;
  return value
    .filter((b): b is MenuBrand => b && typeof b.name === 'string' && b.name.trim() !== '')
    .map((b, i) => ({
      id: typeof b.id === 'string' && b.id ? b.id : `brand-${i}`,
      name: b.name.trim(),
      placement: b.placement === 'other' ? 'other' : 'bar',
      query: typeof b.query === 'string' ? b.query : '',
      models: Array.isArray(b.models)
        ? b.models.filter((m) => m && typeof m.label === 'string' && m.label.trim() !== '')
            .map((m) => ({ label: m.label.trim(), query: typeof m.query === 'string' ? m.query : '' }))
        : []
    }));
}

let current: MenuBrand[] = DEFAULT_MENU;
let request: Promise<MenuBrand[]> | null = null;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

export function loadBrandMenu(refresh = false): Promise<MenuBrand[]> {
  if (refresh) request = null;
  request ??= (async () => {
    try {
      const { data, error } = await supabase.from('site_settings').select('value').eq('key', KEY).maybeSingle();
      if (error) throw error;
      current = (data && clean(data.value)) ?? DEFAULT_MENU;
    } catch (e) {
      console.error('Failed to load the brand menu:', e);
      request = null;
    }
    listeners.forEach((listener) => listener());
    return current;
  })();
  return request;
}

export function useBrandMenu(): MenuBrand[] {
  const menu = useSyncExternalStore(subscribe, () => current);
  useEffect(() => { void loadBrandMenu(); }, []);
  return menu;
}

export async function saveBrandMenu(menu: MenuBrand[]) {
  const value = clean(menu) ?? [];
  const { error } = await supabase
    .from('site_settings')
    .upsert({ key: KEY, value, updated_at: new Date().toISOString() });
  if (error) {
    if (error.code === '42P01' || /site_settings/.test(error.message)) {
      throw new Error('Baza nije spremna: pokreni SQL 20261204120000_site_settings_menu.sql');
    }
    throw new Error(error.message);
  }
  await loadBrandMenu(true);
}
