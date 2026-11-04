import { ensureDailyReportsTables, query, pool } from '../db/index.js';

await ensureDailyReportsTables();
const r = await query<{ t: string | null; c: string | null }>(
  `SELECT to_regclass('internship.daily_reports')::text AS t,
          to_regclass('internship.daily_report_comments')::text AS c`,
);
console.log('tables:', r.rows[0]);
await pool.end();
