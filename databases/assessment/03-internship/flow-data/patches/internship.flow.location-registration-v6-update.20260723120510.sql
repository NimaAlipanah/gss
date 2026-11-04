-- =============================================================================
-- internship-patch-location-registration-flow-v6-update.sql
-- دیتابیس: flow_orchestrator
-- =============================================================================
--
-- فقط دلتاهای رفتاری v5 → v6 (مثل پچ پیش‌ثبت‌نام با jsonb_set):
--   1) حذف نود redirect_inside_class_classification
--   2) manager_approve_inside.next → end_location_approved_inside
--   3) لیست فاقد محل: branches تکی/گروهی + نود manager_bulk_inside_assign
--   4) meta: postAction / classificationHandoff / managerAssignPaths / bulkInsideAssign
--   5) فرم‌ها: postNavigate / consentNotRequired / managerAssignModes
--
-- عمداً دست نخورده: ستون‌های name / description / domain و بقیهٔ گراف.
-- idempotent: اجرای مجدد همان مسیرها را با همان مقدار جایگزین می‌کند.
--
-- هم‌تراز با:
--   specs/medu-apps/education/internship/runtime/flow-specs/
--     internship.location.registration.v1.json
--   specs/medu-apps/education/internship/runtime/form-specs/
--     internship.location.manager.review.form.v1.json
--     internship.location.registration.form.v1.json
--
-- اجرا:
--   psql "$FLOW_ORCHESTRATOR_DATABASE_URL" -v ON_ERROR_STOP=1 \
--     -f databases/internship-patch-location-registration-flow-v6-update.sql

\set ON_ERROR_STOP on

BEGIN;

-- ── A1) حذف redirect + next تأیید داخل + version ────────────
UPDATE flow_specs
SET
  version = 6,
  status = 'PUBLISHED',
  spec = jsonb_set(
    (
      jsonb_set(spec, '{version}', '6'::jsonb, true)
      #- '{nodes,redirect_inside_class_classification}'
    ),
    '{nodes,manager_approve_inside,next}',
    to_jsonb('end_location_approved_inside'::text),
    true
  ),
  updated_at = NOW()
WHERE key = 'internship.location.registration.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

-- ── A2) لیست فاقد محل: actions / decisions / branches ──────
UPDATE flow_specs
SET
  spec = jsonb_set(
    jsonb_set(
      jsonb_set(
        (spec #- '{nodes,manager_list_students_without_location,next}'),
        '{nodes,manager_list_students_without_location,config,actions}',
        $list_actions$["bulk_select_for_inside_assign","single_assign_open_wizard"]$list_actions$::jsonb,
        true
      ),
      '{nodes,manager_list_students_without_location,config,decisions}',
      $list_decisions$["BULK_INSIDE_ASSIGN","ASSIGN_SINGLE"]$list_decisions$::jsonb,
      true
    ),
    '{nodes,manager_list_students_without_location,branches}',
    $list_branches$[{"decision":"BULK_INSIDE_ASSIGN","target":"manager_bulk_inside_assign"},{"decision":"ASSIGN_SINGLE","target":"manager_assign_location_form1"}]$list_branches$::jsonb,
    true
  ),
  updated_at = NOW()
WHERE key = 'internship.location.registration.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

-- ── A3) نود ثبت گروهی داخل ─────────────────────────────────
UPDATE flow_specs
SET
  spec = jsonb_set(
    spec,
    '{nodes,manager_bulk_inside_assign}',
    $bulk_node${"id":"manager_bulk_inside_assign","type":"task.form","name":"ثبت گروهی محل داخل هنرستان","description":"چندانتخابی هنرجویان بدون محل → بررسی کامل بودن اطلاعات ولی → assignLocationToStudent با decisionMode=inside_school_classify؛ رضایت‌نامه لازم نیست","config":{"assignedRole":"MANAGER","legacyRoute":"students-directory","legacyComponent":"ClassificationInsideBulkAssignPanel","action":"assignLocationToStudent","decisionMode":"inside_school_classify","workplaceLocationScope":"inside_school","consentNotRequired":true,"consentWaivedReason":"inside_school_manager_assign","resultStatus":"approved","assignedByManager":true,"preflight":{"guardianRequired":true,"source":"fetchStudentFamilyForStudentUser"}},"next":"end_manager_assigned_approved"}$bulk_node$::jsonb,
    true
  ),
  updated_at = NOW()
WHERE key = 'internship.location.registration.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

-- ── A4) assign تکی: name + modes ───────────────────────────
UPDATE flow_specs
SET
  spec = jsonb_set(
    jsonb_set(
      spec,
      '{nodes,manager_assign_location_form1,name}',
      to_jsonb($assign_name$تعیین و وارد کردن اطلاعات محل کارآموزی (تکی)$assign_name$::text),
      true
    ),
    '{nodes,manager_assign_location_form1,config,modes}',
    $assign_modes${"outside_school":{"decisionMode":"standard","requiresConsentUpload":true},"inside_school":{"decisionMode":"inside_school_classify","consentNotRequired":true,"consentWaivedReason":"inside_school_manager_assign"}}$assign_modes$::jsonb,
    true
  ),
  updated_at = NOW()
WHERE key = 'internship.location.registration.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

-- ── A5) meta: bpmn / refs / postAction / bulk / handoff ────
UPDATE flow_specs
SET
  spec = jsonb_set(
    jsonb_set(
      jsonb_set(
        jsonb_set(
          jsonb_set(
            jsonb_set(
              jsonb_set(
                jsonb_set(
                  (
                    spec
                    #- '{meta,insideSchoolClassify,nextFlowKey}'
                    #- '{meta,insideSchoolClassify,nextLegacyRoute}'
                    #- '{meta,insideSchoolClassify,nextQueryParams}'
                  ),
                  '{meta,bpmnVersion}',
                  to_jsonb($bpmn_ver$BPMN_registration_location_v6$bpmn_ver$::text),
                  true
                ),
                '{meta,analysisRef}',
                to_jsonb($analysis_ref$InternshipLocationPage.jsx, LocationReviewPage.jsx, StudentsDirectoryPage.jsx, ClassificationInsideBulkAssign.jsx$analysis_ref$::text),
                true
              ),
              '{meta,legacyPages,managerBulkInsideAssign}',
              to_jsonb($legacy_bulk$ClassificationInsideBulkAssign.jsx$legacy_bulk$::text),
              true
            ),
            '{meta,managerDecisions,APPROVE_INSIDE,postAction}',
            to_jsonb($post_action$none — پس از تأیید در همان صفحه بررسی محل می‌ماند؛ کلاس‌بندی فلو جدا و مستقل است$post_action$::text),
            true
          ),
          '{meta,dataStores,studentsWithoutLocation,bulkInsideAssign}',
          $bulk_meta${"enabled":true,"legacyComponent":"ClassificationInsideBulkAssignPanel","decisionMode":"inside_school_classify","consentNotRequired":true,"consentWaivedReason":"inside_school_manager_assign"}$bulk_meta$::jsonb,
          true
        ),
        '{meta,insideSchoolClassify,consentNotRequired}',
        'true'::jsonb,
        true
      ),
      '{meta,insideSchoolClassify,consentWaivedReason}',
      to_jsonb($consent_reason$inside_school_manager_assign$consent_reason$::text),
      true
    ),
    '{meta,insideSchoolClassify,classificationHandoff}',
    $class_handoff${"automaticRedirect":false,"note":"کلاس‌بندی فلو جدا (internship.classification.v1) است و منتظر اتمام ثبت محل نمی‌ماند؛ پس از تأیید داخل، هدایت خودکار به class-classification انجام نمی‌شود."}$class_handoff$::jsonb,
    true
  ),
  updated_at = NOW()
WHERE key = 'internship.location.registration.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

-- ── A6) meta: managerAssignPaths + implementationGaps ──────
UPDATE flow_specs
SET
  spec = jsonb_set(
    jsonb_set(
      spec,
      '{meta,managerAssignPaths}',
      $mgr_paths${"legacyRoute":"students-directory","singleAssign":{"modes":["outside_school","inside_school"],"action":"assignLocationToStudent","outsideRequiresConsentUpload":true,"insideConsentWaived":true},"bulkInsideAssign":{"enabled":true,"legacyComponent":"ClassificationInsideBulkAssignPanel","decisionMode":"inside_school_classify","preflight":"guardian completeness via fetchStudentFamilyForStudentUser","consentNotRequired":true,"resultStatus":"approved"}}$mgr_paths$::jsonb,
      true
    ),
    '{meta,implementationGaps}',
    $impl_gaps$["SUB_Recall_Before_View برای location پیاده نشده","LocationReviewPage هنوز بررسی تکی/لیستی است؛ ثبت گروهی داخل فقط در StudentsDirectoryPage پیاده شده"]$impl_gaps$::jsonb,
    true
  ),
  updated_at = NOW()
WHERE key = 'internship.location.registration.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM flow_specs
    WHERE key = 'internship.location.registration.v1'
      AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
  ) THEN
    RAISE EXCEPTION 'flow_specs missing: internship.location.registration.v1';
  END IF;
END $$;

-- ── B) Manager review form — فقط inside_school_classify ────
UPDATE form_specs
SET
  spec = jsonb_set(
    jsonb_set(
      spec,
      '{extensions,locationReviewWizard,decisionModes,inside_school_classify,postNavigate}',
      to_jsonb($post_nav$none — پس از تأیید در همان صفحه بررسی محل می‌ماند؛ کلاس‌بندی فلو جدا و مستقل است$post_nav$::text),
      true
    ),
    '{extensions,locationReviewWizard,decisionModes,inside_school_classify,consentNotRequired}',
    'true'::jsonb,
    true
  ),
  updated_at = NOW()
WHERE key = 'internship.location.manager.review.form.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

-- ── C) Registration form — فقط managerAssignModes ──────────
UPDATE form_specs
SET
  spec = jsonb_set(
    spec,
    '{extensions,locationRegistrationWizard,managerAssignModes}',
    $mgr_modes${"singleOutside":{"decisionMode":"standard","requiresConsentUpload":true},"singleInside":{"decisionMode":"inside_school_classify","consentNotRequired":true,"consentWaivedReason":"inside_school_manager_assign"},"bulkInside":{"legacyComponent":"ClassificationInsideBulkAssignPanel","decisionMode":"inside_school_classify","consentNotRequired":true,"consentWaivedReason":"inside_school_manager_assign","preflightGuardian":true}}$mgr_modes$::jsonb,
    true
  ),
  updated_at = NOW()
WHERE key = 'internship.location.registration.form.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

COMMIT;

\echo '=== location registration flow v6 deltas ==='
SELECT
  fs.key,
  fs.version,
  fs.status,
  (fs.spec->'nodes' ? 'redirect_inside_class_classification') AS has_redirect,
  (fs.spec->'nodes' ? 'manager_bulk_inside_assign') AS has_bulk,
  fs.spec#>>'{nodes,manager_approve_inside,next}' AS approve_inside_next,
  fs.spec#>'{nodes,manager_list_students_without_location,branches}' AS list_branches,
  fs.spec#>>'{meta,managerDecisions,APPROVE_INSIDE,postAction}' AS post_action
FROM flow_specs fs
WHERE fs.key = 'internship.location.registration.v1'
  AND fs.workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);
