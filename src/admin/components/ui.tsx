import { ReactNode } from 'react';

// Shared look of the admin panel
export const button = {
  primary: 'inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:bg-gray-300 transition-colors',
  secondary: 'inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-white border border-gray-300 text-gray-700 text-sm font-medium hover:bg-gray-50 disabled:text-gray-400 transition-colors',
  danger: 'inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-white border border-red-200 text-red-600 text-sm font-medium hover:bg-red-50 transition-colors'
};

export const inputClass = 'w-full border rounded-lg px-3 py-2 text-sm';

export function PageHeader({ title, text, children }: { title: string; text?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">{title}</h1>
        {text && <p className="mt-1 text-sm text-gray-500 max-w-2xl">{text}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

export function Card({ title, text, children }: { title?: string; text?: ReactNode; children: ReactNode }) {
  return (
    <section className="admin-card p-5 space-y-4">
      {title && (
        <div>
          <h2 className="font-semibold text-gray-900">{title}</h2>
          {text && <p className="text-sm text-gray-500 mt-0.5">{text}</p>}
        </div>
      )}
      {children}
    </section>
  );
}

export function Field({ label, hint, children, className }: { label: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={`block ${className ?? ''}`}>
      <span className="block text-sm font-medium text-gray-700 mb-1">{label}</span>
      {children}
      {hint && <span className="block text-xs text-gray-500 mt-1">{hint}</span>}
    </label>
  );
}

export function Badge({ color, children }: { color: 'blue' | 'green' | 'red' | 'amber' | 'gray'; children: ReactNode }) {
  const colors = {
    blue: 'bg-blue-100 text-blue-800', green: 'bg-green-100 text-green-800', red: 'bg-red-100 text-red-800',
    amber: 'bg-amber-100 text-amber-800', gray: 'bg-gray-200 text-gray-700'
  };
  return <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap ${colors[color]}`}>{children}</span>;
}

export function Notice({ kind, children }: { kind: 'error' | 'ok'; children: ReactNode }) {
  return (
    <p role={kind === 'error' ? 'alert' : 'status'} className={`px-4 py-3 rounded-lg text-sm ${kind === 'error' ? 'bg-red-50 text-red-800 border border-red-200' : 'bg-green-50 text-green-800 border border-green-200'}`}>
      {children}
    </p>
  );
}
