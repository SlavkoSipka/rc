import { ReactNode, useEffect, useState } from 'react';
import { useCatalog } from '../../lib/catalog';
import { AnnouncementCard } from '../../components/AnnouncementPopup';
import {
  Announcement, EMPTY_ANNOUNCEMENT, fetchAnnouncement, isAnnouncementLive, saveAnnouncement
} from '../../lib/announcement';

const inputClass = 'w-full border rounded px-2 py-1.5 text-sm';
const MAX_SIDE = 900;

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="block text-sm font-medium text-gray-700 mb-1">{label}</span>
      {children}
      {hint && <span className="block text-xs text-gray-500 mt-1">{hint}</span>}
    </label>
  );
}

// Shrinks the picture so it can be saved with the announcement (a few dozen KB)
function resizeImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, MAX_SIDE / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      const webp = canvas.toDataURL('image/webp', 0.82);
      resolve(webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Slika ne može da se učita'));
    };
    img.src = url;
  });
}

export function AdminAnnouncementPage() {
  const { visible: siteProducts } = useCatalog();
  const [saved, setSaved] = useState<Announcement | null>(null);
  const [draft, setDraft] = useState<Announcement>(EMPTY_ANNOUNCEMENT);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  const [baseline, setBaseline] = useState('');

  useEffect(() => {
    fetchAnnouncement()
      .then((a) => {
        if (!a) throw new Error('Tabela za najavu ne postoji: pokreni migraciju 20261129120000_site_announcement.sql');
        const value = { ...EMPTY_ANNOUNCEMENT, ...a, title: a.title || EMPTY_ANNOUNCEMENT.title, link_label: a.link_label || EMPTY_ANNOUNCEMENT.link_label };
        setSaved(a);
        setDraft(value);
        setBaseline(JSON.stringify(value));
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const set = <K extends keyof Announcement>(key: K, value: Announcement[K]) => {
    setDraft((d) => ({ ...d, [key]: value }));
    setMessage(null);
  };

  const linkedProduct = siteProducts.find((p) => draft.link === `/product/${p.id}`);

  const pickProduct = (id: string) => {
    const product = siteProducts.find((p) => p.id === id);
    if (!product) {
      set('link', '');
      return;
    }
    setDraft((d) => ({
      ...d,
      link: `/product/${product.id}`,
      image: d.image || product.image,
      title: d.title && d.title !== EMPTY_ANNOUNCEMENT.title ? d.title : product.title
    }));
    setMessage(null);
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      set('image', await resizeImage(file));
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const save = async (next: Announcement = draft) => {
    setSaving(true);
    setError(null);
    try {
      await saveAnnouncement(next);
      const fresh = await fetchAnnouncement();
      setSaved(fresh);
      setDraft(next);
      setBaseline(JSON.stringify(next));
      setMessage(next.active ? 'Sačuvano. Najava je uključena na sajtu.' : 'Sačuvano. Najava je isključena.');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p className="text-gray-500">Učitavanje…</p>;

  const live = isAnnouncementLive(saved);
  const changed = JSON.stringify(draft) !== baseline;

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold mb-1">Najava proizvoda</h1>
      <p className="text-sm text-gray-600 mb-4">
        Pop-up koji se kupcu pojavi kad otvori sajt, stoji par sekundi i sam nestane. Svaki kupac ga vidi
        jednom po poseti; kad promeniš i sačuvaš najavu, svi je vide ponovo.
      </p>

      <div className={`mb-4 px-3 py-2 rounded text-sm font-medium ${live ? 'bg-green-100 text-green-800' : 'bg-gray-200 text-gray-700'}`}>
        {live ? '● Najava se trenutno prikazuje na sajtu' : '○ Najava se trenutno ne prikazuje'}
      </div>

      {error && <p className="mb-4 px-3 py-2 rounded bg-red-100 text-red-800 text-sm">{error}</p>}
      {message && <p className="mb-4 px-3 py-2 rounded bg-green-100 text-green-800 text-sm">{message}</p>}

      <div className="admin-card p-5 space-y-4">
        <label className="flex items-center gap-2 font-medium">
          <input type="checkbox" className="w-4 h-4" checked={draft.active} onChange={(e) => set('active', e.target.checked)} />
          Uključi najavu na sajtu
        </label>

        <Field label="Naslov" hint="Iznad naslova uvek piše oznaka „Coming soon“.">
          <input className={inputClass} value={draft.title} onChange={(e) => set('title', e.target.value)} />
        </Field>

        <Field label="Tekst" hint="Kratko, engleski (sajt je na engleskom). Može više redova.">
          <textarea className={inputClass} rows={3} value={draft.message} onChange={(e) => set('message', e.target.value)} />
        </Field>

        <div>
          <span className="block text-sm font-medium text-gray-700 mb-1">Slika</span>
          <div className="flex items-start gap-3">
            {draft.image ? (
              <img src={draft.image} alt="" className="w-28 h-28 shrink-0 object-contain bg-gray-100 rounded border" />
            ) : (
              <div className="w-28 h-28 shrink-0 flex items-center justify-center bg-gray-100 rounded border text-xs text-gray-400">nema slike</div>
            )}
            <div className="space-y-2 text-sm min-w-0 flex-1">
              <input type="file" accept="image/*" onChange={(e) => onFile(e.target.files?.[0])} className="w-full max-w-full text-sm file:mr-2 file:px-3 file:py-1.5 file:rounded-lg file:border file:border-gray-300 file:bg-white file:text-sm" />
              {draft.image && (
                <button type="button" className="block text-red-600 hover:underline" onClick={() => set('image', '')}>Ukloni sliku</button>
              )}
              <p className="text-xs text-gray-500">Slika se sama smanji pre čuvanja.</p>
            </div>
          </div>
        </div>

        <Field label="Proizvod na sajtu (nije obavezno)" hint="Ako je proizvod već na sajtu, dugme vodi na njega. Ako još nije, ostavi prazno.">
          <select className={inputClass} value={linkedProduct?.id ?? ''} onChange={(e) => pickProduct(e.target.value)}>
            <option value="">— bez dugmeta / svoj link —</option>
            {siteProducts.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
          </select>
        </Field>

        {!linkedProduct && (
          <Field label="Svoj link (nije obavezno)" hint="Npr. https://www.instagram.com/... ili /outlet. Prazno = bez dugmeta.">
            <input className={inputClass} value={draft.link} onChange={(e) => set('link', e.target.value.trim())} />
          </Field>
        )}

        {draft.link && (
          <Field label="Tekst na dugmetu">
            <input className={inputClass} value={draft.link_label} onChange={(e) => set('link_label', e.target.value)} />
          </Field>
        )}

        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Koliko sekundi stoji">
            <input
              type="number" min={2} max={60} className={inputClass} value={draft.seconds}
              onChange={(e) => set('seconds', Math.min(60, Math.max(2, Number(e.target.value) || 6)))}
            />
          </Field>
          <Field label="Prikazuj do (nije obavezno)" hint="Posle tog dana se sama isključi.">
            <input type="date" className={inputClass} value={draft.ends_at ?? ''} onChange={(e) => set('ends_at', e.target.value || null)} />
          </Field>
        </div>

        <div className="flex flex-wrap gap-2 pt-2">
          <button
            type="button"
            onClick={() => setPreview(true)}
            className="px-4 py-2 rounded-lg border border-gray-300 hover:bg-gray-50 text-sm font-medium"
          >
            Pregled
          </button>
          <button
            type="button"
            disabled={saving || !changed}
            onClick={() => save()}
            className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-medium"
          >
            {saving ? 'Čuvam…' : 'Sačuvaj'}
          </button>
          {saved?.active && (
            <button
              type="button"
              disabled={saving}
              onClick={() => save({ ...draft, active: false })}
              className="px-4 py-2 rounded-lg border border-red-300 text-red-700 hover:bg-red-50 text-sm font-medium"
            >
              Isključi odmah
            </button>
          )}
        </div>
      </div>

      {preview && <AnnouncementCard announcement={draft} onClose={() => setPreview(false)} />}
    </div>
  );
}
