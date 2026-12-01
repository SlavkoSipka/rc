/*
  # Announcement pop-up ("coming soon" product)

  One row (id = 1) edited from /admin/najava. Everyone can read it (the shop shows it),
  only admins can change it. The image is stored inline as a small data URL (resized in
  the browser before saving), so no storage bucket is needed.
*/

CREATE TABLE IF NOT EXISTS site_announcement (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  active boolean NOT NULL DEFAULT false,
  title text NOT NULL DEFAULT '',
  message text NOT NULL DEFAULT '',
  image text NOT NULL DEFAULT '',
  link text NOT NULL DEFAULT '',
  link_label text NOT NULL DEFAULT '',
  seconds integer NOT NULL DEFAULT 6 CHECK (seconds BETWEEN 2 AND 60),
  ends_at date,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO site_announcement (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

ALTER TABLE site_announcement ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can read the announcement" ON site_announcement;
CREATE POLICY "Anyone can read the announcement" ON site_announcement
FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Admins change the announcement" ON site_announcement;
CREATE POLICY "Admins change the announcement" ON site_announcement
FOR UPDATE TO authenticated
USING (public.is_admin()) WITH CHECK (public.is_admin());

GRANT SELECT ON site_announcement TO anon, authenticated;
GRANT UPDATE ON site_announcement TO authenticated;
