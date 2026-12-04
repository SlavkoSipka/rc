import { Plus, Trash2 } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { normalizeCode } from '../../lib/coupon';
import { Badge, Card, Field, Notice, PageHeader, button, inputClass } from '../components/ui';

interface Coupon {
  code: string;
  percent: number;
  active: boolean;
  ends_on: string | null;
  max_uses: number | null;
  note: string | null;
  created_at: string;
}

const MISSING_TABLE = 'Tabela za kupone ne postoji: pokreni SQL iz migracije 20261205120000_coupons.sql';

const explain = (message: string) =>
  /coupons|schema cache|does not exist/i.test(message) && /relation|schema cache|find the table/i.test(message) ? MISSING_TABLE : message;

const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Belgrade' });

function statusOf(c: Coupon, uses: number): { label: string; color: 'green' | 'gray' | 'amber' } {
  if (!c.active) return { label: 'Isključen', color: 'gray' };
  if (c.ends_on && c.ends_on < today()) return { label: 'Istekao', color: 'amber' };
  if (c.max_uses != null && uses >= c.max_uses) return { label: 'Potrošen', color: 'amber' };
  return { label: 'Radi', color: 'green' };
}

const EMPTY = { code: '', percent: '10', ends_on: '', max_uses: '', note: '' };

export function AdminCouponsPage() {
  const [coupons, setCoupons] = useState<Coupon[] | null>(null);
  const [uses, setUses] = useState<Record<string, number>>({});
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const [list, used] = await Promise.all([
      supabase.from('coupons').select('*').order('created_at', { ascending: false }),
      supabase.from('coupon_uses').select('code')
    ]);
    if (list.error) throw new Error(explain(list.error.message));
    const counts: Record<string, number> = {};
    for (const u of used.data ?? []) counts[u.code] = (counts[u.code] ?? 0) + 1;
    setCoupons(list.data as Coupon[]);
    setUses(counts);
  };

  useEffect(() => {
    load().catch((e: Error) => {
      setError(e.message);
      setCoupons([]);
    });
  }, []);

  const set = (key: keyof typeof EMPTY) => (e: { target: { value: string } }) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    setError(null);
    setMessage(null);
  };

  const add = async (e: FormEvent) => {
    e.preventDefault();
    const code = normalizeCode(form.code);
    const percent = Number(form.percent);
    const maxUses = form.max_uses.trim() ? Number(form.max_uses) : null;
    if (!/^[A-Z0-9_-]{2,40}$/.test(code)) return setError('Kod: 2 do 40 znakova, samo slova bez kvačica, brojevi, - i _ (npr. SUMMER10).');
    if (!Number.isInteger(percent) || percent < 1 || percent > 90) return setError('Popust mora biti ceo broj od 1 do 90 %.');
    if (maxUses != null && (!Number.isInteger(maxUses) || maxUses < 1)) return setError('Broj korišćenja mora biti ceo broj, 1 ili više (ili ostavi prazno).');
    if (coupons?.some((c) => c.code === code)) return setError(`Kod ${code} već postoji.`);
    setBusy(true);
    const { error: insertError } = await supabase.from('coupons').insert({
      code, percent, ends_on: form.ends_on || null, max_uses: maxUses, note: form.note.trim() || null
    });
    setBusy(false);
    if (insertError) return setError(explain(insertError.message));
    setForm(EMPTY);
    setMessage(`Kod ${code} (-${percent}%) je napravljen i odmah radi na sajtu.`);
    await load().catch((err: Error) => setError(err.message));
  };

  const update = async (code: string, changes: Partial<Coupon>) => {
    setError(null);
    setMessage(null);
    const { error: updateError } = await supabase.from('coupons').update(changes).eq('code', code);
    if (updateError) return setError(explain(updateError.message));
    setCoupons((list) => list && list.map((c) => (c.code === code ? { ...c, ...changes } : c)));
  };

  const remove = async (c: Coupon) => {
    const used = uses[c.code] ?? 0;
    const text = used
      ? `Obrisati kod ${c.code}? Korišćen je ${used}x, i taj spisak se briše. Ako hoćeš samo da ne radi, klikni „Isključi“.`
      : `Obrisati kod ${c.code}?`;
    if (!window.confirm(text)) return;
    const { error: deleteError } = await supabase.from('coupons').delete().eq('code', c.code);
    if (deleteError) return setError(explain(deleteError.message));
    setCoupons((list) => list && list.filter((x) => x.code !== c.code));
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <PageHeader
        title="Kupon kodovi"
        text="Kupac upiše kod na checkoutu i dobije popust u procentima na proizvode. Poštarina se ne smanjuje. Važi i za proizvode koji su već na popustu."
      />

      {error && <Notice kind="error">{error}</Notice>}
      {message && <Notice kind="ok">{message}</Notice>}

      <Card title="Novi kod">
        <form onSubmit={add} className="space-y-4">
          <div className="grid sm:grid-cols-[2fr_1fr] gap-4">
            <Field label="Kod" hint="Kupac ga kuca, velika i mala slova su ista.">
              <input value={form.code} onChange={set('code')} placeholder="npr. SUMMER10" className={`${inputClass} uppercase font-mono`} />
            </Field>
            <Field label="Popust %">
              <input type="number" min={1} max={90} value={form.percent} onChange={set('percent')} className={inputClass} />
            </Field>
          </div>
          <div className="grid sm:grid-cols-3 gap-4">
            <Field label="Važi do (nije obavezno)" hint="Uključujući taj dan.">
              <input type="date" value={form.ends_on} onChange={set('ends_on')} className={inputClass} />
            </Field>
            <Field label="Najviše korišćenja (nije obavezno)" hint="Prazno = neograničeno.">
              <input type="number" min={1} value={form.max_uses} onChange={set('max_uses')} placeholder="∞" className={inputClass} />
            </Field>
            <Field label="Beleška (vidiš samo ti)">
              <input value={form.note} onChange={set('note')} placeholder="npr. Instagram akcija" className={inputClass} />
            </Field>
          </div>
          <button type="submit" disabled={busy} className={button.primary}>
            <Plus className="w-4 h-4" /> {busy ? 'Pravim…' : 'Napravi kod'}
          </button>
        </form>
      </Card>

      {coupons === null ? (
        <p className="text-gray-500">Učitavanje…</p>
      ) : coupons.length === 0 ? (
        !error && <p className="text-gray-500 text-center py-6">Još nema kodova.</p>
      ) : (
        <div className="admin-card divide-y divide-gray-100">
          {coupons.map((c) => {
            const used = uses[c.code] ?? 0;
            const status = statusOf(c, used);
            return (
              <div key={c.code} className="p-4 flex flex-wrap items-center gap-x-6 gap-y-3">
                <div className="flex-1 min-w-[12rem]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-lg">{c.code}</span>
                    <Badge color="blue">-{c.percent}%</Badge>
                    <Badge color={status.color}>{status.label}</Badge>
                  </div>
                  <p className="text-sm text-gray-500 mt-1">
                    Korišćen {used}x{c.max_uses != null && ` od ${c.max_uses}`}
                    {c.ends_on && ` · važi do ${new Date(c.ends_on + 'T12:00').toLocaleDateString('sr-Latn-RS')}`}
                    {c.note && ` · ${c.note}`}
                  </p>
                </div>
                <div className="flex flex-wrap items-end gap-2">
                  <label className="w-20">
                    <span className="block text-xs text-gray-500 mb-0.5">Popust %</span>
                    <input
                      type="number" min={1} max={90} defaultValue={c.percent} className={inputClass}
                      onBlur={(e) => {
                        const v = Number(e.target.value);
                        if (v === c.percent) return;
                        if (!Number.isInteger(v) || v < 1 || v > 90) {
                          e.target.value = String(c.percent);
                          return setError('Popust mora biti ceo broj od 1 do 90 %.');
                        }
                        update(c.code, { percent: v });
                      }}
                    />
                  </label>
                  <label className="w-40">
                    <span className="block text-xs text-gray-500 mb-0.5">Važi do</span>
                    <input
                      type="date" value={c.ends_on ?? ''} className={inputClass}
                      onChange={(e) => update(c.code, { ends_on: e.target.value || null })}
                    />
                  </label>
                  <button type="button" onClick={() => update(c.code, { active: !c.active })} className={button.secondary}>
                    {c.active ? 'Isključi' : 'Uključi'}
                  </button>
                  <button type="button" onClick={() => remove(c)} className={button.danger} aria-label={`Obriši ${c.code}`} title="Obriši">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
