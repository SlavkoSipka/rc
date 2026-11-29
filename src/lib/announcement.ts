import { supabase } from './supabase';

// The "coming soon" pop-up, one row in site_announcement (edited in /admin/najava)
export interface Announcement {
  active: boolean;
  title: string;
  message: string;
  image: string;      // data URL or /images/... path
  link: string;       // optional, e.g. /product/<id>
  link_label: string;
  seconds: number;    // how long it stays before it disappears by itself
  ends_at: string | null; // last day it is shown (YYYY-MM-DD), null = until switched off
  updated_at?: string;
}

export const EMPTY_ANNOUNCEMENT: Announcement = {
  active: false,
  title: 'Coming soon',
  message: '',
  image: '',
  link: '',
  link_label: 'See more',
  seconds: 6,
  ends_at: null
};

const COLUMNS = 'active, title, message, image, link, link_label, seconds, ends_at, updated_at';

export async function fetchAnnouncement(): Promise<Announcement | null> {
  const { data, error } = await supabase.from('site_announcement').select(COLUMNS).eq('id', 1).maybeSingle();
  if (error) throw new Error(error.message);
  return (data as Announcement | null) ?? null;
}

export async function saveAnnouncement(value: Announcement) {
  const { updated_at: _ignored, ...rest } = value;
  const { data, error } = await supabase
    .from('site_announcement')
    .update({ ...rest, updated_at: new Date().toISOString() })
    .eq('id', 1)
    .select('id');
  if (error) {
    if (/site_announcement/.test(error.message)) {
      throw new Error('Tabela za najavu ne postoji: pokreni migraciju 20261129120000_site_announcement.sql');
    }
    throw new Error(error.message);
  }
  if (!data?.length) throw new Error('Nije sačuvano (nema reda ili nemaš admin prava): pokreni migraciju');
}

// Shown on the shop only when switched on, has something to show and has not expired
export function isAnnouncementLive(a: Announcement | null, today = new Date()): a is Announcement {
  if (!a || !a.active || !(a.title.trim() || a.message.trim() || a.image)) return false;
  if (a.ends_at) {
    const local = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    if (local > a.ends_at) return false;
  }
  return true;
}
