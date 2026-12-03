import { ArrowLeft, ArrowRight, Copy, Eye, ExternalLink, ImagePlus, Star, Trash2, X } from 'lucide-react';
import { DragEvent, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ProductGallery } from '../../components/Product/ProductGallery';
import { ProductInfo } from '../../components/Product/ProductInfo';
import { percentOff } from '../../hooks/useOldPrices';
import { Section, dataById, getCatalog, loadCatalog } from '../../lib/catalog';
import { ProductRow, deleteProduct, fetchProductRows, saveProduct, uploadProductImage } from '../adminData';
import { NumberField } from '../components/NumberField';
import { Badge, Card, Field, Notice, button, inputClass } from '../components/ui';
import { EMPTY_DRAFT, ProductDraft, draftOf, draftProblems, pageChanges, productChanges, slugFor } from '../productRules';

const SECTIONS: [Section, string, string][] = [
  ['shop', 'Prodavnica', 'Na naslovnoj i u pretrazi'],
  ['defect', 'Outlet: sa greškom', 'Products with Minor Defects'],
  ['used', 'Outlet: polovno i novo', 'Used & New Products'],
  ['hidden', 'Sakriveno', 'Kupci ga ne vide']
];

const COLORS = ['Silver', 'Blue', 'Dark Blue', 'Black', 'Red', 'Gold', 'Brass', 'White', 'Orange'];

function ImagesEditor({ images, onChange, onError, onBusy }: {
  images: string[];
  onChange: (change: (images: string[]) => string[]) => void;
  onError: (text: string | null) => void;
  onBusy: (busy: boolean) => void;
}) {
  const [uploading, setUploading] = useState(0);
  const [dragOver, setDragOver] = useState(false);

  const upload = async (files: File[]) => {
    if (files.length === 0) return;
    onError(null);
    onBusy(true);
    setUploading(files.length);
    // One by one, so the pictures stay in the order they were chosen
    for (const file of files) {
      try {
        const url = await uploadProductImage(file);
        onChange((list) => [...list, url]);
      } catch (e) {
        onError((e as Error).message);
      }
      setUploading((n) => n - 1);
    }
    onBusy(false);
  };

  const move = (from: number, to: number) =>
    onChange((list) => {
      const next = [...list];
      next.splice(to, 0, ...next.splice(from, 1));
      return next;
    });

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    if (uploading === 0) void upload([...e.dataTransfer.files].filter((f) => f.type.startsWith('image/')));
  };

  const tool = 'p-1.5 rounded-md bg-white/95 text-gray-700 shadow hover:bg-white disabled:opacity-40';

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
      {images.map((image, i) => (
        <div key={`${i}-${image}`} className="relative aspect-square rounded-xl overflow-hidden border border-gray-200 bg-gray-100">
          <img src={image} alt={`Slika ${i + 1}`} className="w-full h-full object-cover" />
          {i === 0 && <span className="absolute top-2 left-2"><Badge color="blue">Glavna</Badge></span>}
          <button type="button" onClick={() => onChange((list) => list.filter((_, j) => j !== i))} aria-label={`Ukloni sliku ${i + 1}`} title="Ukloni" className={`${tool} absolute top-2 right-2 text-red-600`}>
            <X className="w-4 h-4" />
          </button>
          <div className="absolute bottom-2 inset-x-2 flex justify-between">
            <button type="button" disabled={i === 0} onClick={() => move(i, i - 1)} aria-label="Pomeri levo" title="Pomeri levo" className={tool}><ArrowLeft className="w-4 h-4" /></button>
            <button type="button" disabled={i === 0} onClick={() => move(i, 0)} aria-label="Postavi za glavnu" title="Postavi za glavnu" className={tool}><Star className="w-4 h-4" /></button>
            <button type="button" disabled={i === images.length - 1} onClick={() => move(i, i + 1)} aria-label="Pomeri desno" title="Pomeri desno" className={tool}><ArrowRight className="w-4 h-4" /></button>
          </div>
        </div>
      ))}
      <label
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        className={`aspect-square rounded-xl border-2 border-dashed grid place-items-center text-center p-3 cursor-pointer transition-colors focus-within:border-blue-500 ${dragOver ? 'border-blue-500 bg-blue-50' : 'border-gray-300 hover:border-blue-400 hover:bg-gray-50'}`}
      >
        <span className="text-sm text-gray-500">
          <ImagePlus className="w-7 h-7 mx-auto mb-1 text-gray-400" />
          {uploading > 0 ? `Otpremam… još ${uploading}` : 'Dodaj slike ili ih prevuci ovde'}
        </span>
        <input
          type="file"
          accept="image/*"
          multiple
          disabled={uploading > 0}
          className="sr-only"
          onChange={(e) => {
            const files = [...(e.target.files ?? [])];
            e.target.value = '';
            void upload(files);
          }}
        />
      </label>
    </div>
  );
}

function Preview({ draft, onClose }: { draft: ProductDraft; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 !mt-0 z-[60] bg-black/50 p-4 overflow-y-auto" role="dialog" aria-modal="true" aria-label="Pregled proizvoda" onClick={onClose}>
      <div className="max-w-5xl mx-auto bg-white rounded-xl p-6 md:p-8" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <p className="text-sm text-gray-500">Ovako će kupac videti proizvod</p>
          <button onClick={onClose} aria-label="Zatvori pregled" className="p-2 rounded-full hover:bg-gray-100"><X className="w-5 h-5" /></button>
        </div>
        <div className="grid md:grid-cols-2 gap-8">
          {draft.images.length > 0
            ? <ProductGallery images={draft.images} title={draft.title} />
            : <div className="aspect-square rounded-lg bg-gray-100 grid place-items-center text-gray-400">Nema slike</div>}
          <ProductInfo
            title={draft.title || 'Bez naziva'}
            price={draft.price ?? 0}
            oldPrice={draft.old_price ?? undefined}
            color={draft.color || undefined}
            description={draft.description || undefined}
            condition={draft.condition || undefined}
            shipping={draft.shipping || undefined}
            location={draft.location || undefined}
            stock={draft.stock ?? 0}
          />
        </div>
      </div>
    </div>
  );
}

export function AdminProductEditorPage() {
  const { productId } = useParams();
  const [params] = useSearchParams();
  const copyOf = params.get('from');
  // Another product (or a copy) starts with a fresh form
  return <Editor key={`${productId ?? 'new'}|${copyOf ?? ''}`} productId={productId} copyOf={copyOf} />;
}

function Editor({ productId, copyOf }: { productId?: string; copyOf: string | null }) {
  const isNew = !productId;
  const navigate = useNavigate();
  const [rows, setRows] = useState<ProductRow[] | null>(null);
  const [before, setBefore] = useState<ProductDraft | null>(null); // as it was loaded or last saved
  const [draft, setDraft] = useState<ProductDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchProductRows(), loadCatalog()])
      .then(([list, catalog]) => {
        if (cancelled) return;
        const source = list.find((r) => r.id === (productId ?? copyOf));
        if (!source && (productId || copyOf)) throw new Error('Taj proizvod ne postoji u bazi.');
        let value = EMPTY_DRAFT;
        if (source) {
          value = draftOf(source, catalog.byId[source.id]);
          // A copy keeps the texts, but gets its own codes and is not on discount
          if (isNew) {
            value = {
              ...value, merchant_product_id: '', manufacturer_product_id: '', standard_product_id: '',
              old_price: null, stock: 1, is_new: true
            };
          }
        }
        setRows(list);
        setBefore(value);
        setDraft(value);
      })
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => { cancelled = true; };
  }, [productId, copyOf, isNew]);

  const dirty = Boolean(draft && before && JSON.stringify(draft) !== JSON.stringify(before));

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const materials = useMemo(
    () => [...new Set((rows ?? []).map((r) => r.material).filter((m): m is string => Boolean(m)))].sort(),
    [rows]
  );

  if (!draft || !before || !rows) {
    return error ? <Notice kind="error">{error}</Notice> : <p className="text-gray-500">Učitavanje…</p>;
  }

  const set = (changes: Partial<ProductDraft>) => {
    setDraft((d) => d && { ...d, ...changes });
    setMessage(null);
  };

  const leave = (to: string) => {
    if (!dirty || window.confirm('Imaš izmene koje nisu sačuvane. Izaći bez čuvanja?')) navigate(to);
  };

  const save = async () => {
    setError(null);
    setMessage(null);
    const found = draftProblems(draft, isNew);
    setProblems(found);
    if (found.length > 0) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const id = productId ?? slugFor(draft.title, (slug) => rows.some((r) => r.id === slug) || Boolean(getCatalog().byId[slug]));
    setBusy(true);
    try {
      const code = await saveProduct(id, isNew, productChanges(draft, isNew ? null : before), pageChanges(draft, dataById[id]));
      await loadCatalog(true);
      if (isNew) {
        navigate(`/admin/products/${encodeURIComponent(id)}`, { replace: true, state: { created: code } });
      } else {
        setBefore(draft);
        setMessage(draft.section === 'hidden' ? 'Sačuvano. Proizvod je sakriven od kupaca.' : 'Sačuvano. Izmene su na sajtu.');
      }
    } catch (e) {
      setError((e as Error).message);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!productId || !window.confirm(`Obrisati „${before.title}“?\n\nBriše se zauvek, ne može da se vrati.`)) return;
    setError(null);
    try {
      await deleteProduct(productId);
      await loadCatalog(true);
      navigate('/admin/products');
    } catch (e) {
      setError((e as Error).message);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const off = percentOff(draft.old_price ?? undefined, draft.price);
  const paragraphs = draft.description.trim() ? draft.description.trim().split(/\n\s*\n/).length : 0;

  return (
    <div className="space-y-5 pb-24">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <button onClick={() => leave('/admin/products')} className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-900 mb-1">
            <ArrowLeft className="w-4 h-4" /> Svi proizvodi
          </button>
          <h1 className="text-2xl font-bold">{isNew ? 'Novi proizvod' : before.title}</h1>
          {isNew
            ? <p className="text-sm text-gray-500 mt-1">{copyOf ? 'Kopija: promeni naziv, slike i sve što je drugačije. Šifre se dodeljuju same.' : 'Šifre (CRC i CRCP) se dodeljuju same kad sačuvaš.'}</p>
            : <p className="text-sm text-gray-500 mt-1 font-mono">{before.merchant_product_id}</p>}
        </div>
        {!isNew && (
          <div className="flex flex-wrap gap-2">
            {before.section !== 'hidden' && (
              <a href={`/product/${encodeURIComponent(productId)}`} target="_blank" rel="noopener noreferrer" className={button.secondary}>
                <ExternalLink className="w-4 h-4" /> Vidi na sajtu
              </a>
            )}
            <button onClick={() => leave(`/admin/products/new?from=${encodeURIComponent(productId)}`)} className={button.secondary}>
              <Copy className="w-4 h-4" /> Napravi kopiju
            </button>
            {!dataById[productId] && (
              <button onClick={remove} className={button.danger}><Trash2 className="w-4 h-4" /> Obriši</button>
            )}
          </div>
        )}
      </div>

      {error && <Notice kind="error">{error}</Notice>}
      {problems.length > 0 && (
        <div role="alert" className="px-4 py-3 rounded-lg text-sm bg-red-50 text-red-800 border border-red-200">
          <p className="font-medium">Nije sačuvano:</p>
          <ul className="list-disc pl-5">{problems.map((p) => <li key={p}>{p}</li>)}</ul>
        </div>
      )}
      <CreatedNotice isNew={isNew} dirty={dirty} />
      {message && <Notice kind="ok">{message}</Notice>}

      <div className="grid lg:grid-cols-[minmax(0,1fr)_20rem] gap-5 items-start">
        <div className="space-y-5 min-w-0">
          <Card title="Slike" text="Prva slika je glavna. Velike slike se same smanje.">
            <ImagesEditor
              images={draft.images}
              onChange={(change) => {
                setDraft((d) => d && { ...d, images: change(d.images) });
                setMessage(null);
              }}
              onError={setError}
              onBusy={setUploading}
            />
          </Card>

          <Card title="Naziv i opis" text="Piši na engleskom, kao i ostatak sajta.">
            <Field label="Naziv" hint={`${draft.title.length} znakova. Prva reč je marka (Tamiya, Yokomo…).`}>
              <input value={draft.title} onChange={(e) => set({ title: e.target.value })} className={inputClass} placeholder="Tamiya TT-02 Aluminium Blue Upper Deck" />
            </Field>
            <Field label="Opis" hint={`Prazan red pravi novi pasus. Sada: ${paragraphs} pasusa.`}>
              <textarea value={draft.description} onChange={(e) => set({ description: e.target.value })} rows={14} className={`${inputClass} leading-relaxed`} />
            </Field>
            <Field label="Boja" hint="Izaberi iz liste ili upiši svoju. Može prazno.">
              <input value={draft.color} onChange={(e) => set({ color: e.target.value })} list="product-colors" className={inputClass} />
              <datalist id="product-colors">{COLORS.map((c) => <option key={c} value={c} />)}</datalist>
            </Field>
            <div className="grid sm:grid-cols-3 gap-3">
              <Field label="Stanje robe">
                <input value={draft.condition} onChange={(e) => set({ condition: e.target.value })} placeholder="New" className={inputClass} />
              </Field>
              <Field label="Tekst za dostavu">
                <input value={draft.shipping} onChange={(e) => set({ shipping: e.target.value })} placeholder="Standard International Shipping" className={inputClass} />
              </Field>
              <Field label="Šalje se iz">
                <input value={draft.location} onChange={(e) => set({ location: e.target.value })} placeholder="Serbia" className={inputClass} />
              </Field>
            </div>
            <p className="text-xs text-gray-500">Ako poslednja tri polja ostaviš prazna, na sajtu piše sivi tekst iz polja.</p>
          </Card>

          <Card title="Faktura i carina" text="Ovo kupac ne vidi. Ide na izvoznu fakturu i nalepnice.">
            <Field label="Opis na fakturi (EN - SR)">
              <input value={draft.invoice_description} onChange={(e) => set({ invoice_description: e.target.value })} placeholder="Bearing holder - Nosač ležaja" className={inputClass} />
            </Field>
            <div className="grid sm:grid-cols-2 gap-3">
              <Field label="Materijal">
                <input value={draft.material} onChange={(e) => set({ material: e.target.value })} list="product-materials" placeholder="Aluminium 6082, anodized" className={inputClass} />
                <datalist id="product-materials">{materials.map((m) => <option key={m} value={m} />)}</datalist>
              </Field>
              <Field label="Neto težina po komadu (kg)" hint={draft.net_weight_kg != null ? `= ${Math.round(draft.net_weight_kg * 10000) / 10} g` : 'Npr. 0,039 je 39 grama'}>
                <NumberField value={draft.net_weight_kg} onChange={(v) => set({ net_weight_kg: v })} className={inputClass} />
              </Field>
              <Field label="Komada u pakovanju">
                <NumberField value={draft.pieces_per_unit} onChange={(v) => set({ pieces_per_unit: v })} className={inputClass} />
              </Field>
              <Field label="Zemlja porekla">
                <input value={draft.country_of_origin} onChange={(e) => set({ country_of_origin: e.target.value })} className={inputClass} />
              </Field>
              <Field label="HS kod">
                <input value={draft.hs_code} onChange={(e) => set({ hs_code: e.target.value })} className={inputClass} />
              </Field>
              <Field label="EAN / GTIN (barkod)" hint="Samo ako ga proizvod ima.">
                <input value={draft.standard_product_id} onChange={(e) => set({ standard_product_id: e.target.value })} placeholder="nema" className={`${inputClass} font-mono`} />
              </Field>
              <Field label="M-PID (naša šifra)">
                <input value={draft.merchant_product_id} onChange={(e) => set({ merchant_product_id: e.target.value })} placeholder={isNew ? 'dodeljuje se sama' : ''} className={`${inputClass} font-mono`} />
              </Field>
              <Field label="NS-PID (šifra proizvođača)">
                <input value={draft.manufacturer_product_id} onChange={(e) => set({ manufacturer_product_id: e.target.value })} placeholder={isNew ? 'dodeljuje se sama' : ''} className={`${inputClass} font-mono`} />
              </Field>
            </div>
          </Card>
        </div>

        <div className="space-y-5 lg:sticky lg:top-6">
          <Card title="Cena i stanje">
            <Field label="Cena € (plaća kupac)">
              <NumberField value={draft.price} onChange={(v) => set({ price: v })} className={`${inputClass} text-lg font-semibold`} />
            </Field>
            <Field
              label="Stara cena € (za popust)"
              hint={off > 0 ? `Na popustu: -${off}%. Vidi se na naslovnoj.` : 'Prazno = nema popusta.'}
            >
              <NumberField value={draft.old_price} onChange={(v) => set({ old_price: v })} className={inputClass} />
            </Field>
            <Field label="Komada na stanju">
              <NumberField value={draft.stock} onChange={(v) => set({ stock: v })} className={inputClass} />
            </Field>
          </Card>

          <Card title="Gde se prikazuje">
            <div className="space-y-2">
              {SECTIONS.map(([value, label, text]) => (
                <label key={value} className={`flex gap-3 p-3 rounded-lg border cursor-pointer ${draft.section === value ? 'border-blue-500 bg-blue-50' : 'border-gray-200 hover:bg-gray-50'}`}>
                  <input type="radio" name="section" checked={draft.section === value} onChange={() => set({ section: value })} className="mt-0.5" />
                  <span>
                    <span className="block text-sm font-medium">{label}</span>
                    <span className="block text-xs text-gray-500">{text}</span>
                  </span>
                </label>
              ))}
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={draft.is_new} onChange={(e) => set({ is_new: e.target.checked })} />
              Prikaži u „New Products“
            </label>
            {draft.is_new && draft.section !== 'shop' && <p className="text-xs text-gray-500">„New Products“ prikazuje samo proizvode iz prodavnice.</p>}
          </Card>
        </div>
      </div>

      <div className="fixed bottom-0 inset-x-0 lg:left-56 z-30 bg-white border-t border-gray-200 px-4 lg:px-8 py-3 flex items-center gap-2">
        <span className={`text-sm mr-auto ${dirty ? 'text-amber-700' : 'text-gray-500'}`}>
          {uploading ? 'Slike se otpremaju…' : dirty ? 'Nije sačuvano' : isNew ? '' : 'Sve je sačuvano'}
        </span>
        <button onClick={() => setPreview(true)} className={button.secondary}><Eye className="w-4 h-4" /> Pregled</button>
        <button onClick={save} disabled={busy || uploading || (!isNew && !dirty)} className={button.primary}>
          {busy ? 'Čuvam…' : isNew ? (draft.section === 'hidden' ? 'Sačuvaj sakriveno' : 'Objavi proizvod') : 'Sačuvaj'}
        </button>
      </div>

      {preview && <Preview draft={draft} onClose={() => setPreview(false)} />}
    </div>
  );
}

// Shown right after a new product was saved (its code comes along with the navigation)
function CreatedNotice({ isNew, dirty }: { isNew: boolean; dirty: boolean }) {
  const code = (useLocation().state as { created?: string } | null)?.created;
  if (isNew || dirty || !code) return null;
  return (
    <Notice kind="ok">
      Proizvod je dodat. Šifra: <strong>{code}</strong>. <Link to="/admin/products/new" className="underline">Dodaj još jedan</Link>
    </Notice>
  );
}
