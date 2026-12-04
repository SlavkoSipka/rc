import { ArrowDown, ArrowUp, ChevronDown, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { DEFAULT_MENU, MenuBrand, MenuModel, loadBrandMenu, saveBrandMenu } from '../../lib/brandMenu';
import { Badge, Card, Notice, PageHeader, button, inputClass } from '../components/ui';

const BAR_LIMIT = 4; // more buttons than this no longer fit next to the search on a laptop

const newId = () => `brand-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

function move<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

const iconButton = 'p-2 sm:p-1.5 rounded-md text-gray-500 hover:bg-gray-100 hover:text-gray-900 disabled:opacity-30 disabled:hover:bg-transparent';

function Preview({ menu }: { menu: MenuBrand[] }) {
  const bar = menu.filter((b) => b.placement === 'bar');
  const other = menu.filter((b) => b.placement === 'other');
  return (
    <div className="rounded-lg bg-gray-50 border border-dashed border-gray-300 p-4 space-y-3">
      <div className="flex flex-wrap gap-2">
        {bar.map((b) => (
          <span key={b.id} className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium inline-flex items-center gap-1">
            {b.name || '…'}{b.models.length > 0 && <ChevronDown className="w-4 h-4" />}
          </span>
        ))}
        {other.length > 0 && (
          <span className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium inline-flex items-center gap-1">
            Other <ChevronDown className="w-4 h-4" />
          </span>
        )}
        <span className="px-4 py-2 rounded-lg bg-orange-500 text-white text-sm font-medium">Outlet</span>
      </div>
      {other.length > 0 && (
        <p className="text-xs text-gray-500">U „Other“: {other.map((b) => b.name || '…').join(', ')}</p>
      )}
    </div>
  );
}

export function AdminMenuPage() {
  const [menu, setMenu] = useState<MenuBrand[] | null>(null);
  const [saved, setSaved] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    loadBrandMenu(true).then((value) => {
      setMenu(value);
      setSaved(JSON.stringify(value));
    });
  }, []);

  const dirty = menu !== null && JSON.stringify(menu) !== saved;

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  if (!menu) return <p className="text-gray-500">Učitavanje…</p>;

  const change = (next: MenuBrand[]) => {
    setMenu(next);
    setMessage(null);
  };
  const updateBrand = (i: number, changes: Partial<MenuBrand>) => change(menu.map((b, j) => (j === i ? { ...b, ...changes } : b)));
  const updateModel = (i: number, k: number, changes: Partial<MenuModel>) =>
    updateBrand(i, { models: menu[i].models.map((m, j) => (j === k ? { ...m, ...changes } : m)) });

  const barCount = menu.filter((b) => b.placement === 'bar').length;

  const save = async () => {
    setError(null);
    const names = menu.map((b) => b.name.trim());
    if (names.some((n) => !n)) return setError('Svaki proizvođač mora imati ime (ili ga obriši).');
    if (menu.some((b) => b.models.some((m) => !m.label.trim()))) return setError('Svaki model mora imati naziv (ili ga obriši).');
    const lower = names.map((n) => n.toLowerCase());
    if (new Set(lower).size !== lower.length) return setError('Dva proizvođača imaju isto ime.');
    setBusy(true);
    try {
      await saveBrandMenu(menu);
      setSaved(JSON.stringify(menu));
      setMessage('Sačuvano. Meni na sajtu je promenjen.');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5 max-w-3xl pb-24">
      <PageHeader
        title="Meni proizvođača"
        text="Dugmad pored pretrage na sajtu. Proizvođač može da ima modele (otvara se lista) ili da bude samo dugme. Klik vodi na pretragu sajta za tu reč."
      />

      {error && <Notice kind="error">{error}</Notice>}
      {message && <Notice kind="ok">{message}</Notice>}

      <Card title="Ovako izgleda na sajtu">
        <Preview menu={menu} />
        {barCount > BAR_LIMIT && (
          <p className="text-sm text-amber-700">
            Gore je {barCount} dugmeta. Na laptopu staje oko {BAR_LIMIT} pored pretrage: ostale prebaci u „Other“.
          </p>
        )}
      </Card>

      {menu.map((brand, i) => (
        <section key={brand.id} className="admin-card p-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={brand.name}
              onChange={(e) => updateBrand(i, { name: e.target.value })}
              placeholder="Ime proizvođača, npr. Kyosho"
              aria-label="Ime proizvođača"
              className={`${inputClass} flex-1 min-w-[12rem] font-semibold`}
            />
            <div className="inline-flex rounded-lg border border-gray-300 overflow-hidden text-sm" role="group" aria-label="Gde se prikazuje">
              {(['bar', 'other'] as const).map((place) => (
                <button
                  key={place}
                  type="button"
                  onClick={() => updateBrand(i, { placement: place })}
                  aria-pressed={brand.placement === place}
                  className={`px-3 py-2 font-medium ${brand.placement === place ? 'bg-slate-900 text-white' : 'bg-white text-gray-700 hover:bg-gray-50'}`}
                >
                  {place === 'bar' ? 'Gore, svoje dugme' : 'U „Other“'}
                </button>
              ))}
            </div>
            <div className="flex">
              <button type="button" onClick={() => change(move(menu, i, i - 1))} disabled={i === 0} aria-label="Pomeri gore" title="Pomeri gore" className={iconButton}><ArrowUp className="w-4 h-4" /></button>
              <button type="button" onClick={() => change(move(menu, i, i + 1))} disabled={i === menu.length - 1} aria-label="Pomeri dole" title="Pomeri dole" className={iconButton}><ArrowDown className="w-4 h-4" /></button>
              <button
                type="button"
                onClick={() => window.confirm(`Ukloniti „${brand.name || 'proizvođača'}“ iz menija?`) && change(menu.filter((_, j) => j !== i))}
                aria-label="Ukloni proizvođača"
                title="Ukloni"
                className={`${iconButton} hover:text-red-600`}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {brand.models.length === 0 ? (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <Badge color="gray">Bez modela</Badge>
              <span className="text-gray-500">Klik traži:</span>
              <input
                value={brand.query}
                onChange={(e) => updateBrand(i, { query: e.target.value })}
                placeholder={brand.name || 'ime proizvođača'}
                aria-label="Reč za pretragu"
                className={`${inputClass} w-56`}
              />
            </div>
          ) : (
            <div className="space-y-2">
              <div className="hidden sm:grid grid-cols-[1fr_1fr_auto] gap-2 text-xs text-gray-500 px-1">
                <span>Model (piše u meniju)</span>
                <span>Traži (prazno = isto)</span>
                <span className="w-24" />
              </div>
              {brand.models.map((m, k) => (
                <div key={k} className="grid grid-cols-[1fr_auto] sm:grid-cols-[1fr_1fr_auto] gap-x-2 gap-y-1 items-center pb-2 sm:pb-0 border-b sm:border-0 border-gray-100">
                  <input value={m.label} onChange={(e) => updateModel(i, k, { label: e.target.value })} aria-label="Naziv modela" className={inputClass} />
                  <input value={m.query} onChange={(e) => updateModel(i, k, { query: e.target.value })} placeholder={`traži: ${m.label || 'isto kao naziv'}`} aria-label="Reč za pretragu" className={`${inputClass} order-3 col-span-2 sm:order-none sm:col-span-1 text-gray-600`} />
                  <div className="flex sm:w-24 order-2 sm:order-none">
                    <button type="button" onClick={() => updateBrand(i, { models: move(brand.models, k, k - 1) })} disabled={k === 0} aria-label="Pomeri gore" className={iconButton}><ArrowUp className="w-4 h-4" /></button>
                    <button type="button" onClick={() => updateBrand(i, { models: move(brand.models, k, k + 1) })} disabled={k === brand.models.length - 1} aria-label="Pomeri dole" className={iconButton}><ArrowDown className="w-4 h-4" /></button>
                    <button type="button" onClick={() => updateBrand(i, { models: brand.models.filter((_, j) => j !== k) })} aria-label="Ukloni model" className={`${iconButton} hover:text-red-600`}><X className="w-4 h-4" /></button>
                  </div>
                </div>
              ))}
            </div>
          )}
          <button
            type="button"
            onClick={() => updateBrand(i, { models: [...brand.models, { label: '', query: '' }] })}
            className="inline-flex items-center gap-1 text-sm font-medium text-blue-600 hover:underline"
          >
            <Plus className="w-4 h-4" /> Dodaj model
          </button>
        </section>
      ))}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => change([...menu, { id: newId(), name: '', placement: 'other', query: '', models: [] }])}
          className={button.secondary}
        >
          <Plus className="w-4 h-4" /> Dodaj proizvođača
        </button>
        <button
          type="button"
          onClick={() => window.confirm('Vratiti meni kakav je bio na početku (Yokomo, Tamiya, Schumacher)? Važi tek kad sačuvaš.') && change(DEFAULT_MENU)}
          className={button.secondary}
        >
          <RotateCcw className="w-4 h-4" /> Vrati početni meni
        </button>
      </div>

      <div className="fixed bottom-0 inset-x-0 lg:left-56 z-30 bg-white border-t border-gray-200 px-4 lg:px-8 py-3 flex items-center gap-2">
        <span className={`text-sm mr-auto ${dirty ? 'text-amber-700' : 'text-gray-500'}`}>{dirty ? 'Nije sačuvano' : 'Sve je sačuvano'}</span>
        <button type="button" onClick={save} disabled={busy || !dirty} className={button.primary}>{busy ? 'Čuvam…' : 'Sačuvaj meni'}</button>
      </div>
    </div>
  );
}
