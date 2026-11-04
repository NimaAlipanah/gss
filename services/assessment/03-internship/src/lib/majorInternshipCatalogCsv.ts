import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCsv, normalizeMajorTitle } from './sidaMajorsCsv.js';

export interface MajorInternshipCatalogCsvRow {
  sidaMajorId: string;
  professionalGroupKey: string;
  professionalGroupLabel: string;
  occupationalFieldKey: string;
  occupationalFieldLabel: string;
  majorTitle: string;
  internshipHours: number;
  sortOrder: number;
}

/** متن خراب CSV (فارسی به _ تبدیل شده یا فقط علائم) */
export function isCorruptedPersianLabel(value: string): boolean {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) return true;
  if (/^[\s_\-–—.(),[\]{}]+$/.test(trimmed)) return true;
  const withoutUnder = trimmed.replace(/_/g, '').trim();
  return !withoutUnder;
}

/** مسیر CSV ساعت‌ها و گروه‌های شغلی — env یا data/major_internship_hours.csv */
export function resolveMajorInternshipHoursCsvPath(): string {
  const fromEnv = String(process.env.INTERNSHIP_MAJOR_HOURS_CSV_PATH || '').trim();
  if (fromEnv) return fromEnv;
  const serviceRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
  return path.join(serviceRoot, 'data', 'major_internship_hours.csv');
}

/**
 * پارس CSV سلسله‌مراتبی:
 * ستون‌ها: گروه حرفه‌ای و شغلی | رشته شغلی | رشته | کد رشته | ساعت
 */
export function parseMajorInternshipHoursCsv(text: string): MajorInternshipCatalogCsvRow[] {
  const matrix = parseCsv(text);
  if (!matrix.length) return [];

  const groupLabelByKey = new Map<string, string>();
  const fieldLabelByKey = new Map<string, string>();
  const out: MajorInternshipCatalogCsvRow[] = [];

  let currentGroupKey = '';
  let currentFieldKey = '';
  let groupIndex = 0;
  let fieldIndex = 0;
  let sortOrder = 0;

  for (let i = 1; i < matrix.length; i += 1) {
    const row = matrix[i] || [];
    while (row.length < 5) row.push('');
    const [groupCell, fieldCell, titleCell, majorIdCell, hoursCell] = row.map((c) => String(c ?? '').trim());

    if (groupCell) {
      groupIndex += 1;
      fieldIndex = 0;
      currentGroupKey = `grp_${groupIndex}`;
      if (!isCorruptedPersianLabel(groupCell)) {
        groupLabelByKey.set(currentGroupKey, groupCell);
      }
    }
    if (fieldCell) {
      fieldIndex += 1;
      currentFieldKey = `${currentGroupKey}_fld_${fieldIndex}`;
      if (!isCorruptedPersianLabel(fieldCell)) {
        fieldLabelByKey.set(currentFieldKey, fieldCell);
      }
    }
    if (!currentGroupKey || !currentFieldKey) continue;

    const sidaMajorId = majorIdCell.replace(/\D/g, '');
    if (!sidaMajorId) continue;

    const internshipHours = Number(hoursCell);
    if (!Number.isFinite(internshipHours) || internshipHours <= 0) continue;

    const majorTitle = isCorruptedPersianLabel(titleCell) ? '' : normalizeMajorTitle(titleCell);
    sortOrder += 1;
    out.push({
      sidaMajorId,
      professionalGroupKey: currentGroupKey,
      professionalGroupLabel: groupLabelByKey.get(currentGroupKey) || '',
      occupationalFieldKey: currentFieldKey,
      occupationalFieldLabel: fieldLabelByKey.get(currentFieldKey) || '',
      majorTitle,
      internshipHours,
      sortOrder,
    });
  }

  return out;
}

/** برچسب‌های فارسی از واژه‌نامه سیدا — وقتی سلول‌های CSV خراب‌اند */
export function resolveCatalogLabelsWithSida(
  rows: MajorInternshipCatalogCsvRow[],
  sidaLabels: Record<string, string>,
): MajorInternshipCatalogCsvRow[] {
  const cleanMajorTitle = (majorId: string, csvTitle: string): string => {
    if (!isCorruptedPersianLabel(csvTitle)) return normalizeMajorTitle(csvTitle);
    const fromSida = String(sidaLabels[majorId] ?? '').trim();
    return fromSida || `رشته ${majorId}`;
  };

  const withTitles = rows.map((row) => ({
    ...row,
    majorTitle: cleanMajorTitle(row.sidaMajorId, row.majorTitle),
  }));

  const firstMajorInGroup = new Map<string, string>();
  const firstMajorInField = new Map<string, string>();
  for (const row of withTitles) {
    if (!firstMajorInGroup.has(row.professionalGroupKey)) {
      firstMajorInGroup.set(row.professionalGroupKey, row.majorTitle);
    }
    if (!firstMajorInField.has(row.occupationalFieldKey)) {
      firstMajorInField.set(row.occupationalFieldKey, row.majorTitle);
    }
  }

  return withTitles.map((row) => ({
    ...row,
    professionalGroupLabel: !isCorruptedPersianLabel(row.professionalGroupLabel)
      ? row.professionalGroupLabel
      : firstMajorInGroup.get(row.professionalGroupKey) ||
        `گروه ${row.professionalGroupKey.replace('grp_', '')}`,
    occupationalFieldLabel: !isCorruptedPersianLabel(row.occupationalFieldLabel)
      ? row.occupationalFieldLabel
      : firstMajorInField.get(row.occupationalFieldKey) || row.majorTitle,
  }));
}

export async function loadMajorInternshipHoursCsvRows(): Promise<MajorInternshipCatalogCsvRow[]> {
  const csvPath = resolveMajorInternshipHoursCsvPath();
  const text = await fs.readFile(csvPath, 'utf8');
  return parseMajorInternshipHoursCsv(text);
}
