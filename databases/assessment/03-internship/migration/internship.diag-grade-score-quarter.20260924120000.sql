-- ═══════════════════════════════════════════════════════════════════════════
-- کارورزی — تشخیص نمرات کل خارج از شبکهٔ ربعی سیدا (فقط SELECT / گزارش)
-- ═══════════════════════════════════════════════════════════════════════════
-- اعمال اصلاح داده:
--   databases/assessment/03-internship/migration/internship.backfill-grade-score-quarter.20260924123000.sql
--   یا:
--   cd services/assessment/03-internship
--   npm run backfill:grade-score-quarter -- --dry-run
--   npm run backfill:grade-score-quarter -- --apply
--
-- شبکهٔ مجاز برای continuous_score / final_score:
--   بخش اعشاری ∈ {۰, ۰٫۲۵, ۰٫۵۰, ۰٫۷۵}
-- ═══════════════════════════════════════════════════════════════════════════

\set ON_ERROR_STOP on

SELECT
  g.id AS grade_id,
  g.profile_id,
  g.operational_class_id,
  g.student_user_id,
  g.student_name,
  p.workflow_status,
  g.continuous_score,
  g.final_score,
  g.pass_status,
  g.competency_attained,
  g.target_synced_at IS NOT NULL AS was_target_synced,
  CASE
    WHEN g.continuous_score IS NOT NULL
         AND (ROUND(g.continuous_score * 100)::int % 100) NOT IN (0, 25, 50, 75)
      THEN true
    ELSE false
  END AS continuous_off_quarter,
  CASE
    WHEN g.final_score IS NOT NULL
         AND (ROUND(g.final_score * 100)::int % 100) NOT IN (0, 25, 50, 75)
      THEN true
    ELSE false
  END AS final_off_quarter
FROM internship.class_student_grades g
INNER JOIN internship.class_grade_profiles p ON p.id = g.profile_id
WHERE
  (
    g.continuous_score IS NOT NULL
    AND (ROUND(g.continuous_score * 100)::int % 100) NOT IN (0, 25, 50, 75)
  )
  OR (
    g.final_score IS NOT NULL
    AND (ROUND(g.final_score * 100)::int % 100) NOT IN (0, 25, 50, 75)
  )
ORDER BY p.workflow_status, g.updated_at DESC NULLS LAST;

SELECT
  COUNT(*) FILTER (
    WHERE (ROUND(continuous_score * 100)::int % 100) NOT IN (0, 25, 50, 75)
  ) AS continuous_off_quarter_count,
  COUNT(*) FILTER (
    WHERE (ROUND(final_score * 100)::int % 100) NOT IN (0, 25, 50, 75)
  ) AS final_off_quarter_count,
  COUNT(*) AS off_quarter_row_count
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
