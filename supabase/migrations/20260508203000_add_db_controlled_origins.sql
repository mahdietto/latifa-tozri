ALTER TABLE public.fables
ADD COLUMN IF NOT EXISTS origin TEXT;

CREATE TABLE IF NOT EXISTS public.fable_origins (
  value TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  is_hidden BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.fable_origins ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'fable_origins'
      AND policyname = 'Fable origins are viewable by everyone'
  ) THEN
    CREATE POLICY "Fable origins are viewable by everyone"
      ON public.fable_origins
      FOR SELECT
      USING (true);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'fable_origins'
      AND policyname = 'Admins can insert fable origins'
  ) THEN
    CREATE POLICY "Admins can insert fable origins"
      ON public.fable_origins
      FOR INSERT
      TO authenticated
      WITH CHECK (public.has_role(auth.uid(), 'admin'));
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'fable_origins'
      AND policyname = 'Admins can update fable origins'
  ) THEN
    CREATE POLICY "Admins can update fable origins"
      ON public.fable_origins
      FOR UPDATE
      TO authenticated
      USING (public.has_role(auth.uid(), 'admin'));
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'fable_origins'
      AND policyname = 'Admins can delete fable origins'
  ) THEN
    CREATE POLICY "Admins can delete fable origins"
      ON public.fable_origins
      FOR DELETE
      TO authenticated
      USING (public.has_role(auth.uid(), 'admin'));
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_trigger
    WHERE tgname = 'update_fable_origins_updated_at'
  ) THEN
    CREATE TRIGGER update_fable_origins_updated_at
      BEFORE UPDATE ON public.fable_origins
      FOR EACH ROW
      EXECUTE FUNCTION public.update_updated_at_column();
  END IF;
END $$;

INSERT INTO public.fable_origins (value, label, is_hidden)
VALUES
  ('africain', 'Africain', false),
  ('chinoise', 'Chinoise', false),
  ('canadienne', 'Canadienne', false)
ON CONFLICT (value) DO UPDATE
SET
  label = EXCLUDED.label,
  is_hidden = false;
