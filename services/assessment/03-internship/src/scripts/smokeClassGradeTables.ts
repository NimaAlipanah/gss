import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { ensureClassGradeTables, query, pool } from '../db/index.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../../../../..');
const migrationPath = join(
  root,
  'databases/assessment/03-internship/migration/internship.class-grade-data-model.v2.20260809180000.sql',
);

await ensureClassGradeTables();
const migrationSql = readFileSync(migrationPath, 'utf8');
await query(migrationSql);

const tables = await query<{
  p: string | null;
  s: string | null;
  e: string | null;
  snap: string | null;
}>(
  `SELECT to_regclass('internship.class_grade_profiles')::text AS p,
          to_regclass('internship.class_student_grades')::text AS s,
          to_regclass('internship.class_grade_events')::text AS e,
          to_regclass('internship.class_grade_finalized_snapshots')::text AS snap`,
);
console.log('class grade tables:', tables.rows[0]);

const requiredCols = [
  'extra',
  'student_count',
  'students_complete_count',
  'supervisor_submit_stored',
  'workshop_submit_stored',
  'manager_decision',
];
const cols = await query<{ column_name: string }>(
  `SELECT column_name
   FROM information_schema.columns
   WHERE table_schema = 'internship'
     AND table_name = 'class_grade_profiles'
     AND column_name = ANY($1::text[])
   ORDER BY column_name`,
  [requiredCols],
);
const found = cols.rows.map((r) => r.column_name);
const missing = requiredCols.filter((c) => !found.includes(c));
if (missing.length) {
  throw new Error(`missing v2 columns on class_grade_profiles: ${missing.join(', ')}`);
}
console.log('v2 profile columns OK:', found.join(', '));

const legacy = await query<{ column_name: string }>(
  `SELECT column_name
   FROM information_schema.columns
   WHERE table_schema = 'internship'
     AND table_name = 'class_grade_profiles'
     AND column_name IN (
       'form_data', 'supervisor_submit_status', 'workshop_submit_status',
       'approved_at', 'approved_by_user_id'
     )`,
);
if (legacy.rows.length) {
  throw new Error(
    `legacy columns still present on class_grade_profiles: ${legacy.rows.map((r) => r.column_name).join(', ')}`,
  );
}
console.log('legacy columns dropped OK');

const ocCount = await query<{ n: string }>(
  `SELECT COUNT(*)::text AS n FROM internship.operational_classes`,
);
console.log('operational_classes row count (unchanged):', ocCount.rows[0]?.n);

await pool.end();
