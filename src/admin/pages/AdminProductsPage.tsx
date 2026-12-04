import { Download, Pencil, Plus, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { percentOff } from '../../hooks/useOldPrices';
import { Section, dataById, loadCatalog, useCatalog } from '../../lib/catalog';
import { MERCHANT_PRODUCT_ID_TYPE } from '../../lib/productIdentifiers';
import { ProductRow, deleteProduct, fetchProductRows, updateProduct } from '../adminData';
import { NumberField } from '../components/NumberField';
import { Badge, Notice, PageHeader, button } from '../components/ui';
import { quickProblem } from '../productRules';

type Filter = 'all' | 'new' | 'discount' | 'out' | 'outlet' | 'hidden' | 'incomplete';

const FILTERS: [Filter, string][] = [
  ['all', 'Svi'],
  ['new', 'New'],
  ['discount', 'Na popustu'],
  ['out', 'Rasprodati'],
  ['outlet', 'Outlet'],
  ['hidden', 'Sakriveni'],
  ['incomplete', 'Fali za carinu']
];

// Columns that can be changed right in the list
type Quick = { price: number | null; old_price: number | null; stock: number | null; is_new: boolean };
const quickOf = ({ price, old_price, stock, is_new }: ProductRow): Quick => ({ price, old_price, stock, is_new });

const csvCell = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;

const incomplete = (d: ProductRow) =>
  !d.invoice_description || !d.material || d.net_weight_kg == null || !d.country_of_origin || !d.manufacturer_product_id;

const SECTION_BADGE: Partial<Record<Section, string>> = { defect: 'Outlet: sa greškom', used: 'Outlet: polovno i novo' };

export function AdminProductsPage() {
  const { byId, all, loaded, deleted } = useCatalog();
  const [rows, setRows] = useState<ProductRow[] | null>(null);
  const [drafts, setDrafts] = useState<Record<string, Quick>>({});
  const [error, setError] = useState<string | null>(null);
  const [rowError, setRowError] = useState<{ id: string; text: string } | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  useEffect(() => {
    fetchProductRows().then(setRows).catch((e: Error) => setError(e.message));
  }, []);

  // Same order as on the shop, products without a page on the site at the end
  const list = useMemo(() => {
    const order = new Map(all.map((p, i) => [p.id, i]));
    return (rows ?? [])
      .filter((row) => !deleted.has(row.id))
      .map((row) => {
        const page = byId[row.id];
        return { row, page, title: page?.title ?? row.title ?? row.id, section: page?.section ?? ('hidden' as Section) };
      })
      .sort((a, b) => (order.get(a.row.id) ?? Infinity) - (order.get(b.row.id) ?? Infinity) || a.title.localeCompare(b.title));
  }, [rows, byId, all, deleted]);

  if (error) return <Notice kind="error">{error}</Notice>;
  if (!rows || !loaded) return <p className="text-gray-500">Učitavanje proizvoda…</p>;

  type Item = (typeof list)[number];
  const matchesFilter = ({ row, section }: Item, f: Filter) => {
    switch (f) {
      case 'new': return row.is_new;
      case 'discount': return percentOff(row.old_price ?? undefined, row.price) > 0;
      case 'out': return row.stock <= 0 && section !== 'hidden';
      case 'outlet': return section === 'defect' || section === 'used';
      case 'hidden': return section === 'hidden';
      case 'incomplete': return incomplete(row);
      default: return true;
    }
  };
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const visible = list.filter((item) => {
    if (!matchesFilter(item, filter)) return false;
    const text = `${item.title} ${item.row.merchant_product_id ?? ''} ${item.row.invoice_description ?? ''}`.toLowerCase();
    return words.every((w) => text.includes(w));
  });

  const save = async (row: ProductRow) => {
    const draft = drafts[row.id];
    setRowError(null);
    const problem = quickProblem(draft);
    if (problem) {
      setRowError({ id: row.id, text: problem });
      return;
    }
    // Only what was changed here, so a sale or a change made meanwhile is not overwritten
    const changes = Object.fromEntries(
      Object.entries(draft).filter(([key, value]) => value !== row[key as keyof Quick])
    ) as Partial<ProductRow>;
    setSavingId(row.id);
    try {
      await updateProduct(row.id, changes);
      setRows((prev) => prev && prev.map((r) => (r.id === row.id ? { ...r, ...changes } : r)));
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[row.id];
        return next;
      });
    } catch (e) {
      setRowError({ id: row.id, text: (e as Error).message });
    } finally {
      setSavingId(null);
    }
  };

  const remove = async (row: ProductRow, title: string) => {
    if (!window.confirm(`Obrisati „${title}“?\n\nNestaje sa sajta i iz admina. Ne može da se vrati.`)) return;
    setRowError(null);
    setDeletingId(row.id);
    try {
      await deleteProduct(row.id, Boolean(dataById[row.id]));
      await loadCatalog(true);
      setRows((prev) => prev && prev.filter((r) => r.id !== row.id));
    } catch (e) {
      setRowError({ id: row.id, text: (e as Error).message });
    } finally {
      setDeletingId(null);
    }
  };

  const downloadCsv = () => {
    const header = [
      'Product', 'URL', 'M-PID (C127)', 'Product ID Type', 'NS-PID (C128)', 'S-PID (C129)',
      'Invoice description', 'Material', 'Net weight kg/pc', 'Pieces per unit', 'Country of origin', 'HS code'
    ];
    const lines = list.filter((item) => item.section !== 'hidden').map(({ row: d, title }) => [
      title, `https://customrc.parts/product/${d.id}`, d.merchant_product_id, MERCHANT_PRODUCT_ID_TYPE,
      d.manufacturer_product_id, d.standard_product_id || 'NO', d.invoice_description, d.material,
      d.net_weight_kg, d.pieces_per_unit, d.country_of_origin, d.hs_code
    ]);
    const csv = [header, ...lines].map((line) => line.map(csvCell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'customrc-products-customs.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Proizvodi" text="Cenu, popust i stanje menjaš odmah u listi. Za tekst, slike i carinu klikni „Izmeni“.">
        <button onClick={downloadCsv} className={button.secondary}><Download className="w-4 h-4" /> CSV za carinu</button>
        <Link to="/admin/products/new" className={button.primary}><Plus className="w-4 h-4" /> Novi proizvod</Link>
      </PageHeader>

      <div className="admin-card p-3 space-y-3">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Traži po nazivu ili CRC-šifri…"
          aria-label="Pretraga proizvoda"
          className="w-full border px-3 py-2 text-sm"
        />
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map(([key, label]) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              aria-pressed={filter === key}
              className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${filter === key ? 'bg-slate-900 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
            >
              {label} <span className="opacity-60">{list.filter((item) => matchesFilter(item, key)).length}</span>
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <p className="text-gray-500 text-center py-10">Nema proizvoda za ovu pretragu.</p>
      ) : (
        <div className="admin-card divide-y divide-gray-100">
          {visible.map(({ row, page, title, section }) => {
            const saved = quickOf(row);
            const d = drafts[row.id] ?? saved;
            const dirty = JSON.stringify(d) !== JSON.stringify(saved);
            const update = (changes: Partial<Quick>) => setDrafts((prev) => ({ ...prev, [row.id]: { ...d, ...changes } }));
            const off = percentOff(d.old_price ?? undefined, d.price);
            const editUrl = `/admin/products/${encodeURIComponent(row.id)}`;
            return (
              <div key={row.id} className="p-3">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
                  <Link to={editUrl} className="flex items-center gap-3 flex-1 min-w-[16rem] group">
                    {page?.image ? (
                      <img src={page.image} alt="" loading="lazy" className="w-14 h-14 rounded-lg object-cover bg-gray-100 shrink-0" />
                    ) : (
                      <span className="w-14 h-14 rounded-lg bg-gray-100 shrink-0 grid place-items-center text-[10px] text-gray-400">nema slike</span>
                    )}
                    <span className="min-w-0">
                      <span className="block text-sm font-medium group-hover:text-blue-600">{title}</span>
                      <span className="flex flex-wrap items-center gap-1.5 mt-1">
                        <span className="font-mono text-xs text-gray-500">{row.merchant_product_id}</span>
                        {section === 'hidden' && <Badge color="gray">Sakriveno</Badge>}
                        {SECTION_BADGE[section] && <Badge color="amber">{SECTION_BADGE[section]}</Badge>}
                        {row.stock <= 0 && <Badge color="red">Rasprodato</Badge>}
                        {off > 0 && <Badge color="red">-{off}%</Badge>}
                        {incomplete(row) && <Badge color="amber">Fali za carinu</Badge>}
                      </span>
                    </span>
                  </Link>
                  <div className="flex flex-wrap items-end gap-2">
                    <label className="w-24">
                      <span className="block text-xs text-gray-500 mb-0.5">Cena €</span>
                      <NumberField value={d.price} onChange={(v) => update({ price: v })} />
                    </label>
                    <label className="w-24">
                      <span className="block text-xs text-gray-500 mb-0.5">Stara cena €</span>
                      <NumberField value={d.old_price} onChange={(v) => update({ old_price: v })} placeholder="–" />
                    </label>
                    <label className="w-16">
                      <span className="block text-xs text-gray-500 mb-0.5">Stanje</span>
                      <NumberField value={d.stock} onChange={(v) => update({ stock: v })} />
                    </label>
                    <label className="flex items-center gap-1.5 text-sm text-gray-600 h-8 px-1">
                      <input type="checkbox" checked={d.is_new} onChange={(e) => update({ is_new: e.target.checked })} />
                      New
                    </label>
                    <button onClick={() => save(row)} disabled={!dirty || savingId === row.id} className={button.primary}>
                      {savingId === row.id ? 'Čuvam…' : 'Sačuvaj'}
                    </button>
                    <Link to={editUrl} className={button.secondary}><Pencil className="w-4 h-4" /> Izmeni</Link>
                    <button
                      onClick={() => remove(row, title)}
                      disabled={deletingId === row.id}
                      className={button.danger}
                      aria-label={`Obriši ${title}`}
                      title="Obriši proizvod"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                {rowError?.id === row.id && <p role="alert" className="text-sm text-red-600 mt-2">{rowError.text}</p>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
