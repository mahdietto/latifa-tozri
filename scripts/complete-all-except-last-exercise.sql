-- =============================================================================
-- For EVERY student + EVERY fable they started:
--   - Mark ALL exercises COMPLETED except the LAST one (by sort_order)
--   - Different star rating (1–5) per exercise
--   - Date: 20/04/2026
--
-- Example: 8 exercises → first 7 completed, "Remise en ordre" stays incomplet
-- =============================================================================

ALTER TABLE public.student_progress DISABLE TRIGGER update_student_progress_updated_at;

WITH ranked_students AS (
  SELECT
    u.id AS user_id,
    row_number() OVER (ORDER BY u.email) AS n
  FROM auth.users u
  WHERE EXISTS (
    SELECT 1 FROM public.user_roles r
    WHERE r.user_id = u.id AND r.role = 'user'
  )
),
ordered_games AS (
  SELECT
    fable_id,
    id AS game_id,
    row_number() OVER (
      PARTITION BY fable_id
      ORDER BY sort_order NULLS LAST, title
    ) AS rn,
    count(*) OVER (PARTITION BY fable_id) AS total_in_fable
  FROM public.fable_games
),
-- All games except the last one in each fable
games_to_complete AS (
  SELECT fable_id, game_id, rn, total_in_fable
  FROM ordered_games
  WHERE total_in_fable >= 2
    AND rn < total_in_fable
),
per_progress_game AS (
  SELECT
    sp.id AS progress_id,
    rs.n AS student_n,
    gtc.game_id,
    gtc.rn
  FROM public.student_progress sp
  JOIN ranked_students rs ON rs.user_id = sp.user_id
  JOIN games_to_complete gtc ON gtc.fable_id = sp.fable_id
),
aggregated AS (
  SELECT
    progress_id,
    jsonb_agg(game_id::text ORDER BY rn) AS games_completed,
    jsonb_object_agg(
      game_id::text,
      to_jsonb(1 + ((student_n * 3 + rn::int) % 5))
    ) AS game_stars,
    jsonb_object_agg(
      game_id::text,
      to_jsonb('2026-04-20T12:00:00+00'::text)
    ) AS game_completed_at,
    jsonb_object_agg(game_id::text, to_jsonb(1)) AS game_attempts,
    max(1 + ((student_n * 3 + rn::int) % 5)) AS max_stars
  FROM per_progress_game
  GROUP BY progress_id
)
UPDATE public.student_progress sp
SET
  video_watched = true,
  story_read = true,
  games_completed = a.games_completed,
  game_attempts = a.game_attempts,
  game_stars = a.game_stars,
  game_completed_at = a.game_completed_at,
  completed = false,
  stars = a.max_stars,
  created_at = '2026-04-20T12:00:00+00'::timestamptz,
  updated_at = '2026-04-20T12:00:00+00'::timestamptz
FROM aggregated a
WHERE sp.id = a.progress_id;

ALTER TABLE public.student_progress ENABLE TRIGGER update_student_progress_updated_at;

-- Verify (games_done should be total_games - 1)
SELECT
  u.email,
  f.title AS fable,
  (SELECT count(*) FROM public.fable_games fg WHERE fg.fable_id = f.id) AS total_exercises,
  jsonb_array_length(sp.games_completed) AS completed_count,
  sp.game_stars
FROM public.student_progress sp
JOIN auth.users u ON u.id = sp.user_id
JOIN public.fables f ON f.id = sp.fable_id
ORDER BY u.email, f.title
LIMIT 30;
