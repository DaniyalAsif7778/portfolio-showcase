ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS detail_content jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.site_settings
  ADD COLUMN IF NOT EXISTS home_faqs jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.site_settings
  ADD COLUMN IF NOT EXISTS home_faqs_heading text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS home_faqs_title text NOT NULL DEFAULT '';

ALTER TABLE public.projects
  ADD CONSTRAINT projects_detail_content_object
  CHECK (jsonb_typeof(detail_content) = 'object');

ALTER TABLE public.site_settings
  ADD CONSTRAINT site_settings_home_faqs_array
  CHECK (jsonb_typeof(home_faqs) = 'array');

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'site_settings'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.site_settings;
  END IF;
END $$;
