import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = dirname(fileURLToPath(import.meta.url));
const databases = join(dir, '../../../../../databases/assessment/03-internship');

test('مایگریشن و اسکیما — ستون‌های HRM آموزشی بدون DROP TABLE/COLUMN', () => {
  const migration = readFileSync(
    join(databases, 'migration/internship.educational-class-staff-hrm.20261005180000.sql'),
    'utf8',
  );
  const schema = readFileSync(join(databases, 'internship.schema.sql'), 'utf8');
  const bootstrap = readFileSync(join(dir, '../db/index.ts'), 'utf8');
  const ensure = readFileSync(join(dir, '../db/educationalClassStaffHrmEnsure.ts'), 'utf8');
  const repo = readFileSync(join(dir, 'classStaffAssignmentsRepo.ts'), 'utf8');
  const ocRepo = readFileSync(join(dir, 'operationalClassesRepo.ts'), 'utf8');

  assert.match(migration, /ADD COLUMN IF NOT EXISTS school_ownership/);
  assert.match(migration, /ADD COLUMN IF NOT EXISTS staff_origin_kind/);
  assert.match(migration, /guest_teacher/);
  assert.match(migration, /nongov_view/);
  assert.doesNotMatch(migration, /CREATE VIEW/);
  assert.doesNotMatch(migration, /CREATE OR REPLACE VIEW/);
  assert.doesNotMatch(migration, /v_hrm_educational_class_staff/);
  assert.doesNotMatch(migration, /DROP COLUMN/);
  assert.doesNotMatch(migration, /DROP TABLE/);


  assert.match(schema, /school_ownership TEXT NOT NULL DEFAULT ''/);
  assert.match(schema, /staff_origin_kind TEXT NOT NULL DEFAULT ''/);
  assert.match(bootstrap, /ensureEducationalClassStaffHrmColumns/);
  assert.doesNotMatch(ensure, /CREATE VIEW/);
  assert.doesNotMatch(ensure, /CREATE OR REPLACE VIEW/);
  assert.doesNotMatch(ensure, /v_hrm_educational_class_staff/);
  assert.doesNotMatch(ensure, /DROP CONSTRAINT IF EXISTS/);
  assert.match(ensure, /pg_constraint/);
  assert.doesNotMatch(migration, /DROP CONSTRAINT IF EXISTS/);
  assert.match(migration, /pg_constraint/);
  assert.match(repo, /staff_origin_kind = CASE/);
  assert.match(ocRepo, /hrmSnapshot: mentorHrmSnapshot/);
  assert.match(ocRepo, /school_ownership = CASE WHEN/);
  assert.match(ocRepo, /delete safeFormDataPatch.staffOriginKind/);
});
