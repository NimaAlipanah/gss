-- =============================================================================
-- Patch: internship.staff.assignment.v1 v9 → v10 — ویرایش مدیر پیش از تصمیم منطقه
-- دیتابیس: flow_orchestrator
-- =============================================================================
--
-- روی رکورد PUBLISHED v9 موجود (همان چیزی که قبلاً seed کردید):
--   1) notify_region_assigned.config: lockSchoolEdit → lockSchoolEditUntilRegionDecision
--   2) meta.recallPolicy
--   3) description + meta.changelog + version → 10
--
-- idempotent: اگر قبلاً v10 شده باشد، WHERE version = 9 هیچ ردیفی را لمس نمی‌کند.
--
-- هم‌تراز با:
--   specs/medu-apps/education/internship/runtime/flow-specs/internship.staff.assignment.v1.json
--   databases/assessment/03-internship/flow-data/internship-seed-staff-assignment-flow-v10.sql
--
-- اجرا:
--   psql "$FLOW_ORCHESTRATOR_DATABASE_URL" -v ON_ERROR_STOP=1 \
--     -f databases/assessment/03-internship/flow-data/patches/internship.flow.staff-assignment-v10-pending-region-edit.20260806153400.sql

\set ON_ERROR_STOP on

BEGIN;

-- ── 1) config نود ارسال به منطقه + recallPolicy ───────────────
UPDATE flow_specs
SET
  spec = jsonb_set(
    jsonb_set(
      (spec #- '{nodes,notify_region_assigned,config,lockSchoolEdit}'),
      '{nodes,notify_region_assigned,config,lockSchoolEditUntilRegionDecision}',
      'true'::jsonb,
      true
    ),
    '{meta,recallPolicy}',
    $recall_policy${
      "description": "مدیر تا قبل از ثبت تصمیم کارشناس منطقه (APPROVE/RETURN) می‌تواند عوامل و ساعت را اصلاح کند؛ پس از تصمیم فقط مسیر بازگشت منطقه.",
      "schoolEditWhilePendingRegion": "region_decision IS NULL AND workflow_status = submitted_to_region"
    }$recall_policy$::jsonb,
    true
  ),
  updated_at = NOW()
WHERE key = 'internship.staff.assignment.v1'
  AND version = 9
  AND status = 'PUBLISHED'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

-- ── 2) version + description + changelog + title + bpmnVersion ─
UPDATE flow_specs
SET
  version = 10,
  description = 'فرآیند تخصیص نیروی اداری v10 — مدیر عوامل و ساعت را تخصیص می‌دهد و به منطقه می‌فرستد؛ تا قبل از تصمیم منطقه قابل اصلاح است؛ کارشناس منطقه تأیید یا بازگشت جهت اصلاح می‌زند؛ تأیید → ثبت نهایی در DB و پایان.',
  spec = jsonb_set(
    jsonb_set(
      jsonb_set(
        jsonb_set(
          jsonb_set(
            spec,
            '{version}',
            '10'::jsonb,
            true
          ),
          '{description}',
          to_jsonb(
            'فرآیند تخصیص نیروی اداری v10 — مدیر عوامل و ساعت را تخصیص می‌دهد و به منطقه می‌فرستد؛ تا قبل از تصمیم منطقه قابل اصلاح است؛ کارشناس منطقه تأیید یا بازگشت جهت اصلاح می‌زند؛ تأیید → ثبت نهایی در DB و پایان.'::text
          ),
          true
        ),
        '{meta,title}',
        to_jsonb('تخصیص نیروی اداری دوره (v10)'::text),
        true
      ),
      '{meta,bpmnVersion}',
      to_jsonb('V06_1405.08.06'::text),
      true
    ),
    '{meta,changelog}',
    $changelog$[
      "v10: recallPolicy — مدیر تا قبل از تصمیم منطقه می‌تواند عوامل/ساعت را اصلاح کند (lockSchoolEditUntilRegionDecision).",
      "v9: پس از تأیید منطقه، ثبت نهایی در DB؛ حذف مسیر ارسال HRM از فرایند."
    ]$changelog$::jsonb,
    true
  ),
  updated_at = NOW()
WHERE key = 'internship.staff.assignment.v1'
  AND version = 9
  AND status = 'PUBLISHED'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

COMMIT;
