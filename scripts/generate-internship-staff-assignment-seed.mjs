#!/usr/bin/env node
/**
 * Generates staff-assignment flow seed under
 *   databases/assessment/03-internship/flow-data/
 * Root databases/*.sql paths remain \ir shims for compatibility.
 *
 * Usage: node scripts/generate-internship-staff-assignment-seed.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SPEC_ROOT = path.join(ROOT, 'specs/medu-apps/education/internship/runtime');

function readJson(relPath) {
  return JSON.parse(fs.readFileSync(path.join(SPEC_ROOT, relPath), 'utf8'));
}

function sqlQuote(tag, content) {
  const safeTag = tag.replace(/[^a-zA-Z0-9_]/g, '_');
  return `$${safeTag}$${content}$${safeTag}$`;
}

const formDoc = readJson('form-specs/internship.staff.assignment.form.v1.json');
const flowDoc = readJson('flow-specs/internship.staff.assignment.v1.json');

const FORM_KEY = formDoc.key;
const FORM_VERSION = Number(formDoc.version) || 3;
const FLOW_KEY = flowDoc.key;
const FLOW_VERSION = Number(flowDoc.version) || 6;
const DOMAIN = 'internship';
const CREATED_BY = `seed:internship-staff-assignment-v${FLOW_VERSION}`;

const formSpecJson = JSON.stringify(formDoc.spec ?? formDoc);
const flowSpecJson = JSON.stringify(flowDoc);

const ws = `(SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)`;

const sql = `-- Seed: Internship staff-assignment workflow v${FLOW_VERSION} (flow_orchestrator)
--
-- منبع حقیقت:
--   specs/medu-apps/education/internship/runtime/flow-specs/internship.staff.assignment.v1.json
--   specs/medu-apps/education/internship/runtime/form-specs/internship.staff.assignment.form.v1.json
--
-- تولید خودکار:
--   node scripts/generate-internship-staff-assignment-seed.mjs
--
-- اجرا (dev):
--   psql -h HOST -U USER -d flow_orchestrator -f databases/assessment/03-internship/flow-data/internship-seed-staff-assignment-flow-v${FLOW_VERSION}.sql
--   یا: node databases/assessment/03-internship/scripts/_seed-internship-staff-assignment-workflow-from-specs.mjs
--
-- نتیجه:
--   flow: ${FLOW_KEY} v${FLOW_VERSION} (PUBLISHED)
--   form: ${FORM_KEY} v${FORM_VERSION} (PUBLISHED)
--   تأیید منطقه → ثبت نهایی در DB (بدون ارسال HRM) → پایان

BEGIN;

-- آرشیو نسخه‌های قدیمی‌تر PUBLISHED
UPDATE flow_specs
SET status = 'ARCHIVED', updated_at = NOW()
WHERE key = '${FLOW_KEY}'
  AND workspace_id = ${ws}
  AND version < ${FLOW_VERSION}
  AND status = 'PUBLISHED';

UPDATE form_specs
SET status = 'ARCHIVED', updated_at = NOW()
WHERE key = '${FORM_KEY}'
  AND workspace_id = ${ws}
  AND version < ${FORM_VERSION}
  AND status = 'PUBLISHED';

-- فرم تخصیص نیروی اداری
DELETE FROM form_specs
WHERE key = '${FORM_KEY}'
  AND version = ${FORM_VERSION}
  AND workspace_id = ${ws};

INSERT INTO form_specs (
  id, key, version, status, name, description, domain, spec,
  created_by, created_at, updated_at, workspace_id
)
VALUES (
  gen_random_uuid(),
  '${FORM_KEY}',
  ${FORM_VERSION},
  'PUBLISHED',
  ${sqlQuote('internship_staff_assignment_form_v1_name', formDoc.name || FORM_KEY)},
  ${sqlQuote('internship_staff_assignment_form_v1_desc', formDoc.description || '')},
  '${DOMAIN}',
  ${sqlQuote('internship_staff_assignment_form_v1_spec', formSpecJson)}::jsonb,
  '${CREATED_BY}',
  NOW(),
  NOW(),
  ${ws}
);

-- فلو تخصیص نیروی اداری
DELETE FROM flow_specs
WHERE key = '${FLOW_KEY}'
  AND version = ${FLOW_VERSION}
  AND workspace_id = ${ws};

INSERT INTO flow_specs (
  id, key, version, status, name, description, domain, spec,
  created_by, created_at, updated_at, workspace_id
)
VALUES (
  gen_random_uuid(),
  '${FLOW_KEY}',
  ${FLOW_VERSION},
  'PUBLISHED',
  ${sqlQuote('internship_staff_assignment_flow_v1_name', flowDoc.name || FLOW_KEY)},
  ${sqlQuote('internship_staff_assignment_flow_v1_desc', flowDoc.description || '')},
  '${DOMAIN}',
  ${sqlQuote('internship_staff_assignment_flow_v1_spec', flowSpecJson)}::jsonb,
  '${CREATED_BY}',
  NOW(),
  NOW(),
  ${ws}
);

COMMIT;
`;

const FLOW_DIR = path.join(ROOT, 'databases/assessment/03-internship/flow-data');
const outPrimary = path.join(FLOW_DIR, `internship-seed-staff-assignment-flow-v${FLOW_VERSION}.sql`);
const outAlias = path.join(FLOW_DIR, 'seed-workflow-internship-staff-assignment.sql');
const outPointer = path.join(
  FLOW_DIR,
  'patches',
  'internship.flow.staff-assignment-v1-pointer.20260729012904.sql',
);

fs.mkdirSync(path.join(FLOW_DIR, 'patches'), { recursive: true });
fs.writeFileSync(outPrimary, sql, 'utf8');
fs.writeFileSync(outAlias, sql, 'utf8');
fs.writeFileSync(
  outPointer,
  `-- Seed pointer — internship staff assignment
--
-- منبع حقیقت:
--   specs/medu-apps/education/internship/runtime/flow-specs/internship.staff.assignment.v1.json
--   specs/medu-apps/education/internship/runtime/form-specs/internship.staff.assignment.form.v1.json
--
-- سید SQL کامل (تولید از اسپک):
--   databases/assessment/03-internship/flow-data/internship-seed-staff-assignment-flow-v${FLOW_VERSION}.sql
--   databases/assessment/03-internship/flow-data/seed-workflow-internship-staff-assignment.sql
--
-- تولید / اعمال:
--   node scripts/generate-internship-staff-assignment-seed.mjs
--   node databases/assessment/03-internship/scripts/_seed-internship-staff-assignment-workflow-from-specs.mjs
--   psql -d flow_orchestrator -f databases/assessment/03-internship/flow-data/internship-seed-staff-assignment-flow-v${FLOW_VERSION}.sql
--
-- نتیجه فعلی:
--   flow: ${FLOW_KEY} v${FLOW_VERSION} (PUBLISHED)
--   form: ${FORM_KEY} v${FORM_VERSION} (PUBLISHED)
--   تأیید منطقه → ثبت نهایی در DB (finalize_assignment → end_region_approved)
`,
  'utf8',
);

console.log(`wrote ${path.relative(ROOT, outPrimary)}`);
console.log(`wrote ${path.relative(ROOT, outAlias)}`);
console.log(`updated ${path.relative(ROOT, outPointer)}`);
console.log(`flow ${FLOW_KEY} v${FLOW_VERSION}, form ${FORM_KEY} v${FORM_VERSION}`);
