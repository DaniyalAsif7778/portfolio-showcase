ALTER TABLE public.site_settings
  ADD COLUMN IF NOT EXISTS resume_url text NOT NULL DEFAULT '/Daniyal_Asif_CV.pdf';

UPDATE storage.buckets
SET
  file_size_limit = 20971520,
  allowed_mime_types = ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif', 'application/pdf']::text[]
WHERE id IN ('project-images', 'project-image-staging');

NOTIFY pgrst, 'reload schema';
