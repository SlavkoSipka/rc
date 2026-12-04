import { MouseEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AdminOrder, deleteOrder, fetchOrders, isDemoOrder, setOrderArchived } from '../adminData';
import { invoiceNumberText } from '../invoice/invoiceLogic';
import { supabase } from '../../lib/supabase';
import { TrackingDialog } from '../components/TrackingDialog';
import { CARRIERS } from '../tracking';

const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString('sr-RS', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

const customer = (order: AdminOrder) => [order.first_name, order.last_name].filter(Boolean).join(' ') || order.payer_name || 'kupac';

export function AdminOrdersPage() {
  const [orders, setOrders] = useState<AdminOrder[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [tab, setTab] = useState<'active' | 'done'>('active');
  const [trackingFor, setTrackingFor] = useState<AdminOrder | null>(null);
  const [coupons, setCoupons] = useState<Record<string, string>>({});

  useEffect(() => {
    fetchOrders().then(setOrders).catch((e: Error) => setError(e.message));
    // Which orders used a coupon code (empty until the coupons SQL is run)
    supabase.from('coupon_uses').select('paypal_order_id, code, percent').then(({ data }) =>
      setCoupons(Object.fromEntries((data ?? []).map((u) => [u.paypal_order_id, `${u.code} -${u.percent}%`])))
    );
  }, []);

  if (error) return <p className="text-red-600">Greška: {error}</p>;
  if (!orders) return <p className="text-gray-500">Učitavanje porudžbina…</p>;

  const active = orders.filter((o) => !o.archived);
  const done = orders.filter((o) => o.archived);
  const shown = tab === 'active' ? active : done;

  // The row is a link: the buttons inside it must not open the order
  const act = (e: MouseEvent, run: () => Promise<void>) => {
    e.preventDefault();
    e.stopPropagation();
    setMessage(null);
    run()
      .then(() => window.dispatchEvent(new Event('admin-orders-changed')))
      .catch((err: Error) => setMessage(err.message));
  };

  const archive = (order: AdminOrder, archived: boolean) => async () => {
    await setOrderArchived(order.id, archived);
    setOrders((list) => list && list.map((o) => (o.id === order.id ? { ...o, archived } : o)));
  };

  const remove = (order: AdminOrder) => async () => {
    if (!window.confirm(`Obrisati porudžbinu (${customer(order)}, €${Number(order.total).toFixed(2)})?\n\nBriše se zauvek, ne može da se vrati.`)) return;
    await deleteOrder(order.id);
    setOrders((list) => list && list.filter((o) => o.id !== order.id));
  };

  const tabClass = (on: boolean) => `px-3 py-1.5 rounded text-sm font-medium ${on ? 'bg-blue-600 text-white' : 'bg-white text-gray-700 hover:bg-gray-50 border'}`;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Porudžbine sa sajta</h1>
      <details className="admin-card p-4 text-sm text-gray-700 space-y-1">
        <summary className="font-semibold cursor-pointer">Kako radi</summary>
        <p>1. Kupac plati preko PayPal-a → porudžbina se sama pojavi ovde (i stigne ti mejl kao do sada).</p>
        <p>2. Klikni porudžbinu → faktura se sama popuni: kupac, adresa, PayPal broj transakcije, stavke, šifre, kurs NBS.</p>
        <p>3. Proveri i izmeni šta hoćeš (cene, opise, težine…) → <strong>Sačuvaj i preuzmi Excel</strong>.</p>
        <p>4. Kad je paket poslat → <strong>Tracking</strong>: upiši broj za praćenje i kupcu stigne mail sa linkom. Porudžbina pređe u „Završene“.</p>
        <p>5. Porudžbinu bez fakture možeš i da obrišeš.</p>
        <p className="text-gray-500">Nove porudžbine bez fakture su označene žuto.</p>
      </details>

      <div className="flex gap-2">
        <button onClick={() => setTab('active')} className={tabClass(tab === 'active')}>Aktivne ({active.length})</button>
        <button onClick={() => setTab('done')} className={tabClass(tab === 'done')}>Završene ({done.length})</button>
      </div>
      {message && <p className="text-sm text-red-600">{message}</p>}

      {shown.length === 0 ? (
        <p className="text-gray-600">
          {tab === 'done' ? 'Još nema završenih porudžbina.' : (
            <>Nema aktivnih porudžbina. Za eBay ili ranije porudžbine napravi <Link to="/admin/invoices/new" className="text-blue-600 underline">novu fakturu</Link> ručno.</>
          )}
        </p>
      ) : (
        <div className="admin-card divide-y">
          {shown.map((order) => {
            const invoice = order.invoices[0];
            return (
              <Link
                key={order.id}
                to={`/admin/orders/${order.id}`}
                className={`block px-4 py-3 hover:bg-gray-50 lg:flex lg:items-center lg:gap-4 ${invoice || order.archived ? '' : 'border-l-4 border-amber-400'}`}
              >
                <span className="hidden lg:block text-sm text-gray-500 w-32 shrink-0">{formatDateTime(order.created_at)}</span>
                <span className="flex items-start gap-3 lg:flex-1 lg:min-w-0">
                  <span className="flex-1 min-w-0 font-medium">
                    {isDemoOrder(order) && (
                      <span className="mr-2 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-xs font-semibold">PRIMER</span>
                    )}
                    {customer(order)}
                    <span className="block text-sm text-gray-500 font-normal">
                      <span className="lg:hidden">{formatDateTime(order.created_at)} · </span>
                      {order.country} · {order.order_items.reduce((sum, item) => sum + item.quantity, 0)} kom.
                      {order.paypal_order_id && coupons[order.paypal_order_id] && (
                        <span className="ml-2 px-1.5 py-0.5 rounded bg-green-100 text-green-800 text-xs font-semibold whitespace-nowrap">Kupon {coupons[order.paypal_order_id]}</span>
                      )}
                    </span>
                  </span>
                  <span className="lg:hidden font-semibold whitespace-nowrap">€{Number(order.total).toFixed(2)}</span>
                </span>
                <span className="hidden lg:block w-24 text-right font-medium shrink-0">€{Number(order.total).toFixed(2)}</span>
                <span className="mt-2 lg:mt-0 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm lg:block lg:w-40 lg:pl-3 lg:shrink-0">
                  {invoice ? (
                    <span className="text-green-700">{invoiceNumberText(invoice)}</span>
                  ) : (
                    <span className="text-amber-700">Faktura nije izdata</span>
                  )}
                  {order.tracking_sent_at && (
                    <span className="lg:hidden text-green-700">· Mail poslat {new Date(order.tracking_sent_at).toLocaleDateString('sr-RS', { day: '2-digit', month: '2-digit' })}</span>
                  )}
                </span>
                <span className="hidden lg:block w-32 text-sm shrink-0">
                  {order.tracking_sent_at ? (
                    <button onClick={(e) => { e.preventDefault(); e.stopPropagation(); setTrackingFor(order); }} className="text-left text-green-700 hover:underline" title={order.tracking_number ?? ''}>
                      Mail poslat {new Date(order.tracking_sent_at).toLocaleDateString('sr-RS', { day: '2-digit', month: '2-digit' })}
                      <span className="block text-xs text-gray-500">{CARRIERS[order.tracking_carrier as keyof typeof CARRIERS]?.label ?? order.tracking_carrier}</span>
                    </button>
                  ) : (
                    <button onClick={(e) => { e.preventDefault(); e.stopPropagation(); setTrackingFor(order); }} className="px-2.5 py-1 text-xs border rounded text-blue-700 border-blue-300 hover:bg-blue-50">
                      📦 Tracking
                    </button>
                  )}
                </span>
                <span className="mt-3 lg:mt-0 grid grid-cols-3 gap-2 lg:flex lg:justify-end lg:shrink-0">
                  <button
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); setTrackingFor(order); }}
                    className={`lg:hidden px-2 py-2 text-sm border rounded-lg ${order.tracking_sent_at ? 'text-gray-600' : 'text-blue-700 border-blue-300'}`}
                  >
                    📦 {order.tracking_sent_at ? 'Ponovo' : 'Tracking'}
                  </button>
                  {order.archived ? (
                    <button onClick={(e) => act(e, archive(order, false))} className="px-2 py-2 lg:px-2.5 lg:py-1 text-sm lg:text-xs border rounded-lg lg:rounded hover:bg-gray-100">Vrati</button>
                  ) : (
                    <button onClick={(e) => act(e, archive(order, true))} className="px-2 py-2 lg:px-2.5 lg:py-1 text-sm lg:text-xs border rounded-lg lg:rounded text-green-700 border-green-300 hover:bg-green-50">Završeno ✓</button>
                  )}
                  {!invoice && (
                    <button onClick={(e) => act(e, remove(order))} className="px-2 py-2 lg:px-2.5 lg:py-1 text-sm lg:text-xs border rounded-lg lg:rounded text-red-600 border-red-200 hover:bg-red-50">Obriši</button>
                  )}
                </span>
              </Link>
            );
          })}
        </div>
      )}

      {trackingFor && (
        <TrackingDialog
          order={trackingFor}
          onClose={() => setTrackingFor(null)}
          onSent={(changes) => {
            setOrders((list) => list && list.map((o) => (o.id === trackingFor.id ? { ...o, ...changes } : o)));
            setTrackingFor(null);
            window.dispatchEvent(new Event('admin-orders-changed'));
          }}
        />
      )}
    </div>
  );
}
