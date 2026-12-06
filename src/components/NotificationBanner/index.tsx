import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { useDiscount } from '../../contexts/DiscountContext';

export function NotificationBanner() {
  const [isVisible, setIsVisible] = useState(true); // OVDE AKTIVIRAS NOTIFIKACIJU
  const { discount, setDiscount } = useDiscount();
  
  useEffect(() => {
    setDiscount(0);
    return () => setDiscount(0);
  }, [setDiscount]);

  if (!isVisible) return null;

  const german = `Liebe Kunden aus Deutschland, wir möchten Sie darüber informieren, dass die serbische Post den Versand nach Deutschland aus technischen Gründen vorübergehend eingestellt hat.\nWir haben jedoch eine Möglichkeit gefunden, Ihnen unsere Produkte trotzdem zukommen zu lassen.\nBitte kontaktieren Sie uns vor dem Kauf direkt per E-Mail.\nVielen Dank für Ihr Verständnis.`;
  const english = `⚡⚡⚡ IMPORTANT NOTICE...We are now able to offer FedEx E-Commerce shipping to the United States of America. Its the only way to ship our products to America at the moment⚡⚡⚡`;

  return (
    <div className="bg-green-600 text-white py-3 relative">
      <div className="container mx-auto px-4 pr-12 text-center text-sm font-medium space-y-4">
        <div className="flex items-center justify-center gap-3">
          <GermanFlags />
          <p className="whitespace-pre-line max-w-3xl">{german}</p>
          <GermanFlags />
        </div>
        <p>{english}</p>
      </div>
      <button
        onClick={() => setIsVisible(false)}
        aria-label="Close"
        className="absolute right-4 top-1/2 -translate-y-1/2 p-1 hover:bg-white/10 rounded-full transition-colors"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

// Flag as a picture: the 🇩🇪 emoji shows as the letters "DE" on Windows
function GermanFlag({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 5 3" className={`w-6 h-[0.9rem] shrink-0 ${className} rounded-[2px] shadow-sm ring-1 ring-black/10`} aria-hidden="true">
      <rect width="5" height="1" y="0" fill="#000" />
      <rect width="5" height="1" y="1" fill="#DD0000" />
      <rect width="5" height="1" y="2" fill="#FFCE00" />
    </svg>
  );
}

function GermanFlags() {
  return (
    <span className="flex flex-col gap-1.5" role="img" aria-label="Germany">
      <GermanFlag />
      <GermanFlag className="hidden sm:block" />
      <GermanFlag className="hidden sm:block" />
    </span>
  );
}
