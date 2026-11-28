ALTER TABLE public.site_settings
  ADD COLUMN IF NOT EXISTS home_contact_heading text NOT NULL DEFAULT E'Have a good idea?\nLet’s make it real.',
  ADD COLUMN IF NOT EXISTS home_contact_description text NOT NULL DEFAULT 'I’m open to thoughtful collaborations, frontend opportunities, and projects that make the web easier to use.';
