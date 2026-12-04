/*
  # Site settings (first one: the brand menu in the header)

  One row per setting, value as JSON. Everyone can read (the shop shows it), only admins
  can change it. key 'brand_menu' = list of brands, each shown in the header bar or under
  OTHER, with or without models under it. No row = the menu written in the code.
*/

CREATE TABLE IF NOT EXISTS site_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE site_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Site settings are viewable by everyone" ON site_settings;
CREATE POLICY "Site settings are viewable by everyone" ON site_settings
FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Admins add site settings" ON site_settings;
CREATE POLICY "Admins add site settings" ON site_settings
FOR INSERT TO authenticated WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins change site settings" ON site_settings;
CREATE POLICY "Admins change site settings" ON site_settings
FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

GRANT SELECT ON site_settings TO anon, authenticated;
GRANT INSERT, UPDATE ON site_settings TO authenticated;
