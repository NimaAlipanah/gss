/**
 * Generate internship.internship_course_catalog seed SQL from کد کارآموزی.xlsx
 * Usage: node scripts/genInternshipCourseCatalogSeed.mjs [path-to-xlsx]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import XLSX from 'xlsx';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const defaultXlsx = path.join(process.env.USERPROFILE || '', 'Downloads', 'کد کارآموزی.xlsx');
const xlsxPath = process.argv[2] || defaultXlsx;
const outPath = path.resolve(
  __dirname,
  '../../../../databases/assessment/03-internship/seed/internship-seed-internship-course-catalog-data.sql',
);

function esc(s) {
  return String(s ?? '').replace(/'/g, "''");
}

function pick(row, keys) {
  for (const k of keys) {
    if (row[k] != null && String(row[k]).trim()) return String(row[k]).trim();
  }
  return '';
}

const wb = XLSX.readFile(xlsxPath);
const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' });

const header = `-- Generated from ${path.basename(xlsxPath)}

CREATE SCHEMA IF NOT EXISTS internship;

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

CREATE INDEX IF NOT EXISTS idx_icc_course_id ON internship.internship_course_catalog (sida_course_id);

BEGIN;

INSERT INTO internship.internship_course_catalog (
  sida_major_id, sida_course_id, branch_label, occupational_field, professional_group,
  major_title, course_title, internship_hours, teaching_major_title, sort_order
) VALUES
`;

const valueLines = [];
for (let i = 0; i < rows.length; i += 1) {
  const r = rows[i];
  const major = pick(r, ['كد رشته رايانه\u200cاي', 'کد رشته رایانه\u200cای']);
  const course = pick(r, ['كد درس رايانه\u200cاي', 'کد درس رایانه\u200cای']);
  if (!major || !course) continue;
  const hoursRaw = pick(r, ['زمان درس کارآموزی']);
  const hours = Number(hoursRaw);
  valueLines.push(
    `  ('${esc(major)}', '${esc(course)}', '${esc(pick(r, ['شاخه']))}', '${esc(pick(r, ['زمينه', 'زمینه']))}', '${esc(pick(r, ['گروه']))}', '${esc(pick(r, ['رشته تحصيلي', 'رشته تحصیلی']))}', '${esc(pick(r, ['عنوان درس']))}', ${Number.isFinite(hours) ? hours : 0}, '${esc(pick(r, ['عنوان ابلاغ  رشته تدريس', 'عنوان ابلاغ رشته تدريس']))}', ${i + 1})`,
  );
}

const footer = `
ON CONFLICT (sida_major_id) DO UPDATE SET
  sida_course_id = EXCLUDED.sida_course_id,
  branch_label = EXCLUDED.branch_label,
  occupational_field = EXCLUDED.occupational_field,
  professional_group = EXCLUDED.professional_group,
  major_title = EXCLUDED.major_title,
  course_title = EXCLUDED.course_title,
  internship_hours = EXCLUDED.internship_hours,
  teaching_major_title = EXCLUDED.teaching_major_title,
  sort_order = EXCLUDED.sort_order,
  updated_at = NOW();

COMMIT;
`;

const sql = header + valueLines.join(',\n') + footer;
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, sql, 'utf8');
console.log(`[genInternshipCourseCatalogSeed] ${valueLines.length} rows -> ${outPath}`);
