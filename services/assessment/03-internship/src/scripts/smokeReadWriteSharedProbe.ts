import { endInternshipPools, query, readPool, withInternshipTransaction, writePool } from '../db/index.js';

if (readPool === writePool) {
  throw new Error('INTERNSHIP_DATABASE_READ_URL and INTERNSHIP_DATABASE_WRITE_URL must be different connections');
}

const tables = [
  'timing_permission_cases',
  'location_registrations',
  'operational_classes',
  'course_staff_assignment_profiles',
  'class_grade_profiles',
  'daily_reports',
  'course_surveys',
  'internship_workplaces',
  'workplace_experiences',
  'guest_teacher_memberships',
  'guest_student_memberships',
  'app_config',
  'permit_requests',
  'hr_roster_events',
];

let reads = 0;
for (const t of tables) {
  try {
    const r = await query<{ c: number }>(`SELECT COUNT(*)::int AS c FROM internship.${t}`);
    console.log('READ ok', t, r.rows[0]?.c);
    reads += 1;
  } catch (err) {
    const code = err && typeof err === 'object' && 'code' in err ? String((err as { code: string }).code) : '';
    console.log('READ skip', t, code || (err instanceof Error ? err.message : err));
  }
}

await query(`
  CREATE TABLE IF NOT EXISTS internship._rw_probe (
    id TEXT PRIMARY KEY,
    n INT NOT NULL DEFAULT 0
  )
`);
const id = `probe_${Date.now()}`;
await query(`INSERT INTO internship._rw_probe (id, n) VALUES ($1, 1)`, [id]);
await withInternshipTransaction(async (client) => {
  await client.query(`UPDATE internship._rw_probe SET n = n + 1 WHERE id = $1`, [id]);
});
const after = await query<{ n: number }>(`SELECT n FROM internship._rw_probe WHERE id = $1`, [id]);
await query(`DELETE FROM internship._rw_probe WHERE id = $1`, [id]);
await query(`DROP TABLE IF EXISTS internship._rw_probe`);
console.log('WRITE+TX ok n=', after.rows[0]?.n, 'reads=', reads);
await endInternshipPools();
