import { ChevronDown, ChevronRight } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { MenuBrand, brandSearch, modelSearch, searchUrl, useBrandMenu } from '../../lib/brandMenu';

const barButton = 'px-6 py-2.5 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition-colors shadow-sm flex items-center gap-2 whitespace-nowrap';
const panel = 'absolute z-50 mt-2 w-64 max-h-[70vh] overflow-y-auto bg-blue-500 rounded-lg shadow-xl border border-blue-400 py-2';
const panelItem = 'block w-full px-4 py-2 text-white font-medium hover:bg-blue-600 transition-colors text-left';

// The models of one brand inside OTHER: opened in place
function OtherBrand({ brand }: { brand: MenuBrand }) {
  const [open, setOpen] = useState(false);
  if (brand.models.length === 0) {
    return <Link to={searchUrl(brandSearch(brand))} className={panelItem}>{brand.name}</Link>;
  }
  return (
    <div>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className={`${panelItem} flex items-center justify-between`}>
        {brand.name}
        <ChevronRight className={`w-4 h-4 transition-transform ${open ? 'rotate-90' : ''}`} />
      </button>
      {open && (
        <div className="bg-blue-600/40">
          {brand.models.map((m) => (
            <Link key={m.label} to={searchUrl(modelSearch(m))} className={`${panelItem} pl-8 text-sm`}>{m.label}</Link>
          ))}
        </div>
      )}
    </div>
  );
}

/** Header bar: one button per brand, the rest under OTHER */
export function DesktopBrandMenu() {
  const menu = useBrandMenu();
  const [openId, setOpenId] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const location = useLocation();

  useEffect(() => setOpenId(null), [location.pathname, location.search]);
  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpenId(null);
    };
    const escape = (e: KeyboardEvent) => e.key === 'Escape' && setOpenId(null);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', escape);
    };
  }, []);

  const bar = menu.filter((b) => b.placement === 'bar');
  const other = menu.filter((b) => b.placement === 'other');
  const toggle = (id: string) => setOpenId((current) => (current === id ? null : id));

  return (
    <div ref={ref} className="hidden md:flex items-center gap-4 ml-2">
      {bar.map((brand) => brand.models.length === 0 ? (
        <Link key={brand.id} to={searchUrl(brandSearch(brand))} className={barButton}>{brand.name}</Link>
      ) : (
        <div key={brand.id} className="relative">
          <button type="button" onClick={() => toggle(brand.id)} aria-expanded={openId === brand.id} className={barButton}>
            {brand.name}
            <ChevronDown className={`w-4 h-4 transition-transform ${openId === brand.id ? 'rotate-180' : ''}`} />
          </button>
          {openId === brand.id && (
            <div className={panel}>
              {brand.models.map((m) => (
                <Link key={m.label} to={searchUrl(modelSearch(m))} className={panelItem}>{m.label}</Link>
              ))}
            </div>
          )}
        </div>
      ))}
      {other.length > 0 && (
        <div className="relative">
          <button type="button" onClick={() => toggle('__other')} aria-expanded={openId === '__other'} className={barButton}>
            Other
            <ChevronDown className={`w-4 h-4 transition-transform ${openId === '__other' ? 'rotate-180' : ''}`} />
          </button>
          {openId === '__other' && (
            <div className={`${panel} right-0`}>
              {other.map((brand) => <OtherBrand key={brand.id} brand={brand} />)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const mobileHead = 'w-full text-left px-4 py-3 bg-gray-50 rounded-lg font-medium flex items-center justify-between';
const mobileItem = 'block w-full px-4 py-3 text-blue-600 hover:bg-gray-50 text-left';

function MobileBrand({ brand, onNavigate, nested = false }: { brand: MenuBrand; onNavigate: () => void; nested?: boolean }) {
  const [open, setOpen] = useState(false);
  if (brand.models.length === 0) {
    return (
      <Link to={searchUrl(brandSearch(brand))} onClick={onNavigate} className={nested ? mobileItem : `${mobileHead} block`}>
        {brand.name}
      </Link>
    );
  }
  return (
    <div>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className={nested ? `${mobileItem} flex items-center justify-between` : mobileHead}>
        <span>{brand.name}</span>
        <ChevronDown className={`w-5 h-5 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className={`mt-1 bg-white rounded-lg ${nested ? 'pl-4' : ''}`}>
          {brand.models.map((m) => (
            <Link key={m.label} to={searchUrl(modelSearch(m))} onClick={onNavigate} className={mobileItem}>{m.label}</Link>
          ))}
        </div>
      )}
    </div>
  );
}

/** The same menu in the phone side menu */
export function MobileBrandMenu({ onNavigate }: { onNavigate: () => void }) {
  const menu = useBrandMenu();
  const [otherOpen, setOtherOpen] = useState(false);
  const other = menu.filter((b) => b.placement === 'other');
  return (
    <>
      {menu.filter((b) => b.placement === 'bar').map((brand) => (
        <div key={brand.id} className="border-b pb-4">
          <MobileBrand brand={brand} onNavigate={onNavigate} />
        </div>
      ))}
      {other.length > 0 && (
        <div className="border-b pb-4">
          <button type="button" onClick={() => setOtherOpen(!otherOpen)} aria-expanded={otherOpen} className={mobileHead}>
            <span>Other</span>
            <ChevronDown className={`w-5 h-5 transition-transform ${otherOpen ? 'rotate-180' : ''}`} />
          </button>
          {otherOpen && (
            <div className="mt-1">
              {other.map((brand) => <MobileBrand key={brand.id} brand={brand} onNavigate={onNavigate} nested />)}
            </div>
          )}
        </div>
      )}
    </>
  );
}
