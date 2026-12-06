import { ShoppingCart, Menu, Search, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { COMPANY } from '../../constants';
import { SearchBar } from '../Search/SearchBar';
import { CartPanel } from '../Cart/CartPanel';
import { useCart } from '../../contexts/CartContext';
import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { DesktopBrandMenu, MobileBrandMenu } from './BrandMenu';

export function MainHeader() {
  const navigate = useNavigate();
  const { getCartCount } = useCart();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isCartOpen, setIsCartOpen] = useState(false);
  const mobileMenuRef = useRef<HTMLDivElement>(null);

  const handleCloseMobileMenu = () => setIsMobileMenuOpen(false);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (isMobileMenuOpen && mobileMenuRef.current && !mobileMenuRef.current.contains(event.target as Node)) {
        handleCloseMobileMenu();
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isMobileMenuOpen]);

  return (
    <header className="bg-white shadow-lg sticky top-0 z-40 w-full">
      <div className="container mx-auto px-4 max-w-full">
        <div className="flex items-center justify-between py-4">
          <div className="flex items-center gap-4">
            <button
              className="md:hidden"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            >
              {isMobileMenuOpen ? (
                <X className="h-6 w-6 text-gray-600" />
              ) : (
                <Menu className="h-6 w-6 text-gray-600" />
              )}
            </button>
            <Link to="/">
              <img 
                src={COMPANY.LOGO_URL} 
                alt={COMPANY.NAME} 
                className={`h-10 ${isMobileSearchOpen ? 'hidden md:block' : 'block'} md:h-14`} 
              />
            </Link>
          </div>
          
          <div className={`flex-1 max-w-xl mx-4 ${isMobileSearchOpen ? 'block' : 'hidden md:block'}`}>
            <div className="flex items-center gap-4">
              <div className="flex-1">
                <SearchBar value={searchQuery} onChange={setSearchQuery} />
              </div>
              <button
                type="button"
                onClick={() => {
                  if (searchQuery.trim()) navigate(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
                }}
                className="px-8 py-2.5 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition-colors shadow-sm whitespace-nowrap min-w-[120px] text-center"
              >
                Search
              </button>
            </div>
          </div>

          {/* Mobile Menu Overlay */}
          {isMobileMenuOpen && (
            <div className="fixed inset-0 bg-black bg-opacity-50 z-50 md:hidden">
              <div 
                ref={mobileMenuRef}
                className="absolute inset-y-0 left-0 w-[280px] bg-white shadow-xl transform transition-transform duration-200 ease-in-out overflow-y-auto"
              >
                <div className="p-4">
                  <div className="flex items-center justify-between mb-6">
                    <h2 className="text-xl font-bold">Menu</h2>
                    <button onClick={handleCloseMobileMenu}>
                      <X className="h-6 w-6 text-gray-600" />
                    </button>
                  </div>
                  
                  <div className="space-y-4">
                    <div className="border-b pb-4">
                      <Link
                        to="/outlet"
                        className="block w-full px-4 py-3 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition-colors text-center"
                        onClick={handleCloseMobileMenu}
                      >
                        Outlet
                      </Link>
                      <Link
                        to="/builds"
                        className="block w-full mt-2 px-4 py-3 bg-gray-100 text-gray-900 font-medium rounded-lg hover:bg-gray-200 transition-colors text-center"
                        onClick={handleCloseMobileMenu}
                      >
                        Customer Builds
                      </Link>
                    </div>

                    <MobileBrandMenu onNavigate={handleCloseMobileMenu} />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Desktop Navigation */}
          {!isMobileSearchOpen && <DesktopBrandMenu />}
          <div className="flex items-center gap-3">
            <Link
              to="/outlet"
              className="hidden md:inline-block px-5 py-2.5 bg-orange-500 text-white font-medium rounded-lg hover:bg-orange-600 transition-colors shadow-sm whitespace-nowrap"
            >
              Outlet
            </Link>
            <button 
              className="md:hidden"
              onClick={() => setIsMobileSearchOpen(!isMobileSearchOpen)}
            >
              {isMobileSearchOpen ? (
                <X className="h-6 w-6 text-gray-600" />
              ) : (
                <Search className="h-6 w-6 text-gray-600" />
              )}
            </button>
            <button 
              className="relative"
              onClick={() => setIsCartOpen(true)}
            >
              <ShoppingCart className="h-6 w-6 text-gray-600" />
              <span className="absolute -top-2 -right-2 bg-blue-600 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center">
                {getCartCount()}
              </span>
            </button>
            <CartPanel isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} />
          </div>
        </div>
      </div>
    </header>
  );
}

export default MainHeader;