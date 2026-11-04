-- ═══════════════════════════════════════════════════════════════════════════
-- کارورزی — اصلاح داده: نمرهٔ کل → شبکهٔ ربعی سیدا + اسنپ‌شات جدید
-- ═══════════════════════════════════════════════════════════════════════════
--
-- هدف:
--   continuous_score / final_score خارج از {۰, ۰٫۲۵, ۰٫۵۰, ۰٫۷۵} (یا ناهم‌خوان با
--   معیارهای ۱/۲/۳) را اصلاح کند؛ pass_status را با آستانهٔ ۱۲ هم‌تراز کند؛
--   برای هر پروفایل اصلاح‌شدهٔ نهایی/دارای اسنپ‌شات، version جدید بسازد
--   (اسنپ‌شات‌های قبلی دست‌نخورده می‌مانند).
--
-- ایمنی:
--   • پیش‌فرض dry-run (ROLLBACK)
--   • اعمال فقط با هر دو: internship_grade_quarter_apply=1 و
--     internship_grade_quarter_confirm=1
--   • idempotent
--   • advisory lock
--   • معیارهای جزئی و supervisor_score/workshop_score دست نخورده
--
-- ── پیش‌نمایش ──────────────────────────────────────────────────────────────
--   psql "$INTERNSHIP_DATABASE_URL" \
--     -f databases/assessment/03-internship/migration/internship.backfill-grade-score-quarter.20260924123000.sql
--
-- ── اعمال ──────────────────────────────────────────────────────────────────
--   psql "$INTERNSHIP_DATABASE_URL" \
--     -v internship_grade_quarter_apply=1 \
--     -v internship_grade_quarter_confirm=1 \
--     -f databases/assessment/03-internship/migration/internship.backfill-grade-score-quarter.20260924123000.sql
--
-- معادل TS (همان منطق):
--   npm run backfill:grade-score-quarter -- --dry-run | --apply
-- ═══════════════════════════════════════════════════════════════════════════

\set ON_ERROR_STOP on

\if :{?internship_grade_quarter_apply}
\else
\set internship_grade_quarter_apply 0
\endif

\if :{?internship_grade_quarter_confirm}
\else
\set internship_grade_quarter_confirm 0
\endif

BEGIN;

SELECT pg_advisory_xact_lock(hashtext('internship.backfill-grade-score-quarter.v1'));

SELECT set_config(
  'internship_grade_quarter_apply',
  CASE WHEN :'internship_grade_quarter_apply' = '1' THEN '1' ELSE '0' END,
  true
);
SELECT set_config(
  'internship_grade_quarter_confirm',
  CASE WHEN :'internship_grade_quarter_confirm' = '1' THEN '1' ELSE '0' END,
  true
);

DO $$
DECLARE
  v_apply text := COALESCE(current_setting('internship_grade_quarter_apply', true), '0');
  v_confirm text := COALESCE(current_setting('internship_grade_quarter_confirm', true), '0');
BEGIN
  RAISE NOTICE '── grade score quarter backfill ──';
  RAISE NOTICE 'internship_grade_quarter_apply = %', v_apply;
  RAISE NOTICE 'internship_grade_quarter_confirm = %', v_confirm;
  IF v_apply = '1' AND v_confirm <> '1' THEN
    RAISE EXCEPTION
      'ایمنی: برای اعمال واقعی هر دو flag لازم است: internship_grade_quarter_apply=1 و internship_grade_quarter_confirm=1';
  END IF;
END $$;

-- ── helpers ───────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION pg_temp.round_total_score_up(p_score numeric)
RETURNS numeric
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_clamped numeric;
  v_cents int;
  v_whole int;
  v_frac int;
BEGIN
  IF p_score IS NULL THEN
    RETURN 0;
  END IF;
  v_clamped := LEAST(20::numeric, GREATEST(0::numeric, p_score));
  v_cents := ROUND(v_clamped * 100)::int;
  v_whole := v_cents / 100;
  v_frac := v_cents - v_whole * 100;
  IF v_frac = 0 THEN
    RETURN v_whole::numeric;
  ELSIF v_frac <= 25 THEN
    RETURN LEAST(20::numeric, (v_whole::numeric + 0.25));
  ELSIF v_frac <= 50 THEN
    RETURN LEAST(20::numeric, (v_whole::numeric + 0.5));
  ELSIF v_frac <= 75 THEN
    RETURN LEAST(20::numeric, (v_whole::numeric + 0.75));
  ELSE
    RETURN LEAST(20::numeric, ((v_whole + 1)::numeric));
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION pg_temp.is_sida_quarter(p_score numeric)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT p_score IS NOT NULL
    AND (ROUND(p_score * 100)::int % 100) IN (0, 25, 50, 75);
$$;

CREATE OR REPLACE FUNCTION pg_temp.grade_level_ok(p_v smallint)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT p_v IS NOT NULL AND p_v BETWEEN 1 AND 3;
$$;

-- ── کاندیدها + مقدار after ────────────────────────────────────────────────
CREATE TEMP TABLE _gq_plan ON COMMIT DROP AS
WITH base AS (
  SELECT
    g.id AS grade_id,
    g.profile_id,
    g.operational_class_id,
    g.student_user_id,
    g.student_name,
    g.supervisor_tech,
    g.supervisor_report,
    g.supervisor_attendance,
    g.workshop_tech,
    g.workshop_attendance,
    g.competency_attained,
    g.supervisor_score,
    g.workshop_score,
    g.continuous_score AS before_continuous,
    g.final_score AS before_final,
    g.pass_status AS before_pass,
    p.workflow_status,
    p.school_org_path,
    p.course_permission_id,
    p.flow_instance_id,
    CASE
      WHEN pg_temp.grade_level_ok(g.supervisor_tech)
       AND pg_temp.grade_level_ok(g.supervisor_report)
       AND pg_temp.grade_level_ok(g.supervisor_attendance)
       AND pg_temp.grade_level_ok(g.workshop_tech)
       AND pg_temp.grade_level_ok(g.workshop_attendance)
       AND COALESCE(g.competency_attained, true) IS DISTINCT FROM false
      THEN true
      ELSE false
    END AS criteria_complete
  FROM internship.class_student_grades g
  INNER JOIN internship.class_grade_profiles p ON p.id = g.profile_id
  WHERE g.continuous_score IS NOT NULL OR g.final_score IS NOT NULL
),
calc AS (
  SELECT
    b.*,
    CASE
      WHEN b.competency_attained IS FALSE THEN
        pg_temp.round_total_score_up(COALESCE(b.before_continuous, 0))
      WHEN b.criteria_complete THEN
        pg_temp.round_total_score_up(
          LEAST(
            20::numeric,
            GREATEST(
              0::numeric,
              ROUND(((b.supervisor_tech + b.supervisor_report + b.supervisor_attendance) * 5::numeric / 3), 2)
              + ROUND(((b.workshop_tech + b.workshop_attendance) * 5::numeric / 6), 2)
            )
          )
        )
      WHEN b.before_continuous IS NOT NULL THEN
        pg_temp.round_total_score_up(b.before_continuous)
      ELSE NULL
    END AS after_continuous
  FROM base b
),
totals AS (
  SELECT
    c.*,
    CASE
      WHEN c.after_continuous IS NULL THEN NULL
      WHEN c.competency_attained IS FALSE THEN 0::numeric
      ELSE c.after_continuous
    END AS after_final,
    CASE
      WHEN c.after_continuous IS NULL THEN NULL
      WHEN c.competency_attained IS FALSE THEN 'fail'
      WHEN COALESCE(c.competency_attained, true) IS NOT FALSE
           AND c.after_continuous >= 12 THEN 'pass'
      ELSE 'fail'
    END AS after_pass,
    CASE
      WHEN c.criteria_complete THEN 'recompute'
      ELSE 'round_stored'
    END AS source
  FROM calc c
)
SELECT
  t.*,
  (COALESCE(t.before_pass, '') <> 'pass' AND t.after_pass = 'pass') AS pass_flipped_to_pass
FROM totals t
WHERE t.after_continuous IS NOT NULL
  AND (
    t.before_continuous IS NULL
    OR ABS(t.before_continuous - t.after_continuous) > 0.0000001
    OR t.before_final IS NULL
    OR ABS(COALESCE(t.before_final, -1) - t.after_final) > 0.0000001
    OR COALESCE(t.before_pass, '') IS DISTINCT FROM t.after_pass
    OR NOT pg_temp.is_sida_quarter(t.before_continuous)
    OR (t.before_final IS NOT NULL AND NOT pg_temp.is_sida_quarter(t.before_final))
  );

CREATE TEMP TABLE _gq_profiles ON COMMIT DROP AS
SELECT DISTINCT
  profile_id,
  operational_class_id,
  workflow_status,
  school_org_path,
  course_permission_id,
  flow_instance_id
FROM _gq_plan;

-- ── گزارش پیش‌نمایش ───────────────────────────────────────────────────────
\echo '=== PREVIEW: rows to fix ==='
SELECT
  grade_id,
  profile_id,
  student_user_id,
  student_name,
  source,
  before_continuous,
  after_continuous,
  before_final,
  after_final,
  before_pass,
  after_pass,
  pass_flipped_to_pass,
  workflow_status
FROM _gq_plan
ORDER BY profile_id, student_name, student_user_id;

\echo '=== PREVIEW: summary ==='
SELECT
  COUNT(*)::int AS rows_to_fix,
  COUNT(DISTINCT profile_id)::int AS profiles_affected,
  COUNT(*) FILTER (WHERE pass_flipped_to_pass)::int AS pass_flipped_to_pass
FROM _gq_plan;

-- ── UPDATE نمرات ──────────────────────────────────────────────────────────
UPDATE internship.class_student_grades g SET
  continuous_score = p.after_continuous,
  final_score = p.after_final,
  pass_status = p.after_pass,
  target_synced_at = NULL,
  updated_at = NOW()
FROM _gq_plan p
WHERE g.id = p.grade_id
  AND COALESCE(current_setting('internship_grade_quarter_apply', true), '0') = '1'
  AND COALESCE(current_setting('internship_grade_quarter_confirm', true), '0') = '1';

-- ── اسنپ‌شات جدید (فقط پروفایل‌های finalized یا دارای اسنپ‌شات قبلی) ───────
WITH eligible AS (
  SELECT pr.*
  FROM _gq_profiles pr
  WHERE pr.workflow_status = 'manager_approved'
     OR EXISTS (
       SELECT 1
       FROM internship.class_grade_finalized_snapshots s
       WHERE s.profile_id = pr.profile_id
     )
),
graded AS (
  SELECT
    g.profile_id,
    jsonb_agg(
      jsonb_build_object(
        'studentUserId', g.student_user_id,
        'studentName', g.student_name,
        'supervisor', jsonb_build_object(
          'tech', g.supervisor_tech,
          'report', g.supervisor_report,
          'attendance', g.supervisor_attendance,
          'score', g.supervisor_score
        ),
        'workshop', jsonb_build_object(
          'tech', g.workshop_tech,
          'attendance', g.workshop_attendance,
          'score', g.workshop_score
        ),
        'competencyAttained', g.competency_attained,
        'finalScore', g.final_score,
        'passStatus', g.pass_status
      )
      ORDER BY g.student_name, g.student_user_id
    ) AS grades,
    COUNT(*)::int AS student_count,
    COUNT(*) FILTER (WHERE g.pass_status = 'pass')::int AS pass_count,
    COUNT(*) FILTER (WHERE g.pass_status = 'fail')::int AS fail_count,
    CASE
      WHEN COUNT(*) = 0 THEN 0::numeric
      ELSE ROUND(AVG(COALESCE(g.final_score, 0))::numeric, 2)
    END AS avg_final
  FROM internship.class_student_grades g
  INNER JOIN eligible e ON e.profile_id = g.profile_id
  GROUP BY g.profile_id
),
versions AS (
  SELECT
    e.profile_id,
    e.operational_class_id,
    e.school_org_path,
    e.course_permission_id,
    e.flow_instance_id,
    COALESCE((
      SELECT MAX(s.version)
      FROM internship.class_grade_finalized_snapshots s
      WHERE s.profile_id = e.profile_id
    ), 0) + 1 AS next_version,
    (SELECT COUNT(*)::int FROM _gq_plan p WHERE p.profile_id = e.profile_id) AS fixed_row_count,
    (SELECT COUNT(*)::int FROM _gq_plan p WHERE p.profile_id = e.profile_id AND p.pass_flipped_to_pass) AS pass_flip_count
  FROM eligible e
)
INSERT INTO internship.class_grade_finalized_snapshots (
  profile_id,
  operational_class_id,
  version,
  approved_at,
  approved_by_user_id,
  school_org_path,
  course_permission_id,
  grades,
  summary,
  meta
)
SELECT
  v.profile_id,
  v.operational_class_id,
  v.next_version,
  NOW(),
  'system:score_quarter_backfill',
  COALESCE(v.school_org_path, ''),
  COALESCE(v.course_permission_id, ''),
  COALESCE(g.grades, '[]'::jsonb),
  jsonb_build_object(
    'studentCount', COALESCE(g.student_count, 0),
    'passCount', COALESCE(g.pass_count, 0),
    'failCount', COALESCE(g.fail_count, 0),
    'avgFinal', COALESCE(g.avg_final, 0)
  ),
  jsonb_build_object(
    'flowInstanceId', v.flow_instance_id,
    'scoringRulesVersion', 'appendix2-v1',
    'reason', 'score_quarter_backfill',
    'fixedRowCount', v.fixed_row_count,
    'passFlippedToPass', v.pass_flip_count,
    'revisionOfVersion', CASE WHEN v.next_version > 1 THEN v.next_version - 1 ELSE NULL END
  )
FROM versions v
LEFT JOIN graded g ON g.profile_id = v.profile_id
WHERE COALESCE(current_setting('internship_grade_quarter_apply', true), '0') = '1'
  AND COALESCE(current_setting('internship_grade_quarter_confirm', true), '0') = '1';

-- ── audit event per profile ───────────────────────────────────────────────
INSERT INTO internship.class_grade_events (
  profile_id,
  operational_class_id,
  action,
  actor_user_id,
  actor_role,
  from_status,
  to_status,
  comment,
  meta
)
SELECT
  pr.profile_id,
  pr.operational_class_id,
  'score_quarter_backfill',
  'system:score_quarter_backfill',
  'system',
  pr.workflow_status,
  pr.workflow_status,
  'اصلاح نمرهٔ کل به شبکهٔ ربعی سیدا (SQL backfill)',
  jsonb_build_object(
    'fixedRowCount', (SELECT COUNT(*)::int FROM _gq_plan p WHERE p.profile_id = pr.profile_id),
    'passFlippedToPass', (SELECT COUNT(*)::int FROM _gq_plan p WHERE p.profile_id = pr.profile_id AND p.pass_flipped_to_pass),
    'via', 'sql:internship.backfill-grade-score-quarter.20260924123000'
  )
FROM _gq_profiles pr
WHERE COALESCE(current_setting('internship_grade_quarter_apply', true), '0') = '1'
  AND COALESCE(current_setting('internship_grade_quarter_confirm', true), '0') = '1';

DO $$
DECLARE
  v_updated int;
  v_snaps int;
  v_events int;
BEGIN
  IF COALESCE(current_setting('internship_grade_quarter_apply', true), '0') <> '1' THEN
    RETURN;
  END IF;
  SELECT COUNT(*)::int INTO v_updated FROM _gq_plan;
  SELECT COUNT(*)::int INTO v_snaps
  FROM internship.class_grade_finalized_snapshots s
  WHERE s.approved_by_user_id = 'system:score_quarter_backfill'
    AND s.meta->>'reason' = 'score_quarter_backfill'
    AND s.approved_at >= NOW() - interval '5 minutes';
  SELECT COUNT(*)::int INTO v_events
  FROM internship.class_grade_events e
  WHERE e.action = 'score_quarter_backfill'
    AND e.meta->>'via' = 'sql:internship.backfill-grade-score-quarter.20260924123000'
    AND e.created_at >= NOW() - interval '5 minutes';
  RAISE NOTICE 'Planned rows in this batch: %', v_updated;
  RAISE NOTICE 'Snapshots created (approx recent): %', v_snaps;
  RAISE NOTICE 'Events created (approx recent): %', v_events;
END $$;

\if :internship_grade_quarter_apply = 1
\if :internship_grade_quarter_confirm = 1
COMMIT;
\echo 'COMMIT — grade quarter backfill applied.'
\else
ROLLBACK;
\echo 'ROLLBACK — apply=1 but confirm≠1. Re-run with internship_grade_quarter_confirm=1 after preview.'
\endif
\else
ROLLBACK;
\echo 'ROLLBACK — dry-run only. Re-run with internship_grade_quarter_apply=1 and internship_grade_quarter_confirm=1 to apply.'
\endif

-- ── POST-CHECK: باقی‌ماندهٔ خارج از ربع ───────────────────────────────────
\echo '=== POST-CHECK: remaining off-quarter totals ==='
SELECT COUNT(*)::int AS remaining_off_quarter_rows
FROM internship.class_student_grades
WHERE
  (
    continuous_score IS NOT NULL
    AND (ROUND(continuous_score * 100)::int % 100) NOT IN (0, 25, 50, 75)
  )
  OR (
    final_score IS NOT NULL
    AND (ROUND(final_score * 100)::int % 100) NOT IN (0, 25, 50, 75)
  );
