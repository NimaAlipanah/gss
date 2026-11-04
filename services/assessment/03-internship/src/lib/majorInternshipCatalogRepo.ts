import type { MajorsByGrade } from '../integrations/meduSida/schoolCapacity.js';
import { query } from '../db/index.js';
import {
  loadMajorInternshipHoursCsvRows,
  resolveCatalogLabelsWithSida,
} from './majorInternshipCatalogCsv.js';
import { loadMajorIdCsvRows, normalizeMajorTitle } from './sidaMajorsCsv.js';

export interface MajorInternshipCatalogRecord {
  sidaMajorId: string;
  professionalGroupKey: string;
  professionalGroupLabel: string;
  occupationalFieldKey: string;
  occupationalFieldLabel: string;
  majorTitle: string;
  internshipHours: number;
  sortOrder: number;
}

export interface VocationalGroupOption {
  key: string;
  label: string;
}

export interface VocationalFieldOption {
  key: string;
  label: string;
  groupKey: string;
}

export interface MajorCatalogApiRecord {
  id: string;
  title: string;
  branch: string;
  professionalGroupKey: string;
  professionalGroupLabel: string;
  occupationalFieldKey: string;
  occupationalFieldLabel: string;
  internshipHours: number;
}

export interface EnrichedMajorOption {
  majorId: string;
  capacity: number;
  professionalGroupKey: string;
  professionalGroupLabel: string;
  occupationalFieldKey: string;
  occupationalFieldLabel: string;
  majorTitle: string;
  internshipHours: number;
  label: string;
}

export interface VocationalTreeByGrade {
  groups: VocationalGroupOption[];
  fieldsByGroup: Record<string, VocationalFieldOption[]>;
}

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export async function ensureMajorInternshipCatalogTable() {
  await query(`
    CREATE TABLE IF NOT EXISTS internship.major_internship_catalog (
      sida_major_id TEXT PRIMARY KEY,
      professional_group_key TEXT NOT NULL,
      professional_group_label TEXT NOT NULL DEFAULT '',
      occupational_field_key TEXT NOT NULL,
      occupational_field_label TEXT NOT NULL DEFAULT '',
      major_title TEXT NOT NULL DEFAULT '',
      internship_hours INT NOT NULL,
      sort_order INT NOT NULL DEFAULT 0,
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_mic_group_key
      ON internship.major_internship_catalog (professional_group_key);
    CREATE INDEX IF NOT EXISTS idx_mic_field_key
      ON internship.major_internship_catalog (occupational_field_key);
    CREATE INDEX IF NOT EXISTS idx_mic_group_field
      ON internship.major_internship_catalog (professional_group_key, occupational_field_key);
  `);
}

export async function dropLegacySidaMajorsTable() {
  await query(`DROP TABLE IF EXISTS internship.sida_majors`);
}

export async function countMajorInternshipCatalogRows(): Promise<number> {
  const res = await query<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM internship.major_internship_catalog`,
  );
  return Number(res.rows[0]?.count || 0);
}

export async function seedMajorInternshipCatalogFromCsv(opts?: {
  force?: boolean;
  skipEnsureTable?: boolean;
}) {
  if (!opts?.skipEnsureTable) {
    await ensureMajorInternshipCatalogTable();
  }
  const existing = await countMajorInternshipCatalogRows();
  if (existing > 0 && !opts?.force) {
    return { skipped: true as const, inserted: 0 };
  }

  const rawRows = await loadMajorInternshipHoursCsvRows();
  const majorIdRows = await loadMajorIdCsvRows();
  const titleByMajorId = Object.fromEntries(majorIdRows.map((r) => [r.id, r.title]));
  const rows = resolveCatalogLabelsWithSida(rawRows, titleByMajorId);

  let inserted = 0;
  for (const row of rows) {
    const majorTitle = row.majorTitle;
    await query(
      `INSERT INTO internship.major_internship_catalog (
         sida_major_id,
         professional_group_key,
         professional_group_label,
         occupational_field_key,
         occupational_field_label,
         major_title,
         internship_hours,
         sort_order,
         updated_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW())
       ON CONFLICT (sida_major_id) DO UPDATE SET
         professional_group_key = EXCLUDED.professional_group_key,
         professional_group_label = EXCLUDED.professional_group_label,
         occupational_field_key = EXCLUDED.occupational_field_key,
         occupational_field_label = EXCLUDED.occupational_field_label,
         major_title = EXCLUDED.major_title,
         internship_hours = EXCLUDED.internship_hours,
         sort_order = EXCLUDED.sort_order,
         updated_at = NOW()`,
      [
        row.sidaMajorId,
        row.professionalGroupKey,
        row.professionalGroupLabel,
        row.occupationalFieldKey,
        row.occupationalFieldLabel,
        majorTitle,
        row.internshipHours,
        row.sortOrder,
      ],
    );
    inserted += 1;
  }

  return { skipped: false as const, inserted };
}

export async function getProfessionalGroupLabelsByKeys(
  groupKeys: string[],
): Promise<Record<string, string>> {
  const uniq = Array.from(new Set(groupKeys.map(str).filter(Boolean)));
  if (!uniq.length) return {};

  const res = await query<{
    professional_group_key: string;
    professional_group_label: string;
  }>(
    `SELECT DISTINCT professional_group_key, professional_group_label
     FROM internship.major_internship_catalog
     WHERE professional_group_key = ANY($1::text[])`,
    [uniq],
  );

  const out: Record<string, string> = {};
  for (const row of res.rows) {
    const key = str(row.professional_group_key);
    const label = str(row.professional_group_label);
    if (key && label) out[key] = label;
  }
  return out;
}

export function collectMajorIdsFromMajorsByGrade(majorsByGrade: MajorsByGrade): string[] {
  const ids = new Set<string>();
  for (const list of Object.values(majorsByGrade)) {
    for (const row of list) {
      const id = str(row.majorId);
      if (id) ids.add(id);
    }
  }
  return [...ids];
}

let sidaMajorTitleByIdCache: Record<string, string> | null = null;

async function sidaMajorTitlesById(): Promise<Record<string, string>> {
  if (sidaMajorTitleByIdCache) return sidaMajorTitleByIdCache;
  try {
    const rows = await loadMajorIdCsvRows();
    sidaMajorTitleByIdCache = Object.fromEntries(
      rows.map((r) => [str(r.id), normalizeMajorTitle(r.title)]).filter(([id, title]) => id && title),
    );
  } catch {
    sidaMajorTitleByIdCache = {};
  }
  return sidaMajorTitleByIdCache ?? {};
}

function isPlaceholderMajorTitle(id: string, title: string): boolean {
  const t = str(title);
  return !t || t === id || t === `رشته ${id}`;
}

export async function getMajorLabelsByIds(ids: string[]): Promise<Record<string, string>> {
  const uniq = [...new Set(ids.map((id) => str(id)).filter(Boolean))];
  const out: Record<string, string> = {};
  if (!uniq.length) return out;

  const catalog = await getMajorInternshipCatalogByIds(uniq);
  const needSida = uniq.filter((id) => isPlaceholderMajorTitle(id, catalog[id]?.majorTitle || ''));
  const sidaTitles = needSida.length ? await sidaMajorTitlesById() : {};

  for (const id of uniq) {
    const fromCat = str(catalog[id]?.majorTitle);
    const fromSida = str(sidaTitles[id]);
    if (!isPlaceholderMajorTitle(id, fromCat)) {
      out[id] = fromCat;
    } else if (fromSida) {
      out[id] = fromSida;
    } else {
      out[id] = `رشته ${id}`;
    }
  }
  return out;
}

export async function getMajorRecordsByIds(
  ids: string[],
): Promise<Record<string, MajorCatalogApiRecord>> {
  const uniq = [...new Set(ids.map((id) => str(id)).filter(Boolean))];
  const out: Record<string, MajorCatalogApiRecord> = {};
  if (!uniq.length) return out;

  const catalog = await getMajorInternshipCatalogByIds(uniq);
  for (const id of uniq) {
    const rec = catalog[id];
    if (!rec) continue;
    out[id] = {
      id,
      title: rec.majorTitle || `رشته ${id}`,
      branch: rec.professionalGroupLabel,
      professionalGroupKey: rec.professionalGroupKey,
      professionalGroupLabel: rec.professionalGroupLabel,
      occupationalFieldKey: rec.occupationalFieldKey,
      occupationalFieldLabel: rec.occupationalFieldLabel,
      internshipHours: rec.internshipHours,
    };
  }
  return out;
}

export async function getMajorInternshipCatalogByIds(
  majorIds: string[],
): Promise<Record<string, MajorInternshipCatalogRecord>> {
  const uniq = Array.from(new Set(majorIds.map(str).filter(Boolean)));
  if (!uniq.length) return {};

  const res = await query<{
    sida_major_id: string;
    professional_group_key: string;
    professional_group_label: string;
    occupational_field_key: string;
    occupational_field_label: string;
    major_title: string;
    internship_hours: number;
    sort_order: number;
  }>(
    `SELECT sida_major_id, professional_group_key, professional_group_label,
            occupational_field_key, occupational_field_label, major_title,
            internship_hours, sort_order
     FROM internship.major_internship_catalog
     WHERE sida_major_id = ANY($1::text[])`,
    [uniq],
  );

  const out: Record<string, MajorInternshipCatalogRecord> = {};
  for (const row of res.rows) {
    out[row.sida_major_id] = {
      sidaMajorId: row.sida_major_id,
      professionalGroupKey: row.professional_group_key,
      professionalGroupLabel: row.professional_group_label,
      occupationalFieldKey: row.occupational_field_key,
      occupationalFieldLabel: row.occupational_field_label,
      majorTitle: row.major_title,
      internshipHours: Number(row.internship_hours),
      sortOrder: Number(row.sort_order),
    };
  }
  return out;
}

/** نگاشت زمینهٔ هدایت دهم → professional_group_key در major_internship_catalog */
export const GRADE10_FIELD_AREA_TO_CATALOG_GROUP_KEYS: Record<string, readonly string[]> = {
  keshavarzi: ['grp_1'],
  honar: ['grp_2'],
  sanat: [
    'grp_4',
    'grp_5',
    'grp_11',
    'grp_12',
    'grp_13',
    'grp_14',
    'grp_16',
    'grp_17',
    'grp_18',
    'grp_19',
    'grp_20',
    'grp_21',
  ],
  khadamat: ['grp_3', 'grp_6', 'grp_7', 'grp_8', 'grp_9', 'grp_10', 'grp_15'],
};

export type CatalogMajorListItem = {
  sidaMajorId: string;
  majorTitle: string;
  professionalGroupKey: string;
  professionalGroupLabel: string;
  occupationalFieldKey: string;
  occupationalFieldLabel: string;
};

export function resolveCatalogGroupKeysForFieldArea(fieldArea: unknown): string[] {
  const key = str(fieldArea).toLowerCase();
  return [...(GRADE10_FIELD_AREA_TO_CATALOG_GROUP_KEYS[key] ?? [])];
}

/** فهرست رشته‌های جزئی کاتالوگ برای یک زمینه هدایت (صنعت/خدمات/کشاورزی/هنر) */
export async function listMajorsByGuidanceFieldArea(
  fieldArea: unknown,
): Promise<CatalogMajorListItem[]> {
  const groupKeys = resolveCatalogGroupKeysForFieldArea(fieldArea);
  if (!groupKeys.length) return [];

  const res = await query<{
    sida_major_id: string;
    professional_group_key: string;
    professional_group_label: string;
    occupational_field_key: string;
    occupational_field_label: string;
    major_title: string;
    sort_order: number;
  }>(
    `SELECT sida_major_id, professional_group_key, professional_group_label,
            occupational_field_key, occupational_field_label, major_title, sort_order
     FROM internship.major_internship_catalog
     WHERE professional_group_key = ANY($1::text[])
     ORDER BY sort_order ASC, major_title ASC`,
    [groupKeys],
  );

  return res.rows.map((row) => ({
    sidaMajorId: str(row.sida_major_id),
    majorTitle: str(row.major_title) || `رشته ${row.sida_major_id}`,
    professionalGroupKey: str(row.professional_group_key),
    professionalGroupLabel: str(row.professional_group_label),
    occupationalFieldKey: str(row.occupational_field_key),
    occupationalFieldLabel: str(row.occupational_field_label),
  }));
}

function buildVocationalTree(
  enrichedByGrade: Record<string, EnrichedMajorOption[]>,
): Record<string, VocationalTreeByGrade> {
  const out: Record<string, VocationalTreeByGrade> = {};
  for (const [grade, majors] of Object.entries(enrichedByGrade)) {
    const groupMap = new Map<string, VocationalGroupOption>();
    const fieldsByGroup: Record<string, Map<string, VocationalFieldOption>> = {};

    for (const m of majors) {
      if (!groupMap.has(m.professionalGroupKey)) {
        groupMap.set(m.professionalGroupKey, {
          key: m.professionalGroupKey,
          label: m.professionalGroupLabel,
        });
      }
      fieldsByGroup[m.professionalGroupKey] ||= new Map();
      if (!fieldsByGroup[m.professionalGroupKey].has(m.occupationalFieldKey)) {
        fieldsByGroup[m.professionalGroupKey].set(m.occupationalFieldKey, {
          key: m.occupationalFieldKey,
          label: m.occupationalFieldLabel,
          groupKey: m.professionalGroupKey,
        });
      }
    }

    out[grade] = {
      groups: Array.from(groupMap.values()).sort((a, b) => a.label.localeCompare(b.label, 'fa')),
      fieldsByGroup: Object.fromEntries(
        Object.entries(fieldsByGroup).map(([groupKey, fieldMap]) => [
          groupKey,
          Array.from(fieldMap.values()).sort((a, b) => a.label.localeCompare(b.label, 'fa')),
        ]),
      ),
    };
  }
  return out;
}

export async function enrichMajorsByGradeWithCatalog(
  majorsByGrade: MajorsByGrade,
  majorLabels: Record<string, string>,
): Promise<{
  majorsByGrade: Record<string, EnrichedMajorOption[]>;
  vocationalTreeByGrade: Record<string, VocationalTreeByGrade>;
  catalogByMajorId: Record<string, MajorInternshipCatalogRecord>;
}> {
  const allMajorIds: string[] = [];
  for (const list of Object.values(majorsByGrade)) {
    for (const row of list) {
      allMajorIds.push(str(row.majorId));
    }
  }
  const catalogByMajorId = await getMajorInternshipCatalogByIds(allMajorIds);

  const enrichedByGrade: Record<string, EnrichedMajorOption[]> = {};
  const enrichedCatalogByMajorId: Record<string, MajorInternshipCatalogRecord> = {};
  for (const [grade, list] of Object.entries(majorsByGrade)) {
    enrichedByGrade[grade] = list
      .map((row) => {
        const majorId = str(row.majorId);
        const catalog = catalogByMajorId[majorId];
        if (!catalog) return null;
        const majorTitle = catalog.majorTitle || majorLabels[majorId] || `رشته ${majorId}`;
        const hours = catalog.internshipHours;
        enrichedCatalogByMajorId[majorId] = catalog;
        return {
          majorId,
          capacity: Number(row.capacity || 0),
          professionalGroupKey: catalog.professionalGroupKey,
          professionalGroupLabel: catalog.professionalGroupLabel,
          occupationalFieldKey: catalog.occupationalFieldKey,
          occupationalFieldLabel: catalog.occupationalFieldLabel,
          majorTitle,
          internshipHours: hours,
          label: `${majorTitle}${hours ? ` — ${hours} ساعت` : ''}`,
        };
      })
      .filter((row): row is EnrichedMajorOption => row !== null)
      .sort((a, b) => a.label.localeCompare(b.label, 'fa'));
  }

  return {
    majorsByGrade: enrichedByGrade,
    vocationalTreeByGrade: buildVocationalTree(enrichedByGrade),
    catalogByMajorId: enrichedCatalogByMajorId,
  };
}
