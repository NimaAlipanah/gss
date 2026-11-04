-- اسنپ‌شات نسخه‌دار تأیید منطقه برای تخصیص ساعت عوامل اداری.
-- Idempotent — جدول append-only؛ نسخهٔ قبلی UPDATE/DELETE نمی‌شود.
-- Target DB: internship

CREATE TABLE IF NOT EXISTS internship.course_staff_approved_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES internship.course_staff_assignment_profiles(id) ON DELETE CASCADE,
  version INT NOT NULL,
  approved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  approved_by_user_id TEXT NOT NULL DEFAULT '',
  school_org_path TEXT NOT NULL DEFAULT '',
  course_permission_id TEXT NOT NULL DEFAULT '',
  lines JSONB NOT NULL DEFAULT '[]'::jsonb,
  hour_cap JSONB NOT NULL DEFAULT '{}'::jsonb,
  summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (profile_id, version)
);

CREATE INDEX IF NOT EXISTS idx_csas_profile_version
  ON internship.course_staff_approved_snapshots (profile_id, version DESC);

CREATE INDEX IF NOT EXISTS idx_csas_school_approved
  ON internship.course_staff_approved_snapshots (school_org_path, approved_at DESC);

COMMENT ON TABLE internship.course_staff_approved_snapshots IS
  'اسنپ‌شات نسخه‌دار تأیید منطقه برای تخصیص ساعت — فقط INSERT؛ نسخهٔ قبلی پاک نمی‌شود';

-- پرونده‌های از قبل تأییدشده: نسخهٔ ۱ را از سند فعلی بساز (بدون overwrite اگر سطری هست)
INSERT INTO internship.course_staff_approved_snapshots (
  profile_id,
  version,
  approved_at,
  approved_by_user_id,
  school_org_path,
  course_permission_id,
  lines,
  hour_cap,
  summary,
  meta
)
SELECT
  p.id,
  1,
  COALESCE(p.region_decided_at, p.updated_at, NOW()),
  COALESCE(NULLIF(BTRIM(p.region_reviewer_user_id), ''), ''),
  p.school_org_path,
  p.course_permission_id,
  COALESCE(
    CASE
      WHEN jsonb_typeof(p.form_data -> 'approvedAssignment' -> 'adminStaff') = 'array'
        THEN p.form_data -> 'approvedAssignment' -> 'adminStaff'
      ELSE NULL
    END,
    (
      SELECT COALESCE(
        jsonb_agg(
          jsonb_build_object(
            'personnelId', a.personnel_id,
            'personnelPosition', a.personnel_position,
            'employeeId', COALESCE(a.employee_id, ''),
            'allocatedHours', a.allocated_hours,
            'assignmentId', a.id,
            'status', a.status
          )
          ORDER BY a.assigned_at, a.id
        ),
        '[]'::jsonb
      )
      FROM internship.course_admin_staff_assignments a
      WHERE a.status = 'active'
        AND (
          a.profile_id = p.id
          OR (
            a.course_permission_id = p.course_permission_id
            AND a.school_org_path = p.school_org_path
          )
        )
    )
  ),
  COALESCE(
    CASE
      WHEN jsonb_typeof(p.form_data -> 'approvedAssignment' -> 'hourCap') = 'object'
        THEN p.form_data -> 'approvedAssignment' -> 'hourCap'
      ELSE NULL
    END,
    jsonb_build_object(
      'inside', p.hour_cap_inside,
      'outside', p.hour_cap_outside,
      'total', p.hour_cap_total,
      'allocated', p.hour_cap_allocated,
      'individualCap', p.individual_hour_cap,
      'formulaVersion', p.hour_cap_formula_version
    )
  ),
  jsonb_build_object(
    'lineCount',
    CASE
      WHEN jsonb_typeof(p.form_data -> 'approvedAssignment' -> 'adminStaff') = 'array'
        THEN jsonb_array_length(p.form_data -> 'approvedAssignment' -> 'adminStaff')
      ELSE (
        SELECT COUNT(*)::int
        FROM internship.course_admin_staff_assignments a
        WHERE a.status = 'active'
          AND (
            a.profile_id = p.id
            OR (
              a.course_permission_id = p.course_permission_id
              AND a.school_org_path = p.school_org_path
            )
          )
      )
    END,
    'allocatedHours', COALESCE(p.hour_cap_allocated, 0)
  ),
  jsonb_build_object(
    'preservedOnMigration', true,
    'regionComment', COALESCE(p.region_comment, ''),
    'sourceWorkflowStatus', p.workflow_status
  )
FROM internship.course_staff_assignment_profiles p
WHERE p.workflow_status IN ('region_approved', 'submitted_to_hrm', 'hrm_approved_locked')
  AND NOT EXISTS (
    SELECT 1
    FROM internship.course_staff_approved_snapshots s
    WHERE s.profile_id = p.id
  );

UPDATE internship.course_staff_assignment_profiles p
SET
  form_data = COALESCE(p.form_data, '{}'::jsonb)
    || jsonb_build_object('officialSnapshotVersion', 1),
  updated_at = NOW()
WHERE p.workflow_status IN ('region_approved', 'submitted_to_hrm', 'hrm_approved_locked')
  AND EXISTS (
    SELECT 1
    FROM internship.course_staff_approved_snapshots s
    WHERE s.profile_id = p.id AND s.version = 1
  )
  AND COALESCE(NULLIF(BTRIM(p.form_data ->> 'officialSnapshotVersion'), ''), '0') = '0';
