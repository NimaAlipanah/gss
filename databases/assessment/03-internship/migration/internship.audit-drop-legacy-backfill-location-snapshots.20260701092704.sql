-- Audit/repair: internship schema
-- 1) حذف جدول legacy (جایگزین: major_internship_catalog)
-- 2) backfill finalized_internship_locations برای محل‌های approved بدون snapshot
-- 3) backfill location_registration_events برای ردیف‌های بدون لاگ
--
-- اجرا:
--   psql -h localhost -U postgres -d internship -f databases/internship-audit-drop-legacy-and-backfill-location-snapshots.sql

BEGIN;

-- ── 1) Legacy table (اگر هنوز مانده) ───────────────────────
DROP TABLE IF EXISTS internship.sida_majors;

-- ── 2) Snapshot نهایی محل تأییدشده ─────────────────────────
INSERT INTO internship.finalized_internship_locations (
  registration_id,
  flow_instance_id,
  student_user_id,
  school_org_path,
  academic_year,
  location_scope,
  approval_code,
  channel,
  meta,
  finalized_at,
  created_at,
  updated_at
)
SELECT
  r.id,
  NULLIF(r.flow_instance_id, ''),
  r.student_user_id,
  r.school_org_path,
  COALESCE(
    NULLIF(TRIM(r.form_data->>'academicYear'), ''),
    (EXTRACT(YEAR FROM NOW())::int - 621)::text
  ),
  CASE
    WHEN NULLIF(TRIM(r.form_data->>'workplaceLocationScope'), '') = 'inside_school' THEN 'inside_school'
    WHEN NULLIF(TRIM(r.form_data->>'placementMode'), '') = 'inside_school_classify' THEN 'inside_school'
    WHEN NULLIF(TRIM(r.form_data->>'workplaceLocationScope'), '') = 'outside_school' THEN 'outside_school'
    ELSE 'outside_school'
  END,
  COALESCE(
    NULLIF(TRIM(r.form_data->>'approvalCode'), ''),
    NULLIF(TRIM(r.tracking_code), ''),
    'LOC-' || UPPER(SUBSTRING(REPLACE(r.id::text, '-', '') FROM 1 FOR 8))
  ),
  CASE WHEN r.assigned_by_manager THEN 'MANAGER_ASSIGNED' ELSE 'STUDENT_SELF' END,
  jsonb_build_object(
    'schemaVersion', 1,
    'channel', CASE WHEN r.assigned_by_manager THEN 'MANAGER_ASSIGNED' ELSE 'STUDENT_SELF' END,
    'registrationId', r.id,
    'flowInstanceId', r.flow_instance_id,
    'flowKey', r.flow_key,
    'studentUserId', r.student_user_id,
    'studentName', r.student_name,
    'nationalId', COALESCE(NULLIF(TRIM(r.form_data->>'nationalId'), ''), NULLIF(TRIM(r.form_data->>'natCode'), '')),
    'schoolOrgPath', r.school_org_path,
    'school', r.school,
    'province', r.province,
    'region', r.region,
    'major', NULLIF(TRIM(r.form_data->>'major'), ''),
    'grade', NULLIF(TRIM(r.form_data->>'grade'), ''),
    'orgName', COALESCE(NULLIF(TRIM(r.org_name), ''), NULLIF(TRIM(r.form_data->>'orgName'), '')),
    'orgType', COALESCE(NULLIF(TRIM(r.org_type), ''), NULLIF(TRIM(r.form_data->>'orgType'), '')),
    'locationScope',
      CASE
        WHEN NULLIF(TRIM(r.form_data->>'workplaceLocationScope'), '') = 'inside_school' THEN 'inside_school'
        WHEN NULLIF(TRIM(r.form_data->>'placementMode'), '') = 'inside_school_classify' THEN 'inside_school'
        ELSE 'outside_school'
      END,
    'approvalCode', COALESCE(
      NULLIF(TRIM(r.form_data->>'approvalCode'), ''),
      NULLIF(TRIM(r.tracking_code), ''),
      'LOC-' || UPPER(SUBSTRING(REPLACE(r.id::text, '-', '') FROM 1 FOR 8))
    ),
    'managerDecisionBy', r.manager_decision_by,
    'managerDecisionAt', r.manager_decision_at,
    'assignedByManager', r.assigned_by_manager,
    'locationFormData', COALESCE(r.form_data, '{}'::jsonb),
    'finalizedAt', COALESCE(r.manager_decision_at, r.updated_at, NOW()),
    'backfilled', true
  ),
  COALESCE(r.manager_decision_at, r.updated_at, NOW()),
  NOW(),
  NOW()
FROM internship.location_registrations r
WHERE r.status = 'approved'
  AND NOT EXISTS (
    SELECT 1 FROM internship.finalized_internship_locations f WHERE f.registration_id = r.id
  );

UPDATE internship.location_registrations r
SET tracking_code = f.approval_code,
    updated_at = NOW()
FROM internship.finalized_internship_locations f
WHERE f.registration_id = r.id
  AND (r.tracking_code IS NULL OR TRIM(r.tracking_code) = '')
  AND TRIM(f.approval_code) <> '';

-- ── 3) رویدادهای گردش کار (حداقل submitted + approved) ─────
INSERT INTO internship.location_registration_events (
  registration_id, action, actor_user_id, actor_role, from_status, to_status, comment, created_at
)
SELECT
  r.id,
  CASE WHEN r.assigned_by_manager THEN 'manager_assigned' ELSE 'submitted' END,
  CASE WHEN r.assigned_by_manager THEN r.manager_decision_by ELSE r.student_user_id END,
  CASE WHEN r.assigned_by_manager THEN 'manager' ELSE 'student' END,
  'draft',
  'submitted',
  '',
  COALESCE(r.created_at, NOW())
FROM internship.location_registrations r
WHERE r.status <> 'draft'
  AND NOT EXISTS (
    SELECT 1 FROM internship.location_registration_events e WHERE e.registration_id = r.id
  );

INSERT INTO internship.location_registration_events (
  registration_id, action, actor_user_id, actor_role, from_status, to_status, comment, created_at
)
SELECT
  r.id,
  'approved',
  r.manager_decision_by,
  'manager',
  'submitted',
  'approved',
  COALESCE(NULLIF(TRIM(r.manager_decision_note), ''), NULLIF(TRIM(r.form_data->>'managerName'), ''), ''),
  COALESCE(r.manager_decision_at, r.updated_at, NOW())
FROM internship.location_registrations r
WHERE r.status = 'approved'
  AND NOT EXISTS (
    SELECT 1 FROM internship.location_registration_events e
    WHERE e.registration_id = r.id AND e.action = 'approved'
  );

COMMIT;

-- ── تأیید سریع ─────────────────────────────────────────────
-- SELECT COUNT(*) FROM internship.finalized_internship_locations;
-- SELECT COUNT(*) FROM internship.location_registration_events;
-- SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='internship' AND table_name='sida_majors';
