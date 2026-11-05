#!/usr/bin/env node
/**
 * Surgical UPDATE patch (prereg-style): only v5→v6 deltas via jsonb_set / #- .
 * Does NOT rewrite name / description / domain / full flow JSON.
 *
 * Output: databases/internship-patch-location-registration-flow-v6-update.sql
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SPEC_ROOT = path.join(ROOT, 'specs/medu-apps/education/internship/runtime');
const WS = `(SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)`;
const FLOW_WHERE = `key = 'internship.location.registration.v1'\n  AND workspace_id = ${WS}`;

function readJson(rel) {
  return JSON.parse(fs.readFileSync(path.join(SPEC_ROOT, rel), 'utf8'));
}

function q(tag, content) {
  const t = tag.replace(/[^a-zA-Z0-9_]/g, '_');
  return `$${t}$${content}$${t}$`;
}

const flow = readJson('flow-specs/internship.location.registration.v1.json');
const n = flow.nodes;

const managerList = n.manager_list_students_without_location;
const bulkNode = n.manager_bulk_inside_assign;
const assignForm1 = n.manager_assign_location_form1;

const bulkInsideAssignMeta = flow.meta.dataStores.studentsWithoutLocation.bulkInsideAssign;
const managerAssignPaths = flow.meta.managerAssignPaths;
const classificationHandoff = flow.meta.insideSchoolClassify.classificationHandoff;
const approveInsidePostAction = flow.meta.managerDecisions.APPROVE_INSIDE.postAction;
const implementationGaps = flow.meta.implementationGaps;
const assignModes = assignForm1.config.modes;

const managerAssignModes = {
  singleOutside: {
    decisionMode: 'standard',
    requiresConsentUpload: true,
  },
  singleInside: {
    decisionMode: 'inside_school_classify',
    consentNotRequired: true,
    consentWaivedReason: 'inside_school_manager_assign',
  },
  bulkInside: {
    legacyComponent: 'ClassificationInsideBulkAssignPanel',
    decisionMode: 'inside_school_classify',
    consentNotRequired: true,
    consentWaivedReason: 'inside_school_manager_assign',
    preflightGuardian: true,
  },
};

const postNavigate =
  'none — پس از تأیید در همان صفحه بررسی محل می‌ماند؛ کلاس‌بندی فلو جدا و مستقل است';

const sql = `-- =============================================================================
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
--   psql "$FLOW_ORCHESTRATOR_DATABASE_URL" -v ON_ERROR_STOP=1 \\
--     -f databases/internship-patch-location-registration-flow-v6-update.sql

\\set ON_ERROR_STOP on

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
WHERE ${FLOW_WHERE};

-- ── A2) لیست فاقد محل: actions / decisions / branches ──────
UPDATE flow_specs
SET
  spec = jsonb_set(
    jsonb_set(
      jsonb_set(
        (spec #- '{nodes,manager_list_students_without_location,next}'),
        '{nodes,manager_list_students_without_location,config,actions}',
        ${q('list_actions', JSON.stringify(managerList.config.actions))}::jsonb,
        true
      ),
      '{nodes,manager_list_students_without_location,config,decisions}',
      ${q('list_decisions', JSON.stringify(managerList.config.decisions))}::jsonb,
      true
    ),
    '{nodes,manager_list_students_without_location,branches}',
    ${q('list_branches', JSON.stringify(managerList.branches))}::jsonb,
    true
  ),
  updated_at = NOW()
WHERE ${FLOW_WHERE};

-- ── A3) نود ثبت گروهی داخل ─────────────────────────────────
UPDATE flow_specs
SET
  spec = jsonb_set(
    spec,
    '{nodes,manager_bulk_inside_assign}',
    ${q('bulk_node', JSON.stringify(bulkNode))}::jsonb,
    true
  ),
  updated_at = NOW()
WHERE ${FLOW_WHERE};

-- ── A4) assign تکی: name + modes ───────────────────────────
UPDATE flow_specs
SET
  spec = jsonb_set(
    jsonb_set(
      spec,
      '{nodes,manager_assign_location_form1,name}',
      to_jsonb(${q('assign_name', assignForm1.name)}::text),
      true
    ),
    '{nodes,manager_assign_location_form1,config,modes}',
    ${q('assign_modes', JSON.stringify(assignModes))}::jsonb,
    true
  ),
  updated_at = NOW()
WHERE ${FLOW_WHERE};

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
                  to_jsonb(${q('bpmn_ver', flow.meta.bpmnVersion)}::text),
                  true
                ),
                '{meta,analysisRef}',
                to_jsonb(${q('analysis_ref', flow.meta.analysisRef)}::text),
                true
              ),
              '{meta,legacyPages,managerBulkInsideAssign}',
              to_jsonb(${q('legacy_bulk', flow.meta.legacyPages.managerBulkInsideAssign)}::text),
              true
            ),
            '{meta,managerDecisions,APPROVE_INSIDE,postAction}',
            to_jsonb(${q('post_action', approveInsidePostAction)}::text),
            true
          ),
          '{meta,dataStores,studentsWithoutLocation,bulkInsideAssign}',
          ${q('bulk_meta', JSON.stringify(bulkInsideAssignMeta))}::jsonb,
          true
        ),
        '{meta,insideSchoolClassify,consentNotRequired}',
        'true'::jsonb,
        true
      ),
      '{meta,insideSchoolClassify,consentWaivedReason}',
      to_jsonb(${q('consent_reason', flow.meta.insideSchoolClassify.consentWaivedReason)}::text),
      true
    ),
    '{meta,insideSchoolClassify,classificationHandoff}',
    ${q('class_handoff', JSON.stringify(classificationHandoff))}::jsonb,
    true
  ),
  updated_at = NOW()
WHERE ${FLOW_WHERE};

-- ── A6) meta: managerAssignPaths + implementationGaps ──────
UPDATE flow_specs
SET
  spec = jsonb_set(
    jsonb_set(
      spec,
      '{meta,managerAssignPaths}',
      ${q('mgr_paths', JSON.stringify(managerAssignPaths))}::jsonb,
      true
    ),
    '{meta,implementationGaps}',
    ${q('impl_gaps', JSON.stringify(implementationGaps))}::jsonb,
    true
  ),
  updated_at = NOW()
WHERE ${FLOW_WHERE};

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM flow_specs
    WHERE key = 'internship.location.registration.v1'
      AND workspace_id = ${WS}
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
      to_jsonb(${q('post_nav', postNavigate)}::text),
      true
    ),
    '{extensions,locationReviewWizard,decisionModes,inside_school_classify,consentNotRequired}',
    'true'::jsonb,
    true
  ),
  updated_at = NOW()
WHERE key = 'internship.location.manager.review.form.v1'
  AND workspace_id = ${WS};

-- ── C) Registration form — فقط managerAssignModes ──────────
UPDATE form_specs
SET
  spec = jsonb_set(
    spec,
    '{extensions,locationRegistrationWizard,managerAssignModes}',
    ${q('mgr_modes', JSON.stringify(managerAssignModes))}::jsonb,
    true
  ),
  updated_at = NOW()
WHERE key = 'internship.location.registration.form.v1'
  AND workspace_id = ${WS};

COMMIT;

\\echo '=== location registration flow v6 deltas ==='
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
  AND fs.workspace_id = ${WS};
`;

// نصب تازه: seed-workflow-internship-location-registration.sql
// این خروجی فقط برای ارتقای DB زنده‌ای است که قبلاً نسخهٔ قدیمی‌تر دارد.
const out = path.join(
  ROOT,
  'databases/assessment/03-internship/flow-data/seed-workflow-internship-location-registration.update.sql',
);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, sql, 'utf8');
console.log('Wrote', out, `(${sql.length} chars)`);
