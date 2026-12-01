import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';
import { Announcement, fetchAnnouncement, isAnnouncementLive } from '../../lib/announcement';

const SEEN_KEY = 'announcement-seen';
const SHOW_DELAY_MS = 1200;

interface CardProps {
  announcement: Announcement;
  onClose: () => void;
}

// The pop-up itself: stays `seconds`, the bar at the bottom shows the time left. Hovering
// (or touching) it pauses the countdown so a visitor can read and click it.
export function AnnouncementCard({ announcement, onClose }: CardProps) {
  const [shown, setShown] = useState(false);
  const [paused, setPaused] = useState(false);
  const [left, setLeft] = useState(announcement.seconds * 1000);
  const closing = useRef(false);

  const close = () => {
    if (closing.current) return;
    closing.current = true;
    setShown(false);
    setTimeout(onClose, 250);
  };

  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (paused) return;
    const step = 100;
    const timer = setInterval(() => setLeft((ms) => Math.max(0, ms - step)), step);
    return () => clearInterval(timer);
  }, [paused]);

  useEffect(() => {
    if (left <= 0) close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { title, message, image, link, link_label } = announcement;
  const isExternal = /^https?:\/\//i.test(link);
  const button = 'inline-block mt-4 px-5 py-2 rounded-lg bg-orange-500 hover:bg-orange-600 text-white font-semibold text-sm transition-colors';

  return (
    <div
      className={`fixed inset-0 z-[100] flex items-center justify-center p-4 transition-opacity duration-300 ${shown ? 'opacity-100' : 'opacity-0'}`}
      role="dialog"
      aria-modal="true"
      aria-label={title || 'Announcement'}
    >
      <div className="absolute inset-0 bg-black/40" onClick={close} />
      <div
        className={`relative w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden transition-transform duration-300 ${shown ? 'scale-100 translate-y-0' : 'scale-95 translate-y-3'}`}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onTouchStart={() => setPaused(true)}
      >
        <button
          onClick={close}
          className="absolute right-2 top-2 z-10 p-1.5 rounded-full bg-white/90 hover:bg-white shadow text-gray-700"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>
        {image && (
          <div className="bg-gray-100">
            <img src={image} alt={title} className="w-full max-h-[55vh] object-contain" />
          </div>
        )}
        <div className="px-6 pt-5 pb-6 text-center">
          <span className="inline-block mb-2 px-2.5 py-0.5 rounded-full bg-orange-100 text-orange-700 text-xs font-bold uppercase tracking-wide">
            Coming soon
          </span>
          {title && <h2 className="text-xl font-bold text-gray-900">{title}</h2>}
          {message && <p className="mt-2 text-sm text-gray-600 whitespace-pre-line">{message}</p>}
          {link && (isExternal ? (
            <a href={link} target="_blank" rel="noopener noreferrer" className={button} onClick={close}>
              {link_label || 'See more'}
            </a>
          ) : (
            <Link to={link} className={button} onClick={close}>{link_label || 'See more'}</Link>
          ))}
        </div>
        <div className="h-1 bg-gray-100">
          <div
            className="h-full bg-orange-500 transition-[width] duration-100 ease-linear"
            style={{ width: `${(left / (announcement.seconds * 1000)) * 100}%` }}
          />
        </div>
      </div>
    </div>
  );
}

// On the shop: loads the announcement once and shows it a moment after the page opens,
// once per visit (shown again only in a new visit or after the admin changes it)
export function AnnouncementPopup() {
  const [announcement, setAnnouncement] = useState<Announcement | null>(null);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    fetchAnnouncement()
      .then((a) => {
        if (cancelled || !isAnnouncementLive(a)) return;
        let seen: string | null = null;
        try { seen = sessionStorage.getItem(SEEN_KEY); } catch { /* storage blocked */ }
        if (seen === (a.updated_at ?? '')) return;
        timer = setTimeout(() => {
          try { sessionStorage.setItem(SEEN_KEY, a.updated_at ?? ''); } catch { /* storage blocked */ }
          setAnnouncement(a);
        }, SHOW_DELAY_MS);
      })
      .catch(() => { /* no table yet or offline: no pop-up */ });
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, []);

  if (!announcement) return null;
  return <AnnouncementCard announcement={announcement} onClose={() => setAnnouncement(null)} />;
}
