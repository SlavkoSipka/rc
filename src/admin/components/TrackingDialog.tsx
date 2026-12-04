import { FormEvent, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { AdminOrder } from '../adminData';
import { CARRIERS, Carrier, TrackingFields, cleanTracking, sendTrackingEmail } from '../tracking';
import { button, inputClass } from './ui';

type Order = AdminOrder & TrackingFields;

interface Props {
  order: Order;
  onClose: () => void;
  onSent: (changes: Partial<Order>) => void;
}

const isCarrier = (v: unknown): v is Carrier => v === 'posta' || v === 'fedex';

export function TrackingDialog({ order, onClose, onSent }: Props) {
  const [carrier, setCarrier] = useState<Carrier>(isCarrier(order.tracking_carrier) ? order.tracking_carrier : 'posta');
  const [number, setNumber] = useState(order.tracking_number ?? '');
  const [email, setEmail] = useState(order.payer_email ?? '');
  const [archive, setArchive] = useState(!order.archived);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const first = useRef<HTMLInputElement>(null);

  useEffect(() => {
    first.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  const clean = cleanTracking(number);
  const name = [order.first_name, order.last_name].filter(Boolean).join(' ') || order.payer_name || 'kupac';

  const send = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (clean.length < 5) return setError('Upiši broj za praćenje.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError('Upiši ispravan email kupca.');
    if (order.tracking_sent_at && !window.confirm('Ovoj porudžbini je mail već poslat. Poslati ponovo?')) return;
    setBusy(true);
    try {
      const changes = await sendTrackingEmail(order, { email: email.trim(), carrier, number: clean, archive });
      onSent(changes);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <form onSubmit={send} role="dialog" aria-modal="true" aria-labelledby="tracking-title" className="bg-white rounded-xl shadow-xl w-full max-w-md p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="tracking-title" className="text-lg font-semibold">Paket poslat: obavesti kupca</h2>
            <p className="text-sm text-gray-500">{name} · {order.country}</p>
          </div>
          <button type="button" onClick={onClose} disabled={busy} aria-label="Zatvori" className="p-1 text-gray-400 hover:text-gray-700"><X className="w-5 h-5" /></button>
        </div>

        <div>
          <span className="block text-sm font-medium text-gray-700 mb-1">Prevoznik</span>
          <div className="grid grid-cols-2 gap-2">
            {(Object.keys(CARRIERS) as Carrier[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setCarrier(key)}
                aria-pressed={carrier === key}
                className={`px-3 py-2 rounded-lg border text-sm font-medium ${carrier === key ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'}`}
              >
                {CARRIERS[key].label}
              </button>
            ))}
          </div>
        </div>

        <label className="block">
          <span className="block text-sm font-medium text-gray-700 mb-1">Broj za praćenje</span>
          <input ref={first} value={number} onChange={(e) => setNumber(e.target.value)} placeholder="npr. RR123456789RS" className={`${inputClass} font-mono uppercase`} />
          {clean.length >= 5 && (
            <a href={CARRIERS[carrier].url(clean)} target="_blank" rel="noreferrer" className="inline-block mt-1 text-xs text-blue-600 hover:underline">
              Proveri link koji dobija kupac ↗
            </a>
          )}
        </label>

        <label className="block">
          <span className="block text-sm font-medium text-gray-700 mb-1">Email kupca</span>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
          <span className="block text-xs text-gray-500 mt-1">Email sa kojim je platio u PayPal-u.</span>
        </label>

        {!order.archived && (
          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={archive} onChange={(e) => setArchive(e.target.checked)} />
            Posle slanja prebaci porudžbinu u „Završene“
          </label>
        )}

        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} disabled={busy} className={button.secondary}>Otkaži</button>
          <button type="submit" disabled={busy} className={button.primary}>{busy ? 'Šaljem…' : 'Pošalji kupcu'}</button>
        </div>
      </form>
    </div>
  );
}
