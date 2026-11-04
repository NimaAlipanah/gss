-- ═══════════════════════════════════════════════════════════════════════════
-- کارورزی — backfill امن: draft → submitted برای ثبت‌محل‌های تکمیل‌شده
-- ═══════════════════════════════════════════════════════════════════════════
--
-- هدف: فقط پیش‌نویس‌هایی که هنرجو عملاً فرم را تکمیل کرده (مثل submit نهایی UI)
--       ولی به‌خاطر باگ قدیمی هنوز status='draft' مانده‌اند → submitted شوند.
--
-- ایمنی:
--   • پیش‌فرض dry-run (ROLLBACK) — هیچ UPDATE/INSERT واقعی نمی‌زند
--   • اعمال واقعی فقط با هر دو flag: internship_backfill_apply=1 و internship_backfill_confirm=1
--   • فقط status='draft' — submitted/approved/returned/rejected هرگز لمس نمی‌شوند
--   • ردیف‌هایی که قبلاً event submitted/resubmitted دارند skip می‌شوند
--   • idempotent: دوباره اجرا = فقط باقی‌مانده‌های eligible
--   • optional batch: internship_backfill_limit=N
--   • advisory lock برای جلوگیری از اجرای هم‌زمان
--
-- معیار «تکمیل‌شده» (هم‌راستا با InternshipLocationPage submitFinal — محافظه‌کارانه):
--   • assigned_by_manager = false
--   • studentConfirmed + parentInfoConfirmed
--   • org_name / orgType / activityField / orgAddress / orgPhone
--   • supervisor نام + نام‌خانوادگی + سمت + تلفن (کد ملی سرپرست اختیاری؛ اگر هست ۱۰ رقم)
--   • رضایت‌نامه (consentLetterName / consentFileUrl / consentStorageKey / consentFileData)
--   • wizardStep >= 6 (مرحله بازبینی/ارسال)
--   • school_org_path پر (برای مسیریابی مدیر)
--
-- ── پیش‌نمایش (بدون نوشتن) ───────────────────────────────────────────────
--   psql "$INTERNSHIP_DATABASE_URL" -f databases/internship-backfill-location-drafts-to-submitted.sql
--
-- ── اعمال واقعی (بعد از بررسی خروجی preview) ───────────────────────────
--   psql "$INTERNSHIP_DATABASE_URL" \
--     -v internship_backfill_apply=1 \
--     -v internship_backfill_confirm=1 \
--     -f databases/internship-backfill-location-drafts-to-submitted.sql
--
-- ── اعمال batch (مثلاً ۵۰۰۰ ردیف در هر اجرا) ─────────────────────────────
--   psql "$INTERNSHIP_DATABASE_URL" \
--     -v internship_backfill_apply=1 \
--     -v internship_backfill_confirm=1 \
--     -v internship_backfill_limit=5000 \
--     -f databases/internship-backfill-location-drafts-to-submitted.sql
--
-- پیشنهاد: اول staging؛ سپس prod با preview؛ سپس apply با limit تا چند batch.
-- ═══════════════════════════════════════════════════════════════════════════

\set ON_ERROR_STOP on

\if :{?internship_backfill_apply}
\else
\set internship_backfill_apply 0
\endif

\if :{?internship_backfill_confirm}
\else
\set internship_backfill_confirm 0
\endif

\if :{?internship_backfill_limit}
\else
\set internship_backfill_limit 0
\endif

-- ── helpers (فقط این session) ─────────────────────────────────────────────
CREATE OR REPLACE FUNCTION pg_temp.internship_fd_str(p_form_data jsonb, p_key text)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT BTRIM(COALESCE(p_form_data ->> p_key, ''));
$$;

CREATE OR REPLACE FUNCTION pg_temp.internship_fd_bool(p_form_data jsonb, p_key text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT
    COALESCE((p_form_data -> p_key) = 'true'::jsonb, false)
    OR lower(pg_temp.internship_fd_str(p_form_data, p_key)) IN ('true', '1', 'yes', 't');
$$;

CREATE OR REPLACE FUNCTION pg_temp.internship_fd_int(p_form_data jsonb, p_key text, p_default int)
RETURNS int
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT COALESCE(
    NULLIF(regexp_replace(pg_temp.internship_fd_str(p_form_data, p_key), '[^0-9-]', '', 'g'), '')::int,
    p_default
  );
$$;

CREATE OR REPLACE FUNCTION pg_temp.internship_has_consent(p_form_data jsonb)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT
    NULLIF(pg_temp.internship_fd_str(p_form_data, 'consentLetterName'), '') IS NOT NULL
    OR NULLIF(pg_temp.internship_fd_str(p_form_data, 'consentFileUrl'), '') IS NOT NULL
    OR NULLIF(pg_temp.internship_fd_str(p_form_data, 'consentStorageKey'), '') IS NOT NULL
    OR NULLIF(pg_temp.internship_fd_str(p_form_data, 'consentFileData'), '') IS NOT NULL;
$$;

CREATE OR REPLACE FUNCTION pg_temp.internship_supervisor_nat_ok(p_form_data jsonb)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT
    CASE
      WHEN NULLIF(
        regexp_replace(pg_temp.internship_fd_str(p_form_data, 'supervisorNationalId'), '[^0-9]', '', 'g'),
        ''
      ) IS NULL THEN true
      ELSE length(
        regexp_replace(pg_temp.internship_fd_str(p_form_data, 'supervisorNationalId'), '[^0-9]', '', 'g')
      ) = 10
    END;
$$;

CREATE OR REPLACE FUNCTION pg_temp.internship_backfill_is_eligible_draft(
  p_status text,
  p_assigned_by_manager boolean,
  p_org_name text,
  p_school_org_path text,
  p_form_data jsonb
) RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT
    BTRIM(COALESCE(p_status, '')) = 'draft'
    AND COALESCE(p_assigned_by_manager, false) = false
    AND NULLIF(BTRIM(COALESCE(p_school_org_path, '')), '') IS NOT NULL
    AND NULLIF(
      BTRIM(COALESCE(p_org_name, pg_temp.internship_fd_str(p_form_data, 'orgName'), '')),
      ''
    ) IS NOT NULL
    AND NULLIF(pg_temp.internship_fd_str(p_form_data, 'orgType'), '') IS NOT NULL
    AND NULLIF(pg_temp.internship_fd_str(p_form_data, 'activityField'), '') IS NOT NULL
    AND length(pg_temp.internship_fd_str(p_form_data, 'orgAddress')) >= 12
    AND pg_temp.internship_fd_str(p_form_data, 'orgPhone') ~ '^0[0-9]{10}$'
    AND NULLIF(pg_temp.internship_fd_str(p_form_data, 'supervisorFirstName'), '') IS NOT NULL
    AND NULLIF(pg_temp.internship_fd_str(p_form_data, 'supervisorLastName'), '') IS NOT NULL
    AND NULLIF(pg_temp.internship_fd_str(p_form_data, 'supervisorRole'), '') IS NOT NULL
    AND pg_temp.internship_fd_str(p_form_data, 'supervisorPhone') ~ '^0[0-9]{10}$'
    AND pg_temp.internship_supervisor_nat_ok(p_form_data)
    AND pg_temp.internship_fd_bool(p_form_data, 'studentConfirmed') = true
    AND pg_temp.internship_fd_bool(p_form_data, 'parentInfoConfirmed') = true
    AND pg_temp.internship_has_consent(p_form_data)
    AND pg_temp.internship_fd_int(p_form_data, 'wizardStep', -1) >= 6
    AND (
      NULLIF(pg_temp.internship_fd_str(p_form_data, 'provinceOrgPath'), '') IS NOT NULL
      OR NULLIF(pg_temp.internship_fd_str(p_form_data, 'province'), '') IS NOT NULL
    )
    AND (
      NULLIF(pg_temp.internship_fd_str(p_form_data, 'regionOrgPath'), '') IS NOT NULL
      OR NULLIF(pg_temp.internship_fd_str(p_form_data, 'region'), '') IS NOT NULL
    );
$$;

CREATE OR REPLACE FUNCTION pg_temp.internship_backfill_skip_reason(
  p_status text,
  p_assigned_by_manager boolean,
  p_org_name text,
  p_school_org_path text,
  p_form_data jsonb,
  p_has_submitted_event boolean
) RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN BTRIM(COALESCE(p_status, '')) <> 'draft' THEN 'not_draft'
    WHEN COALESCE(p_assigned_by_manager, false) = true THEN 'manager_assigned'
    WHEN p_has_submitted_event THEN 'already_has_submitted_event'
    WHEN NULLIF(BTRIM(COALESCE(p_school_org_path, '')), '') IS NULL THEN 'missing_school_org_path'
    WHEN NULLIF(
      BTRIM(COALESCE(p_org_name, pg_temp.internship_fd_str(p_form_data, 'orgName'), '')),
      ''
    ) IS NULL THEN 'missing_org_name'
    WHEN NULLIF(pg_temp.internship_fd_str(p_form_data, 'orgType'), '') IS NULL THEN 'missing_org_type'
    WHEN NULLIF(pg_temp.internship_fd_str(p_form_data, 'activityField'), '') IS NULL THEN 'missing_activity_field'
    WHEN length(pg_temp.internship_fd_str(p_form_data, 'orgAddress')) < 12 THEN 'missing_or_short_org_address'
    WHEN pg_temp.internship_fd_str(p_form_data, 'orgPhone') !~ '^0[0-9]{10}$' THEN 'invalid_org_phone'
    WHEN NULLIF(pg_temp.internship_fd_str(p_form_data, 'supervisorFirstName'), '') IS NULL THEN 'missing_supervisor_first_name'
    WHEN NULLIF(pg_temp.internship_fd_str(p_form_data, 'supervisorLastName'), '') IS NULL THEN 'missing_supervisor_last_name'
    WHEN NULLIF(pg_temp.internship_fd_str(p_form_data, 'supervisorRole'), '') IS NULL THEN 'missing_supervisor_role'
    WHEN pg_temp.internship_fd_str(p_form_data, 'supervisorPhone') !~ '^0[0-9]{10}$' THEN 'invalid_supervisor_phone'
    WHEN NOT pg_temp.internship_supervisor_nat_ok(p_form_data) THEN 'invalid_supervisor_national_id'
    WHEN pg_temp.internship_fd_bool(p_form_data, 'studentConfirmed') <> true THEN 'student_not_confirmed'
    WHEN pg_temp.internship_fd_bool(p_form_data, 'parentInfoConfirmed') <> true THEN 'parent_not_confirmed'
    WHEN NOT pg_temp.internship_has_consent(p_form_data) THEN 'missing_consent'
    WHEN pg_temp.internship_fd_int(p_form_data, 'wizardStep', -1) < 6 THEN 'wizard_step_incomplete'
    WHEN NULLIF(pg_temp.internship_fd_str(p_form_data, 'provinceOrgPath'), '') IS NULL
      AND NULLIF(pg_temp.internship_fd_str(p_form_data, 'province'), '') IS NULL THEN 'missing_province'
    WHEN NULLIF(pg_temp.internship_fd_str(p_form_data, 'regionOrgPath'), '') IS NULL
      AND NULLIF(pg_temp.internship_fd_str(p_form_data, 'region'), '') IS NULL THEN 'missing_region'
    ELSE 'eligible'
  END;
$$;

-- ── PREVIEW: شمارش کلی ───────────────────────────────────────────────────
SELECT
  COUNT(*) FILTER (WHERE BTRIM(COALESCE(r.status, '')) = 'draft') AS all_draft_rows,
  COUNT(*) FILTER (
    WHERE pg_temp.internship_backfill_is_eligible_draft(
      r.status, r.assigned_by_manager, r.org_name, r.school_org_path, r.form_data
    )
    AND NOT EXISTS (
      SELECT 1
      FROM internship.location_registration_events e
      WHERE e.registration_id = r.id
        AND e.action IN ('submitted', 'resubmitted', 'dev_reset_to_submitted')
    )
  ) AS eligible_draft_rows,
  COUNT(*) AS total_rows
FROM internship.location_registrations r;

-- ── PREVIEW: چرا draftها eligible نیستند ─────────────────────────────────
WITH draft_rows AS (
  SELECT
    r.id,
    r.status,
    r.assigned_by_manager,
    r.org_name,
    r.school_org_path,
    r.form_data,
    EXISTS (
      SELECT 1
      FROM internship.location_registration_events e
      WHERE e.registration_id = r.id
        AND e.action IN ('submitted', 'resubmitted', 'dev_reset_to_submitted')
    ) AS has_submitted_event
  FROM internship.location_registrations r
  WHERE BTRIM(COALESCE(r.status, '')) = 'draft'
)
SELECT
  pg_temp.internship_backfill_skip_reason(
    d.status, d.assigned_by_manager, d.org_name, d.school_org_path, d.form_data, d.has_submitted_event
  ) AS skip_reason,
  COUNT(*) AS cnt
FROM draft_rows d
GROUP BY 1
ORDER BY cnt DESC, skip_reason;

-- ── PREVIEW: نمونه ۱۰ ردیف eligible ───────────────────────────────────────
SELECT
  r.id,
  r.student_user_id,
  r.student_name,
  r.school,
  r.org_name,
  pg_temp.internship_fd_int(r.form_data, 'wizardStep', -1) AS wizard_step,
  r.updated_at
FROM internship.location_registrations r
WHERE pg_temp.internship_backfill_is_eligible_draft(
  r.status, r.assigned_by_manager, r.org_name, r.school_org_path, r.form_data
)
AND NOT EXISTS (
  SELECT 1
  FROM internship.location_registration_events e
  WHERE e.registration_id = r.id
    AND e.action IN ('submitted', 'resubmitted', 'dev_reset_to_submitted')
)
ORDER BY r.updated_at DESC
LIMIT 10;

BEGIN;

-- جلوگیری از اجرای هم‌زمان دو اپراتور
SELECT pg_advisory_xact_lock(hashtext('internship-backfill-location-drafts-to-submitted'));

CREATE TEMP TABLE _lr_backfill_promote (
  id uuid PRIMARY KEY,
  student_user_id text NOT NULL,
  previous_status text NOT NULL,
  previous_updated_at timestamp,
  previous_current_node text
) ON COMMIT DROP;

INSERT INTO _lr_backfill_promote (id, student_user_id, previous_status, previous_updated_at, previous_current_node)
SELECT
  r.id,
  r.student_user_id,
  r.status,
  r.updated_at,
  r.current_node
FROM internship.location_registrations r
WHERE pg_temp.internship_backfill_is_eligible_draft(
  r.status, r.assigned_by_manager, r.org_name, r.school_org_path, r.form_data
)
AND NOT EXISTS (
  SELECT 1
  FROM internship.location_registration_events e
  WHERE e.registration_id = r.id
    AND e.action IN ('submitted', 'resubmitted', 'dev_reset_to_submitted')
)
ORDER BY r.updated_at ASC
LIMIT CASE
  WHEN :'internship_backfill_limit' ~ '^[0-9]+$' AND :'internship_backfill_limit'::bigint > 0
    THEN :'internship_backfill_limit'::bigint
  ELSE NULL
END;

SELECT set_config(
  'internship_backfill_apply',
  CASE WHEN :'internship_backfill_apply' = '1' THEN '1' ELSE '0' END,
  true
);
SELECT set_config(
  'internship_backfill_confirm',
  CASE WHEN :'internship_backfill_confirm' = '1' THEN '1' ELSE '0' END,
  true
);

DO $$
DECLARE
  v_candidates int;
  v_apply text := COALESCE(current_setting('internship_backfill_apply', true), '0');
  v_confirm text := COALESCE(current_setting('internship_backfill_confirm', true), '0');
BEGIN
  SELECT COUNT(*)::int INTO v_candidates FROM _lr_backfill_promote;
  RAISE NOTICE '── location draft→submitted backfill ──';
  RAISE NOTICE 'Candidates staged (this run): %', v_candidates;
  RAISE NOTICE 'internship_backfill_apply = %', v_apply;
  RAISE NOTICE 'internship_backfill_confirm = %', v_confirm;
  IF v_apply = '1' AND v_confirm <> '1' THEN
    RAISE EXCEPTION
      'ایمنی: برای اعمال واقعی هر دو flag لازم است: internship_backfill_apply=1 و internship_backfill_confirm=1';
  END IF;
  IF v_apply <> '1' THEN
    RAISE NOTICE 'DRY-RUN: skipping UPDATE/INSERT (ROLLBACK at end).';
  END IF;
END $$;

-- ── 1) Promote — فقط draftهای staged و هنوز draft ───────────────────────
UPDATE internship.location_registrations r
SET
  status = 'submitted',
  current_node = COALESCE(
    NULLIF(BTRIM(r.current_node), ''),
    'manager_group_review'
  ),
  correction_note = CASE
    WHEN COALESCE(r.assigned_by_manager, false) = false THEN ''
    ELSE r.correction_note
  END,
  form_data = COALESCE(r.form_data, '{}'::jsonb) - 'status' - 'submitMode',
  updated_at = NOW()
FROM _lr_backfill_promote p
WHERE r.id = p.id
  AND r.status = 'draft'
  AND COALESCE(current_setting('internship_backfill_apply', true), '0') = '1'
  AND COALESCE(current_setting('internship_backfill_confirm', true), '0') = '1';

-- ── 2) رویداد submitted فقط برای promote‌شده‌های همین batch ───────────────
INSERT INTO internship.location_registration_events (
  registration_id,
  action,
  actor_user_id,
  actor_role,
  from_status,
  to_status,
  comment,
  created_at
)
SELECT
  r.id,
  'submitted',
  r.student_user_id,
  'student',
  'draft',
  'submitted',
  'backfill: promote eligible draft (internship-backfill-location-drafts-to-submitted)',
  COALESCE(p.previous_updated_at, r.updated_at, NOW())
FROM _lr_backfill_promote p
JOIN internship.location_registrations r ON r.id = p.id
WHERE r.status = 'submitted'
  AND p.previous_status = 'draft'
  AND COALESCE(current_setting('internship_backfill_apply', true), '0') = '1'
  AND COALESCE(current_setting('internship_backfill_confirm', true), '0') = '1'
  AND NOT EXISTS (
    SELECT 1
    FROM internship.location_registration_events e
    WHERE e.registration_id = r.id
      AND e.action IN ('submitted', 'resubmitted', 'dev_reset_to_submitted')
  );

DO $$
DECLARE
  v_promoted int;
  v_events int;
  v_still_draft int;
BEGIN
  IF COALESCE(current_setting('internship_backfill_apply', true), '0') <> '1' THEN
    RETURN;
  END IF;
  SELECT COUNT(*)::int INTO v_promoted
  FROM _lr_backfill_promote p
  JOIN internship.location_registrations r ON r.id = p.id
  WHERE r.status = 'submitted' AND p.previous_status = 'draft';
  SELECT COUNT(*)::int INTO v_events
  FROM internship.location_registration_events e
  WHERE e.comment = 'backfill: promote eligible draft (internship-backfill-location-drafts-to-submitted)'
    AND e.registration_id IN (SELECT id FROM _lr_backfill_promote);
  SELECT COUNT(*)::int INTO v_still_draft
  FROM _lr_backfill_promote p
  JOIN internship.location_registrations r ON r.id = p.id
  WHERE r.status = 'draft';
  RAISE NOTICE 'Rows promoted draft→submitted (this batch): %', v_promoted;
  RAISE NOTICE 'Events inserted (this batch): %', v_events;
  IF v_still_draft > 0 THEN
    RAISE NOTICE 'WARNING: % staged rows still draft (race or concurrent edit)', v_still_draft;
  END IF;
END $$;

\if :internship_backfill_apply = 1
\if :internship_backfill_confirm = 1
COMMIT;
\echo 'COMMIT — changes applied.'
\else
ROLLBACK;
\echo 'ROLLBACK — apply=1 but confirm≠1. Re-run with internship_backfill_confirm=1 after preview.'
\endif
\else
ROLLBACK;
\echo 'ROLLBACK — dry-run only. Re-run with internship_backfill_apply=1 and internship_backfill_confirm=1 to apply.'
\endif

-- ── POST-CHECK ────────────────────────────────────────────────────────────
SELECT status, COUNT(*) AS cnt
FROM internship.location_registrations
GROUP BY status
ORDER BY status;
