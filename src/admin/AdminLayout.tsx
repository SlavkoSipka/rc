import { FormEvent, useEffect, useState } from 'react';
import { ClipboardList, ExternalLink, FileText, LogOut, LucideIcon, Mail, Megaphone, Menu, Package, PanelTop, PlusCircle, Tag, TicketPercent, X } from 'lucide-react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { countOrdersWithoutInvoice } from './adminData';
import { useAdminSession } from './useAdminSession';

function LoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (signInError) setError('Pogrešan email ili lozinka.');
  };

  return (
    <form onSubmit={submit} className="max-w-sm mx-auto mt-24 admin-card p-6 space-y-4">
      <h1 className="text-xl font-bold">Admin prijava</h1>
      <label className="block">
        <span className="block text-sm text-gray-600 mb-1">Email</span>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoComplete="username"
          className="w-full border rounded px-3 py-2"
        />
      </label>
      <label className="block">
        <span className="block text-sm text-gray-600 mb-1">Lozinka</span>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          autoComplete="current-password"
          className="w-full border rounded px-3 py-2"
        />
      </label>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button
        type="submit"
        disabled={busy}
        className="w-full bg-blue-600 text-white rounded-lg py-2 font-medium hover:bg-blue-700 disabled:bg-gray-400"
      >
        {busy ? 'Prijava…' : 'Prijavi se'}
      </button>
    </form>
  );
}

interface NavItem { to: string; label: string; icon: LucideIcon; end?: boolean }

const NAV: { title: string; items: NavItem[] }[] = [
  {
    title: 'Prodaja',
    items: [
      { to: '/admin/orders', label: 'Porudžbine', icon: ClipboardList },
      { to: '/admin/invoices', label: 'Fakture', icon: FileText, end: true },
      { to: '/admin/invoices/new', label: 'Nova faktura', icon: PlusCircle },
      { to: '/admin/envelopes', label: 'Koverte', icon: Mail },
      { to: '/admin/kuponi', label: 'Kuponi', icon: TicketPercent }
    ]
  },
  {
    title: 'Proizvodi',
    items: [
      { to: '/admin/products', label: 'Svi proizvodi', icon: Package, end: true },
      { to: '/admin/products/new', label: 'Novi proizvod', icon: PlusCircle },
      { to: '/admin/labels', label: 'Nalepnice', icon: Tag }
    ]
  },
  {
    title: 'Sajt',
    items: [
      { to: '/admin/meni', label: 'Meni proizvođača', icon: PanelTop },
      { to: '/admin/najava', label: 'Najava', icon: Megaphone }
    ]
  }
];

const navClass = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
    isActive ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-slate-800 hover:text-white'
  }`;

// Orders still waiting for an invoice, refreshed every minute and when the page changes
function useNewOrdersCount(enabled: boolean) {
  const [count, setCount] = useState(0);
  const location = useLocation();
  useEffect(() => {
    if (!enabled) return;
    const refresh = () => countOrdersWithoutInvoice().then(setCount);
    void refresh();
    const timer = setInterval(refresh, 60000);
    window.addEventListener('admin-orders-changed', refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener('admin-orders-changed', refresh);
    };
  }, [enabled, location.pathname]);
  return count;
}

export function AdminLayout() {
  const { session, status } = useAdminSession();
  const [menuOpen, setMenuOpen] = useState(false);
  const newOrders = useNewOrdersCount(status === 'admin');

  if (status === 'loading') {
    return <p className="p-8 text-gray-500">Učitavanje…</p>;
  }
  if (status === 'signed-out') {
    return (
      <div className="admin min-h-screen bg-slate-900 px-4 pt-px">
        <LoginForm />
      </div>
    );
  }
  if (status === 'not-admin') {
    return (
      <div className="admin min-h-screen bg-slate-900 px-4 pt-px">
        <div className="max-w-md mx-auto mt-24 admin-card p-6 space-y-4">
          <p>
            Nalog <strong>{session?.user.email}</strong> nema admin pristup.
          </p>
          <button onClick={() => supabase.auth.signOut()} className="text-blue-600 underline">
            Odjavi se
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="admin min-h-screen bg-gray-50 text-gray-900 lg:pl-56">
      <header className="lg:hidden sticky top-0 z-40 flex items-center justify-between bg-slate-900 text-white px-4 py-3">
        <span className="font-bold">Custom RC Parts</span>
        <button onClick={() => setMenuOpen(true)} aria-label="Otvori meni" className="relative p-1">
          <Menu className="w-6 h-6" />
          {newOrders > 0 && <span className="absolute top-0 right-0 w-2.5 h-2.5 rounded-full bg-amber-400" />}
        </button>
      </header>
      {menuOpen && <div className="lg:hidden fixed inset-0 z-40 bg-black/50" onClick={() => setMenuOpen(false)} />}

      <aside className={`fixed inset-y-0 left-0 z-50 w-56 bg-slate-900 flex flex-col transition-transform lg:translate-x-0 lg:visible ${menuOpen ? 'translate-x-0' : '-translate-x-full invisible'}`}>
        <div className="flex items-center justify-between px-5 py-5">
          <div>
            <p className="font-bold text-white leading-tight">Custom RC Parts</p>
            <p className="text-xs text-slate-400">Admin panel</p>
          </div>
          <button onClick={() => setMenuOpen(false)} aria-label="Zatvori meni" className="lg:hidden text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 space-y-5" onClick={() => setMenuOpen(false)}>
          {NAV.map((group) => (
            <div key={group.title} className="space-y-1">
              <p className="px-3 text-xs font-semibold uppercase tracking-wider text-slate-500">{group.title}</p>
              {group.items.map(({ to, label, icon: Icon, end }) => (
                <NavLink key={to} to={to} end={end} className={navClass}>
                  <Icon className="w-4 h-4 shrink-0" />
                  {label}
                  {to === '/admin/orders' && newOrders > 0 && (
                    <span className="ml-auto px-1.5 rounded-full bg-amber-400 text-gray-900 text-xs font-bold">{newOrders}</span>
                  )}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="px-3 py-4 border-t border-slate-800 space-y-1">
          <a href="/" target="_blank" rel="noopener noreferrer" className={navClass({ isActive: false })}>
            <ExternalLink className="w-4 h-4" /> Otvori sajt
          </a>
          <button onClick={() => supabase.auth.signOut()} className={`w-full ${navClass({ isActive: false })}`}>
            <LogOut className="w-4 h-4" /> Odjava
          </button>
          <p className="px-3 pt-1 text-xs text-slate-500 truncate" title={session?.user.email}>{session?.user.email}</p>
        </div>
      </aside>

      <main className="max-w-[1600px] mx-auto px-4 lg:px-8 py-6">
        <Outlet />
      </main>
    </div>
  );
}
