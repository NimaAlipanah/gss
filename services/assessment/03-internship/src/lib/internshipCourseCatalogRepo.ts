import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { query } from '../db/index.js';

export type InternshipCourseCatalogRecord = {
  sidaMajorId: string;
  sidaCourseId: string;
  branchLabel: string;
  occupationalField: string;
  professionalGroup: string;
  majorTitle: string;
  courseTitle: string;
  internshipHours: number;
  teachingMajorTitle: string;
  sortOrder: number;
};

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SEED_FILE_NAME = 'internship-seed-internship-course-catalog-data.sql';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function serviceRoot(): string {
  return path.resolve(__dirname, '../..');
}

/** فقط برای اسکریپت دستی seed — boot از فایل نمی‌خواند. */
export function internshipCourseCatalogSeedSqlCandidates(): string[] {
  const fromEnv = str(process.env.INTERNSHIP_COURSE_CATALOG_SEED_SQL_PATH);
  const repo = path.resolve(
    serviceRoot(),
    '../../../databases/assessment/03-internship/seed',
    SEED_FILE_NAME,
  );
  return [...new Set([fromEnv, repo].filter(Boolean))];
}

export function findInternshipCourseCatalogSeedSqlPath(): string | null {
  for (const candidate of internshipCourseCatalogSeedSqlCandidates()) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

export function resolveInternshipCourseCatalogSeedSqlPath(): string {
  return findInternshipCourseCatalogSeedSqlPath() ?? internshipCourseCatalogSeedSqlCandidates().at(-1)!;
}

/** فقط DDL — اگر جدول خالی باشد از دیسک seed نمی‌شود. */
export async function ensureInternshipCourseCatalogTable(): Promise<void> {
  await query(`
    CREATE TABLE IF NOT EXISTS internship.internship_course_catalog (
      sida_major_id TEXT PRIMARY KEY,
      sida_course_id TEXT NOT NULL,
      branch_label TEXT NOT NULL DEFAULT '',
      occupational_field TEXT NOT NULL DEFAULT '',
      professional_group TEXT NOT NULL DEFAULT '',
      major_title TEXT NOT NULL DEFAULT '',
      course_title TEXT NOT NULL DEFAULT '',
      internship_hours INT NOT NULL DEFAULT 0,
      teaching_major_title TEXT NOT NULL DEFAULT '',
      sort_order INT NOT NULL DEFAULT 0,
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_icc_course_id
      ON internship.internship_course_catalog (sida_course_id);
  `);
}

export async function countInternshipCourseCatalogRows(): Promise<number> {
  const res = await query<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM internship.internship_course_catalog`,
  );
  return Number(res.rows[0]?.count || 0);
}

/** بارگذاری دستی از SQL — فقط اسکریپت CLI، نه boot. */
export async function seedInternshipCourseCatalogFromSql(opts?: { force?: boolean }): Promise<{
  skipped: boolean;
  inserted: number;
  missingFile: boolean;
  seedPath: string | null;
}> {
  await ensureInternshipCourseCatalogTable();

  const existing = await countInternshipCourseCatalogRows();
  if (existing > 0 && !opts?.force) {
    return { skipped: true, inserted: 0, missingFile: false, seedPath: findInternshipCourseCatalogSeedSqlPath() };
  }

  const seedPath = findInternshipCourseCatalogSeedSqlPath();
  if (!seedPath) {
    return { skipped: false, inserted: 0, missingFile: true, seedPath: null };
  }

  const sql = fs.readFileSync(seedPath, 'utf8');
  await query(sql);
  const after = await countInternshipCourseCatalogRows();
  return { skipped: false, inserted: after, missingFile: false, seedPath };
}

function mapRow(row: Record<string, unknown>): InternshipCourseCatalogRecord {
  return {
    sidaMajorId: str(row.sida_major_id),
    sidaCourseId: str(row.sida_course_id),
    branchLabel: str(row.branch_label),
    occupationalField: str(row.occupational_field),
    professionalGroup: str(row.professional_group),
    majorTitle: str(row.major_title),
    courseTitle: str(row.course_title),
    internshipHours: Number(row.internship_hours) || 0,
    teachingMajorTitle: str(row.teaching_major_title),
    sortOrder: Number(row.sort_order) || 0,
  };
}

export async function getInternshipCourseCatalogByMajorIds(
  majorIds: string[],
): Promise<Map<string, InternshipCourseCatalogRecord>> {
  const ids = [...new Set(majorIds.map(str).filter(Boolean))];
  const out = new Map<string, InternshipCourseCatalogRecord>();
  if (!ids.length) return out;

  const res = await query<Record<string, unknown>>(
    `SELECT * FROM internship.internship_course_catalog WHERE sida_major_id = ANY($1::text[])`,
    [ids],
  );
  for (const row of res.rows) {
    const rec = mapRow(row);
    if (rec.sidaMajorId) out.set(rec.sidaMajorId, rec);
  }
  return out;
}
