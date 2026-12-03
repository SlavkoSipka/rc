import { Link } from 'react-router-dom';
import { ShoppingCart, Heart } from 'lucide-react';
import { useProductStock } from '../hooks/useProductStock';
import { percentOff, useOldPrices } from '../hooks/useOldPrices';
import { formatPrice } from '../utils/format';
import { useDiscount } from '../contexts/DiscountContext';

interface ProductCardProps {
  image: string;
  title: string;
  id: string;
  stock: number;
  preloadedPrice?: number;
  preloadedStock?: number;
}

export function ProductCard({ image, title, id, stock, preloadedPrice, preloadedStock }: ProductCardProps) {
  const { stock: realStock, price } = useProductStock(id, preloadedPrice, preloadedStock);
  const { applyDiscount } = useDiscount();
  const oldPrice = useOldPrices()[id];
  const currentPrice = price ? applyDiscount(price) : null;
  const off = percentOff(oldPrice, currentPrice);

  return (
    <div className="group bg-white rounded-xl shadow-sm hover:shadow-xl transition-all duration-300 overflow-hidden">
      <Link to={`/product/${id}`} className="block relative">
        <div className="aspect-square overflow-hidden">
          <img 
            src={image} 
            alt={title} 
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        </div>
        {off > 0 && (
          <span className="absolute top-3 left-3 px-2 py-1 rounded-lg bg-red-600 text-white text-xs font-bold">-{off}%</span>
        )}
        <div className="absolute top-3 right-3 flex flex-col gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
          <button 
            className="p-2 bg-white rounded-full shadow-md hover:bg-gray-100 transition-colors"
            aria-label="Add to wishlist"
          >
            <Heart size={20} className="text-gray-600" />
          </button>
          <button 
            className="p-2 bg-white rounded-full shadow-md hover:bg-gray-100 transition-colors"
            aria-label="Add to cart"
          >
            <ShoppingCart size={20} className="text-gray-600" />
          </button>
        </div>
      </Link>
      <div className="p-4">
        <Link to={`/product/${id}`} className="block">
          <h3 className="text-sm font-medium text-gray-900 line-clamp-2 mb-2 hover:text-blue-600 transition-colors">
            {title}
          </h3>
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <div className="flex flex-col">
                <span className="flex flex-wrap items-baseline gap-x-2">
                  <span className={`text-lg font-bold ${off > 0 ? 'text-red-600' : 'text-blue-600'}`}>
                    {currentPrice ? `€${formatPrice(currentPrice)}` : ''}
                  </span>
                  {off > 0 && <del className="text-sm text-gray-500">€{formatPrice(oldPrice)}</del>}
                </span>
                <span className="text-xs text-gray-500">+ shipping from €8.50</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className={`inline-block w-2 h-2 rounded-full ${realStock > 0 ? 'bg-green-500' : 'bg-red-500'}`}></span>
              <span className="text-sm text-gray-600">{realStock > 0 ? 'In Stock' : 'Out of Stock'}</span>
            </div>
          </div>
        </Link>
      </div>
    </div>
  );
}
