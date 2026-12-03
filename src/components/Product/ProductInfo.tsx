import { Package, Truck, Barcode } from 'lucide-react';
import type { ProductIdentifiers } from '../../lib/productIdentifiers';
import { percentOff } from '../../hooks/useOldPrices';
import { formatPrice } from '../../utils/format';
import { useDiscount } from '../../contexts/DiscountContext';

interface ProductInfoProps {
  title: string;
  price: number;
  originalPrice?: number;
  discountPercentage?: number;
  oldPrice?: number; // price before the discount (products.old_price)
  color?: string;
  description?: string;
  condition?: string;
  shipping?: string;
  location?: string;
  stock: number;
  identifiers?: ProductIdentifiers;
}

const COLOR_SWATCHES: Record<string, string> = {
  blue: '#2563eb', 'dark blue': '#1e3a8a', red: '#dc2626', black: '#000000', silver: '#9ca3af', white: '#ffffff',
  gold: '#d4af37', brass: '#b5a642', orange: '#f97316', green: '#16a34a', purple: '#7e22ce', grey: '#6b7280', gray: '#6b7280'
};

export function ProductInfo({ 
  title, 
  price, 
  originalPrice, 
  discountPercentage,
  oldPrice,
  color, 
  description, 
  condition = 'New', 
  shipping = 'Standard International Shipping', 
  location = 'Serbia', 
  stock,
  identifiers
}: ProductInfoProps) {
  const { applyDiscount } = useDiscount();
  const discountedPrice = applyDiscount(price);
  const shownPrice = originalPrice || price;
  const off = percentOff(oldPrice, shownPrice);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">{title}</h1>
      
      <div className="flex items-baseline gap-4">
        <div className="flex flex-col">
          <span className="flex flex-wrap items-baseline gap-x-3">
            <span className={`text-3xl font-bold ${off > 0 ? 'text-red-600' : 'text-blue-600'}`}>
              €{formatPrice(shownPrice)}
            </span>
            {off > 0 && oldPrice && (
              <>
                <del className="text-xl text-gray-500">€{formatPrice(oldPrice)}</del>
                <span className="px-2 py-1 rounded-lg bg-red-600 text-white text-sm font-bold">-{off}%</span>
              </>
            )}
          </span>
        </div>
        <span className="text-sm text-gray-500">+ shipping from €8.50</span>
      </div>
      
      <div className="flex items-center gap-2">
        <span className={`inline-block w-3 h-3 rounded-full ${stock > 0 ? 'bg-green-500' : 'bg-red-500'}`}></span>
        <span className={`font-medium ${stock > 0 ? 'text-green-700' : 'text-red-700'}`}>
          {stock > 0 ? `In Stock (${stock} available)` : 'Out of Stock'}
        </span>
      </div>
      
      {(color || description) && (
        <div className="space-y-4">
          {color && (
            <div>
              <p className="font-medium mb-1">Color</p>
              <p className="text-gray-600 flex items-center gap-2">
                <span
                  className="inline-block w-6 h-6 rounded-full shadow-sm border"
                  style={{ backgroundColor: COLOR_SWATCHES[color.toLowerCase()] ?? '#d1d5db' }}
                />
                {color}
              </p>
            </div>
          )}
          {description && (
            <div>
              <h2 className="text-xl font-bold text-gray-900 mb-4">Item description from the seller</h2>
              <div className="text-gray-600 leading-relaxed space-y-6">
                {description.split('\n\n').map((paragraph, index) => (
                  <p key={index} className="whitespace-pre-line">
                    {paragraph}
                  </p>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
      
      <div className="space-y-4 border-t pt-6">
        <div className="flex items-center gap-3">
          <Package className="w-5 h-5 text-gray-400" />
          <div>
            <p className="font-medium">Condition</p>
            <p className="text-gray-600">{condition}</p>
          </div>
        </div>
        
        <div className="flex items-center gap-3">
          <Truck className="w-5 h-5 text-gray-400" />
          <div>
            <p className="font-medium">Shipping</p>
            <p className="text-gray-600">{shipping}</p>
            <p className="text-sm text-gray-500">From {location}</p>
          </div>
        </div>

        {identifiers && (
          <div className="flex items-start gap-3">
            <Barcode className="w-5 h-5 text-gray-400 mt-0.5" />
            <div>
              <p className="font-medium">Product identifiers</p>
              <p className="text-gray-600">SKU: {identifiers.merchantProductId}</p>
              {identifiers.manufacturerProductId && (
                <p className="text-gray-600">Part number (MPN): {identifiers.manufacturerProductId}</p>
              )}
              {identifiers.standardProductId && (
                <p className="text-gray-600">EAN / GTIN: {identifiers.standardProductId}</p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}