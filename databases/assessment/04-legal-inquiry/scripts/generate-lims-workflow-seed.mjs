// Generator: seed-workflow-lims.sql را از specهای runtime می‌سازد (الگوی کارورزی).
// اجرا: node databases/assessment/04-legal-inquiry/scripts/generate-lims-workflow-seed.mjs
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, "../../../..");
const specRoot = join(repoRoot, "specs", "medu-apps", "legal", "lims");
const outDir = join(repoRoot, "databases", "assessment", "04-legal-inquiry", "flow-data");
const outFile = join(outDir, "seed-workflow-lims.sql");

const index = JSON.parse(readFileSync(join(specRoot, "index.spec.json"), "utf8"));

const WORKSPACE = "ministry-of-education";
const DOMAIN = "lims";
const DOMAIN_NAME = "استعلامات حقوقی";
const DOMAIN_DESC = "چرخه استعلام حقوقی و بازبینی نظر بانک پرسش‌ها — اجرا با flow-runtime";
const ROLES = {
  APPLICANT: "متقاضی",
  LEGAL_EXPERT: "کارشناس حقوقی",
  DIRECTOR_GENERAL: "مدیرکل",
};

function sqlString(tag, value) {
  return `$${tag}$${value}$${tag}$`;
}

function q(s) {
  return `'${String(s).replace(/'/g, "''")}'`;
}

function formArchiveBlock(formKey, version) {
  return `UPDATE form_specs
SET status = 'ARCHIVED', updated_at = NOW()
WHERE key = ${q(formKey)}
  AND workspace_id = (SELECT id FROM workspaces WHERE key = ${q(WORKSPACE)} LIMIT 1)
  AND version < ${version}
  AND status = 'PUBLISHED';`;
}

function flowArchiveBlock(flowKey, version) {
  return `UPDATE flow_specs
SET status = 'ARCHIVED', updated_at = NOW()
WHERE key = ${q(flowKey)}
  AND workspace_id = (SELECT id FROM workspaces WHERE key = ${q(WORKSPACE)} LIMIT 1)
  AND version < ${version}
  AND status = 'PUBLISHED';`;
}

function formInsert(form, tagSuffix) {
  const tag = `lims_form_${tagSuffix}`;
  return `DELETE FROM form_specs
WHERE key = ${q(form.key)}
  AND version = ${form.version}
  AND workspace_id = (SELECT id FROM workspaces WHERE key = ${q(WORKSPACE)} LIMIT 1);

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(),
  ${q(form.key)},
  ${form.version},
  'PUBLISHED',
  ${sqlString(`${tag}_name`, form.name)},
  ${sqlString(`${tag}_desc`, form.description ?? "")},
  ${q(DOMAIN)},
  ${sqlString(`${tag}_spec`, JSON.stringify(form))}::jsonb,
  'seed:lims-specs',
  NOW(),
  NOW(),
  (SELECT id FROM workspaces WHERE key = ${q(WORKSPACE)} LIMIT 1)
);`;
}

function flowInsert(flow, tagSuffix) {
  const tag = `lims_flow_${tagSuffix}`;
  return `DELETE FROM flow_specs
WHERE key = ${q(flow.key)}
  AND version = ${flow.version}
  AND workspace_id = (SELECT id FROM workspaces WHERE key = ${q(WORKSPACE)} LIMIT 1);

INSERT INTO flow_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(),
  ${q(flow.key)},
  ${flow.version},
  'PUBLISHED',
  ${sqlString(`${tag}_name`, flow.name)},
  ${sqlString(`${tag}_desc`, flow.description ?? "")},
  ${q(DOMAIN)},
  ${sqlString(`${tag}_spec`, JSON.stringify(flow))}::jsonb,
  'seed:lims-specs',
  NOW(),
  NOW(),
  (SELECT id FROM workspaces WHERE key = ${q(WORKSPACE)} LIMIT 1)
);`;
}

const parts = [];
parts.push(`-- Seed: LIMS workflow (flow_orchestrator)
-- منبع حقیقت: specs/medu-apps/legal/lims/runtime/
-- تولید خودکار: node databases/assessment/04-legal-inquiry/scripts/generate-lims-workflow-seed.mjs
--
-- اجرا:
--   psql -h HOST -U USER -d flow_orchestrator -f databases/assessment/04-legal-inquiry/flow-data/seed-workflow-lims.sql
--
-- پیش‌نیاز: workspace '${WORKSPACE}' باید وجود داشته باشد (مثل pre-reg و کارورزی).
--
-- محتوا:
--   domain: ${DOMAIN}
--   flows:  ${index.flows.map((f) => f.key).join(", ")}
--   forms:  ${index.forms.map((f) => f.key).join(", ")}

BEGIN;`);

// 1) Domain
const rolesJson = JSON.stringify(ROLES, null, 2);
parts.push(`-- ── 1) Domain (workspace_id اجباری — مثل کارورزی) ────
INSERT INTO domains (id, name, description, basename, config, is_active, workspace_id, created_at, updated_at)
SELECT
  ${q(DOMAIN)},
  ${q(DOMAIN_NAME)},
  ${q(DOMAIN_DESC)},
  ${q(DOMAIN)},
$domain_cfg$${rolesJson}$domain_cfg$::jsonb,
  true,
  w.id,
  NOW(),
  NOW()
FROM workspaces w
WHERE w.key = ${q(WORKSPACE)}
LIMIT 1
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  basename = EXCLUDED.basename,
  config = EXCLUDED.config,
  is_active = true,
  workspace_id = EXCLUDED.workspace_id,
  updated_at = NOW();`);

// 2) Flows (پیش از فرم‌ها تا فرم‌ها بعداً منتشر شوند؛ ترتیب داخل یک تراکنش مهم نیست ولی مثل کارورزی فرم اول)
parts.push(`-- ── 2) Form specs ───────────────────────────────`);
for (const formRef of index.forms) {
  const form = JSON.parse(readFileSync(join(specRoot, formRef.path), "utf8"));
  const version = index.formVersions[form.key] ?? form.version ?? 1;
  const tagSuffix = form.key.replace(/[^a-z0-9]+/gi, "_");
  parts.push(formArchiveBlock(form.key, version));
  const withVersion = { ...form, version };
  parts.push(formInsert(withVersion, tagSuffix));
}

parts.push(`-- ── 3) Flow specs ───────────────────────────────`);
for (const flowRef of index.flows) {
  const flow = JSON.parse(readFileSync(join(specRoot, flowRef.path), "utf8"));
  const version = index.flowVersions[flow.key] ?? flow.version ?? 1;
  const tagSuffix = flow.key.replace(/[^a-z0-9]+/gi, "_");
  parts.push(flowArchiveBlock(flow.key, version));
  const withVersion = { ...flow, version };
  parts.push(flowInsert(withVersion, tagSuffix));
}

parts.push(`COMMIT;`);

mkdirSync(outDir, { recursive: true });
writeFileSync(outFile, parts.join("\n\n") + "\n", "utf8");
console.log(`wrote ${outFile}`);
