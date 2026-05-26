-- Per-game stars and completion timestamps for admin progress tables
ALTER TABLE public.student_progress
  ADD COLUMN IF NOT EXISTS game_stars jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS game_completed_at jsonb NOT NULL DEFAULT '{}'::jsonb;

COMMENT ON COLUMN public.student_progress.game_stars IS 'Map of fable_games.id -> stars earned (1-5)';
COMMENT ON COLUMN public.student_progress.game_completed_at IS 'Map of fable_games.id -> ISO completion timestamp';
