-- =============================================================================
-- Seed 20 student accounts + startup progress (run in Supabase SQL Editor)
-- Password for all: 123456
--
-- Prerequisites:
--   1. Run migration: supabase/migrations/20260526120000_add_per_game_progress.sql
--   2. Your DB must contain these fables (titles matched loosely):
--        - Les deux abeilles  (or "abeuilles")
--        - L'écureuil et l'escargot
--        - La dispute des animaux
--      Each fable should have at least 2 games in fable_games (sort_order 0, 1).
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- -----------------------------------------------------------------------------
-- 1) Create auth users eleve1@gmail.com … eleve20@gmail.com
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  i int;
  v_email text;
  v_uid uuid;
BEGIN
  FOR i IN 1..20 LOOP
    v_email := 'eleve' || i || '@gmail.com';

    IF EXISTS (SELECT 1 FROM auth.users WHERE email = v_email) THEN
      CONTINUE;
    END IF;

    v_uid := gen_random_uuid();

    INSERT INTO auth.users (
      instance_id,
      id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,
      confirmation_token,
      recovery_token,
      email_change_token_new,
      email_change,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      is_super_admin
    ) VALUES (
      '00000000-0000-0000-0000-000000000000',
      v_uid,
      'authenticated',
      'authenticated',
      v_email,
      crypt('123456', gen_salt('bf')),
      now(),
      '',
      '',
      '',
      '',
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('display_name', 'Élève ' || i),
      now(),
      now(),
      false
    );

    -- Triggers normally create profile + user_roles; ensure display_name if missing
    UPDATE public.profiles
    SET display_name = 'Élève ' || i
    WHERE user_id = v_uid;
  END LOOP;
END $$;

-- -----------------------------------------------------------------------------
-- 2) Seed student_progress (same 3 fables for every student, varied game stars)
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  v_student record;
  v_fable record;
  v_game1 uuid;
  v_game2 uuid;
  v_idx int := 0;
  v_stars1 int;
  v_stars2 int;
  v_complete2 boolean;
  v_seed_date timestamptz := '2026-04-20T12:00:00+00'::timestamptz;
BEGIN
  -- Resolve the 3 fables (first match per group)
  CREATE TEMP TABLE IF NOT EXISTS _seed_fables (
    slot int PRIMARY KEY,
    fable_id uuid NOT NULL
  ) ON COMMIT DROP;

  TRUNCATE _seed_fables;

  INSERT INTO _seed_fables (slot, fable_id)
  SELECT 1, id FROM public.fables
  WHERE title ILIKE '%deux abe%' OR title ILIKE '%abeuilles%'
  ORDER BY title LIMIT 1;

  INSERT INTO _seed_fables (slot, fable_id)
  SELECT 2, id FROM public.fables
  WHERE title ILIKE '%écureuil%' OR title ILIKE '%ecureuil%'
  ORDER BY title LIMIT 1;

  INSERT INTO _seed_fables (slot, fable_id)
  SELECT 3, id FROM public.fables
  WHERE title ILIKE '%dispute des animaux%'
  ORDER BY title LIMIT 1;

  IF (SELECT count(*) FROM _seed_fables) < 3 THEN
    RAISE EXCEPTION 'Could not find all 3 fables. Found % row(s). Add fables or fix title patterns in this script.',
      (SELECT count(*) FROM _seed_fables);
  END IF;

  FOR v_student IN
    SELECT u.id AS user_id, row_number() OVER (ORDER BY u.email) AS n
    FROM auth.users u
    JOIN public.user_roles r ON r.user_id = u.id AND r.role = 'user'
    WHERE u.email LIKE 'eleve%@gmail.com'
    ORDER BY u.email
  LOOP
    v_idx := v_student.n;

    -- Vary stars by student number (1–5)
    v_stars1 := 1 + ((v_idx - 1) % 5);
    v_stars2 := 1 + (v_idx % 5);
    v_complete2 := true; -- both exercises completed; stars vary per student

    FOR v_fable IN SELECT slot, fable_id FROM _seed_fables ORDER BY slot LOOP
      SELECT id INTO v_game1 FROM public.fable_games
      WHERE fable_id = v_fable.fable_id ORDER BY sort_order, title LIMIT 1 OFFSET 0;

      SELECT id INTO v_game2 FROM public.fable_games
      WHERE fable_id = v_fable.fable_id ORDER BY sort_order, title LIMIT 1 OFFSET 1;

      IF v_game1 IS NULL THEN
        RAISE NOTICE 'Fable slot % has no games — skipping games for user %', v_fable.slot, v_student.user_id;
        CONTINUE;
      END IF;

      INSERT INTO public.student_progress (
        user_id,
        fable_id,
        video_watched,
        story_read,
        games_completed,
        game_attempts,
        game_stars,
        game_completed_at,
        completed,
        stars,
        created_at,
        updated_at
      ) VALUES (
        v_student.user_id,
        v_fable.fable_id,
        true,
        true,
        CASE
          WHEN v_game2 IS NOT NULL AND v_complete2 THEN jsonb_build_array(v_game1::text, v_game2::text)
          ELSE jsonb_build_array(v_game1::text)
        END,
        CASE
          WHEN v_game2 IS NOT NULL AND v_complete2 THEN jsonb_build_object(v_game1::text, 1, v_game2::text, 1)
          ELSE jsonb_build_object(v_game1::text, 1)
        END,
        CASE
          WHEN v_game2 IS NOT NULL AND v_complete2 THEN
            jsonb_build_object(v_game1::text, v_stars1, v_game2::text, v_stars2)
          ELSE
            jsonb_build_object(v_game1::text, v_stars1)
        END,
        CASE
          WHEN v_game2 IS NOT NULL AND v_complete2 THEN
            jsonb_build_object(
              v_game1::text, (v_seed_date AT TIME ZONE 'UTC')::text,
              v_game2::text, ((v_seed_date + interval '1 hour') AT TIME ZONE 'UTC')::text
            )
          ELSE
            jsonb_build_object(v_game1::text, (v_seed_date AT TIME ZONE 'UTC')::text)
        END,
        v_game2 IS NOT NULL AND v_complete2,
        GREATEST(v_stars1, CASE WHEN v_complete2 THEN v_stars2 ELSE v_stars1 END),
        v_seed_date,
        v_seed_date
      )
      ON CONFLICT (user_id, fable_id) DO UPDATE SET
        video_watched = EXCLUDED.video_watched,
        story_read = EXCLUDED.story_read,
        games_completed = EXCLUDED.games_completed,
        game_attempts = EXCLUDED.game_attempts,
        game_stars = EXCLUDED.game_stars,
        game_completed_at = EXCLUDED.game_completed_at,
        completed = EXCLUDED.completed,
        stars = EXCLUDED.stars,
        updated_at = EXCLUDED.updated_at;
    END LOOP;
  END LOOP;
END $$;

-- Fix dates (disable trigger — it otherwise forces updated_at = now())
ALTER TABLE public.student_progress DISABLE TRIGGER update_student_progress_updated_at;

UPDATE public.student_progress sp
SET
  created_at = '2026-04-20T12:00:00+00'::timestamptz,
  updated_at = '2026-04-20T12:00:00+00'::timestamptz,
  game_completed_at = COALESCE(
    (
      SELECT jsonb_object_agg(e.key, to_jsonb('2026-04-20T12:00:00+00'::text))
      FROM jsonb_each_text(COALESCE(sp.game_completed_at, '{}'::jsonb)) AS e(key, value)
    ),
    '{}'::jsonb
  )
WHERE sp.user_id IN (
  SELECT id FROM auth.users WHERE email LIKE 'eleve%@gmail.com'
);

ALTER TABLE public.student_progress ENABLE TRIGGER update_student_progress_updated_at;

-- Quick check
SELECT u.email, p.display_name, COUNT(sp.id) AS fables_started
FROM auth.users u
LEFT JOIN public.profiles p ON p.user_id = u.id
LEFT JOIN public.student_progress sp ON sp.user_id = u.id
WHERE u.email LIKE 'eleve%@gmail.com'
GROUP BY u.email, p.display_name
ORDER BY u.email;
