-- =============================================================================
-- Mark BOTH exercises completed for every student progress row; vary stars only.
-- Run in Supabase SQL Editor. Check the SELECT at the end for row counts.
-- =============================================================================

-- 1) DIAGNOSTIC (run first if unsure)
SELECT
  (SELECT count(*) FROM auth.users u
   JOIN public.user_roles r ON r.user_id = u.id AND r.role = 'user') AS students,
  (SELECT count(*) FROM public.student_progress) AS progress_rows,
  (SELECT count(*) FROM (
    SELECT fable_id FROM public.fable_games GROUP BY fable_id HAVING count(*) >= 2
  ) t) AS fables_with_2_games;

-- 2) UPDATE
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
fable_game_pair AS (
  SELECT
    fable_id,
    (array_agg(id ORDER BY sort_order NULLS LAST, title))[1] AS game1_id,
    (array_agg(id ORDER BY sort_order NULLS LAST, title))[2] AS game2_id
  FROM public.fable_games
  GROUP BY fable_id
  HAVING count(*) >= 2
),
to_update AS (
  SELECT
    sp.id,
    rs.n,
    gp.game1_id,
    gp.game2_id,
    1 + ((rs.n - 1) % 5) AS stars1,
    1 + (rs.n % 5) AS stars2
  FROM public.student_progress sp
  JOIN ranked_students rs ON rs.user_id = sp.user_id
  JOIN fable_game_pair gp ON gp.fable_id = sp.fable_id
)
UPDATE public.student_progress sp
SET
  video_watched = true,
  story_read = true,
  games_completed = jsonb_build_array(tu.game1_id::text, tu.game2_id::text),
  game_attempts = jsonb_build_object(tu.game1_id::text, 1, tu.game2_id::text, 1),
  game_stars = jsonb_build_object(
    tu.game1_id::text, tu.stars1,
    tu.game2_id::text, tu.stars2
  ),
  game_completed_at = jsonb_build_object(
    tu.game1_id::text, '2026-04-20T12:00:00+00',
    tu.game2_id::text, '2026-04-20T13:00:00+00'
  ),
  completed = true,
  stars = GREATEST(tu.stars1, tu.stars2),
  created_at = '2026-04-20T12:00:00+00'::timestamptz,
  updated_at = '2026-04-20T12:00:00+00'::timestamptz
FROM to_update tu
WHERE sp.id = tu.id;

ALTER TABLE public.student_progress ENABLE TRIGGER update_student_progress_updated_at;

-- 3) VERIFY (each row should show 2 completed games)
SELECT
  u.email,
  f.title AS fable,
  jsonb_array_length(sp.games_completed) AS games_done,
  sp.game_stars
FROM public.student_progress sp
JOIN auth.users u ON u.id = sp.user_id
JOIN public.fables f ON f.id = sp.fable_id
JOIN public.user_roles r ON r.user_id = u.id AND r.role = 'user'
ORDER BY u.email, f.title;
