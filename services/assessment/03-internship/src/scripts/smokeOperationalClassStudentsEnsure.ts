/**
 * Smoke: ensure جداول کلاسبندی + عضویت هنرجو روی DB محلی.
 * اجرا: npx tsx src/scripts/smokeOperationalClassStudentsEnsure.ts
 */
import {
  ensureOperationalClassesTable,
  ensureOperationalClassStudentsTable,
  query,
} from '../db/index.js';

async function main() {
  await ensureOperationalClassesTable();
  await ensureOperationalClassStudentsTable();

  const table = await query<{ t: string | null }>(
    `SELECT to_regclass('internship.operational_class_students')::text AS t`,
  );
  const remainingLegacy = await query<{ column_name: string }>(
    `SELECT column_name FROM information_schema.columns
     WHERE table_schema = 'internship' AND table_name = 'operational_classes'
       AND column_name = ANY($1::text[])`,
    [[
      'student_ids',
      'staff_assignment_status',
      'staff_assignment_draft',
      'class_staff_draft',
      'staff_assigned_at',
      'course_id',
      'class_type',
    ]],
  );
  const idx = await query<{ indexname: string }>(
    `SELECT indexname FROM pg_indexes
     WHERE schemaname = 'internship' AND indexname = 'uq_ocs_student_active'`,
  );
  const counts = await query<{ classes: number; students: number }>(
    `SELECT
       (SELECT COUNT(*)::int FROM internship.operational_classes) AS classes,
       (SELECT COUNT(*)::int FROM internship.operational_class_students) AS students`,
  );

  const result = {
    studentsTable: table.rows[0]?.t,
    remainingLegacyColumns: remainingLegacy.rows.map((r) => r.column_name),
    uniqueActiveIndex: idx.rows[0]?.indexname || null,
    counts: counts.rows[0],
  };
  console.log(JSON.stringify(result, null, 2));

  if (!result.studentsTable) {
    throw new Error('operational_class_students ساخته نشد');
  }
  if (result.remainingLegacyColumns.length) {
    throw new Error(`ستون‌های legacy هنوز موجودند: ${result.remainingLegacyColumns.join(', ')}`);
  }
  if (!result.uniqueActiveIndex) {
    throw new Error('ایندکس uq_ocs_student_active وجود ندارد');
  }
  console.log('smoke ensure: OK');
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
