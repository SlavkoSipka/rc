import { useCallback, useEffect, useState } from 'react';
import { Camera, ChevronLeft, ChevronRight, ExternalLink, Instagram, Mail, MapPin, X } from 'lucide-react';
import { Header } from '../components/Header';
import { Footer } from '../components/Footer';
import { CONTACT } from '../constants';
import { CUSTOMER_BUILDS, CustomerBuild, buildPhoto } from '../data/customerBuilds';

const INSTAGRAM = 'https://www.instagram.com/customrcparts?igsh=eG9zeXE1dzl6emti';

function Lightbox({ build, index, onIndex, onClose }: { build: CustomerBuild; index: number; onIndex: (i: number) => void; onClose: () => void }) {
  const count = build.photos;
  const go = useCallback((step: number) => onIndex((index - 1 + step + count) % count + 1), [index, count, onIndex]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [go, onClose]);

  // Swipe on phones
  const [touchX, setTouchX] = useState<number | null>(null);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center"
      onClick={(e) => e.target === e.currentTarget && onClose()}
      onTouchStart={(e) => setTouchX(e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX === null) return;
        const dx = e.changedTouches[0].clientX - touchX;
        if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
        setTouchX(null);
      }}
      role="dialog"
      aria-modal="true"
      aria-label={`${build.car} photos`}
    >
      <img
        src={buildPhoto(build, index)}
        alt={`${build.car} by ${build.builder}, photo ${index}`}
        className="max-h-[85vh] max-w-[94vw] object-contain select-none"
      />
      <button onClick={onClose} aria-label="Close" className="absolute top-4 right-4 p-2 rounded-full bg-white/10 text-white hover:bg-white/20">
        <X className="w-6 h-6" />
      </button>
      <button onClick={() => go(-1)} aria-label="Previous photo" className="absolute left-2 md:left-6 top-1/2 -translate-y-1/2 p-3 rounded-full bg-white/10 text-white hover:bg-white/20">
        <ChevronLeft className="w-6 h-6" />
      </button>
      <button onClick={() => go(1)} aria-label="Next photo" className="absolute right-2 md:right-6 top-1/2 -translate-y-1/2 p-3 rounded-full bg-white/10 text-white hover:bg-white/20">
        <ChevronRight className="w-6 h-6" />
      </button>
      <p className="absolute bottom-4 inset-x-0 text-center text-sm text-white/70">
        {build.car} · {index} / {count}
      </p>
    </div>
  );
}

function BuildShowcase({ build, flip }: { build: CustomerBuild; flip: boolean }) {
  const [open, setOpen] = useState<number | null>(null);
  const cover = build.cover ?? 1;
  const others = Array.from({ length: build.photos }, (_, i) => i + 1).filter((n) => n !== cover);

  return (
    <article className="bg-white rounded-2xl shadow-lg overflow-hidden">
      <div className={`grid lg:grid-cols-5 ${flip ? 'lg:[direction:rtl]' : ''}`}>
        <button
          onClick={() => setOpen(cover)}
          className="lg:col-span-3 relative group aspect-square lg:aspect-auto lg:min-h-[28rem] overflow-hidden bg-gray-100 [direction:ltr]"
          aria-label="Open photos"
        >
          <img src={buildPhoto(build, cover)} alt={`${build.car} by ${build.builder}`} className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
          <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/60 text-white text-sm">
            <Camera className="w-4 h-4" /> {build.photos} photos
          </span>
        </button>

        <div className="lg:col-span-2 p-6 md:p-8 flex flex-col [direction:ltr]">
          <p className="text-sm font-semibold uppercase tracking-wider text-blue-600">{build.car}</p>
          <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mt-1">{build.title}</h2>
          <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-gray-600">
            <span className="font-medium text-gray-900">by {build.builder}</span>
            <span className="inline-flex items-center gap-1"><MapPin className="w-4 h-4" /> {build.country}</span>
            {build.link && (
              <a href={build.link.href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-blue-600 hover:underline">
                {build.link.label} <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </p>
          <p className="mt-4 text-gray-700 leading-relaxed">{build.description}</p>
          {build.highlights.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-2">
              {build.highlights.map((h) => (
                <li key={h} className="px-3 py-1 rounded-full bg-gray-100 text-gray-700 text-sm">{h}</li>
              ))}
            </ul>
          )}
          <button onClick={() => setOpen(cover)} className="mt-6 lg:mt-auto self-start px-5 py-2.5 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700">
            View all photos
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-1 p-1 bg-gray-100">
        {others.map((n) => (
          <button key={n} onClick={() => setOpen(n)} className="relative aspect-square overflow-hidden group" aria-label={`Photo ${n}`}>
            <img src={buildPhoto(build, n, true)} alt="" loading="lazy" className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110" />
          </button>
        ))}
      </div>

      {open !== null && <Lightbox build={build} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />}
    </article>
  );
}

export function BuildsPage() {
  useEffect(() => {
    const before = document.title;
    document.title = 'Customer Builds - Custom RC Parts';
    return () => { document.title = before; };
  }, []);

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />

      <section className="bg-gradient-to-br from-gray-900 via-gray-800 to-blue-900 text-white">
        <div className="container mx-auto px-4 py-14 md:py-20 text-center">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-blue-300">From our customers</p>
          <h1 className="text-4xl md:text-5xl font-bold mt-3">Customer Builds</h1>
          <p className="mt-4 text-lg text-gray-300 max-w-2xl mx-auto">
            RC cars built by our customers around the world. Your car could be next.
          </p>
          <a href="#feature-yours" className="inline-flex items-center gap-2 mt-6 px-5 py-2.5 rounded-lg bg-white text-gray-900 font-medium hover:bg-gray-100">
            <Camera className="w-5 h-5" /> Get your build featured
          </a>
        </div>
      </section>

      <div className="container mx-auto px-4 py-12 md:py-16 space-y-10 max-w-6xl">
        {CUSTOMER_BUILDS.map((build, i) => (
          <BuildShowcase key={build.id} build={build} flip={i % 2 === 1} />
        ))}

        <section id="feature-yours" className="scroll-mt-24 rounded-2xl border-2 border-dashed border-blue-300 bg-blue-50 p-6 md:p-10 text-center">
          <Camera className="w-10 h-10 mx-auto text-blue-600" />
          <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mt-3">Want your car here?</h2>
          <p className="mt-3 text-gray-700 max-w-2xl mx-auto">
            Built something with our parts? Send us a few good photos of your car (whole car and close-ups),
            the model, your name or team and country. We will pick the best builds and show them on this page.
          </p>
          <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
            <a
              href={`mailto:${CONTACT.EMAIL}?subject=${encodeURIComponent('My build for Customer Builds')}`}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700"
            >
              <Mail className="w-5 h-5" /> Send photos by email
            </a>
            <a
              href={INSTAGRAM}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-white border border-gray-300 text-gray-900 font-medium hover:bg-gray-50"
            >
              <Instagram className="w-5 h-5" /> Message us on Instagram
            </a>
          </div>
          <p className="mt-3 text-sm text-gray-500">{CONTACT.EMAIL}</p>
        </section>
      </div>

      <Footer />
    </div>
  );
}
