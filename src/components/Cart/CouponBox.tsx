import { FormEvent, useState } from 'react';
import { Tag, X } from 'lucide-react';
import { AppliedCoupon, checkCoupon, normalizeCode } from '../../lib/coupon';

interface Props {
  coupon: AppliedCoupon | null;
  onChange: (coupon: AppliedCoupon | null) => void;
}

export function CouponBox({ coupon, onChange }: Props) {
  const [code, setCode] = useState('');
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const apply = async (e: FormEvent) => {
    e.preventDefault();
    const clean = normalizeCode(code);
    if (!clean) return;
    setChecking(true);
    setError(null);
    const percent = await checkCoupon(clean);
    setChecking(false);
    if (percent) {
      onChange({ code: clean, percent });
      setCode('');
    } else {
      setError('This code is not valid or has expired.');
    }
  };

  if (coupon) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-lg bg-green-50 border border-green-200 px-3 py-2 text-sm">
        <span className="inline-flex items-center gap-2 text-green-800">
          <Tag className="w-4 h-4" />
          <span>
            Code <strong>{coupon.code}</strong> applied: {coupon.percent}% off items
          </span>
        </span>
        <button
          type="button"
          onClick={() => onChange(null)}
          className="p-1 text-green-700 hover:text-green-900"
          aria-label="Remove coupon code"
          title="Remove"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={apply} className="space-y-1">
      <div className="flex gap-2">
        <input
          value={code}
          onChange={(e) => {
            setCode(e.target.value);
            setError(null);
          }}
          placeholder="Coupon code"
          aria-label="Coupon code"
          autoCapitalize="characters"
          autoComplete="off"
          className="flex-1 min-w-0 px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent uppercase placeholder:normal-case placeholder-gray-400"
        />
        <button
          type="submit"
          disabled={checking || !code.trim()}
          className="px-4 py-2 rounded-lg border border-blue-600 text-blue-600 font-medium hover:bg-blue-50 disabled:opacity-50"
        >
          {checking ? 'Checking…' : 'Apply'}
        </button>
      </div>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </form>
  );
}
