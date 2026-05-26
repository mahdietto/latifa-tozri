-- Ensure authenticated users can read fable_games (some projects need explicit role)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'fable_games'
      AND policyname = 'Games viewable by authenticated'
  ) THEN
    CREATE POLICY "Games viewable by authenticated"
      ON public.fable_games
      FOR SELECT
      TO authenticated
      USING (true);
  END IF;
END $$;
