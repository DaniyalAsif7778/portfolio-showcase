CREATE TABLE IF NOT EXISTS public.skill_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE CHECK (length(btrim(name)) BETWEEN 1 AND 80),
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.skill_categories ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.skill_categories TO anon, authenticated;
GRANT ALL PRIVILEGES ON public.skill_categories TO service_role;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'skill_categories'
      AND policyname = 'Skill categories are viewable by everyone'
  ) THEN
    CREATE POLICY "Skill categories are viewable by everyone"
      ON public.skill_categories FOR SELECT USING (true);
  END IF;
END $$;

INSERT INTO public.skill_categories (name, sort_order)
VALUES ('Frontend', 10), ('Backend', 20), ('Database', 30), ('DevOps & Tools', 40), ('Design', 50)
ON CONFLICT (name) DO NOTHING;
