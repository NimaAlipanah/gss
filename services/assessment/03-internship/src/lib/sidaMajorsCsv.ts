import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Group (SIDA) → شاخهٔ کارورزی */
export const GROUP_TO_BRANCH: Record<number, string> = {
  1: 'art',
  3: 'industry',
  4: 'services',
  5: 'industry',
  7: 'agriculture',
  8: 'industry',
  9: 'services',
  10: 'industry',
};

export interface SidaMajorCsvRow {
  id: string;
  title: string;
  branchTypeId: number | null;
  group: number | null;
  fieldTypeId: number | null;
  stageTypeId: number | null;
  officialMajorId: string | null;
  branch: string;
}

export function normalizeMajorTitle(raw: unknown): string {
  return String(raw ?? '')
    .replace(/\u200c/g, ' ')
    .replace(/[\t\r\n]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Minimal RFC 4180 CSV parser */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (c === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (c === '"') {
        inQuotes = false;
      } else {
        field += c;
      }
      continue;
    }

    if (c === '"') {
      inQuotes = true;
    } else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n' || (c === '\r' && next === '\n')) {
      row.push(field);
      field = '';
      if (row.some((cell) => cell !== '')) rows.push(row);
      row = [];
      if (c === '\r') i += 1;
    } else if (c !== '\r') {
      field += c;
    }
  }

  if (field.length || row.length) {
    row.push(field);
    if (row.some((cell) => cell !== '')) rows.push(row);
  }

  return rows;
}

function intOrNull(v: unknown): number | null {
  const n = parseInt(String(v ?? '').trim(), 10);
  return Number.isFinite(n) ? n : null;
}

function branchFromGroup(group: number | null): string {
  if (group == null) return '';
  return GROUP_TO_BRANCH[group] || '';
}

export function parseMajorIdCsvText(csv: string): SidaMajorCsvRow[] {
  let text = csv;
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);

  const rows = parseCsv(text);
  const header = rows[0];
  if (!header || header[0] !== 'Id') {
    throw new Error(`Unexpected CSV header: ${header?.[0] ?? 'empty'}`);
  }

  const entries: SidaMajorCsvRow[] = [];
  for (let i = 1; i < rows.length; i += 1) {
    const r = rows[i];
    if (!r?.length) continue;
    const id = String(r[0] ?? '').trim();
    if (!id || id === '0') continue;
    const title = normalizeMajorTitle(r[1]);
    if (!title || title === 'نامشخص') continue;

    const group = intOrNull(r[5]);
    entries.push({
      id,
      title,
      branchTypeId: intOrNull(r[2]),
      group,
      fieldTypeId: intOrNull(r[6]),
      stageTypeId: intOrNull(r[13]),
      officialMajorId: String(r[14] ?? '').trim() || null,
      branch: branchFromGroup(group),
    });
  }

  return entries;
}

const serviceRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');

/** مسیر CSV — env یا data/major_id.csv در ریشهٔ سرویس */
export function resolveMajorIdCsvPath(): string {
  const fromEnv = String(process.env.INTERNSHIP_SIDA_MAJORS_CSV_PATH || '').trim();
  if (fromEnv) return path.resolve(fromEnv);
  return path.join(serviceRoot, 'data', 'major_id.csv');
}

export async function loadMajorIdCsvRows(): Promise<SidaMajorCsvRow[]> {
  const csvPath = resolveMajorIdCsvPath();
  const raw = await fs.readFile(csvPath, 'utf8');
  return parseMajorIdCsvText(raw);
}
