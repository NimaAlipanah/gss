/**
 * backfill جنسیت هنرجو (registrantGender) از totalschool — API داخلی **موجود** base-entity.
 *
 * فقط این کلیدها نوشته/اصلاح می‌شوند:
 *   registrantGender, registrantGenderSource, gender (آینهٔ فردی)
 * هرگز studentGender (مشمولین مجوز) یا schoolTypeGender ساخته نمی‌شود.
 *
 * ایمنی:
 * - فقط ردیف‌های بدون registrantGender معتبر (مگر --force)
 * - status <> 'draft' و کد ملی ۱۰ رقمی در form_data
 * - totalschool بدون sextype_id → skip
 * - idempotent UPDATE با guard روی registrantGender خالی
 * - studentGender فقط در صورت misplaced (inferred/both) حذف می‌شود — نه overwrite
 *
 * Usage:
 *   npm run backfill:location-registrant-gender -- --dry-run
 *   npm run backfill:location-registrant-gender -- --limit=500
 *   npm run backfill:location-registrant-gender -- --force
 */
import '../loadEnv.js';
import { pool, query } from '../db/index.js';
import {
  buildRegistrantGenderPatch,
  nationalIdFromFormData,
  normalizeRegistrantGenderCode,
  resolveRegistrantGenderByNatcodes,
  shouldSkipRegistrantGenderBackfill,
} from '../lib/locationRegistrantGender.js';

const BATCH_SIZE = 64;

type Row = {
  id: string;
  form_data: Record<string, unknown> | null;
};

function formDataJsonRemoveKeys(
  baseExpr: string,
  removeKeys: string[],
): string {
  if (!removeKeys.length) return baseExpr;
  const minus = removeKeys.map((k) => `'${k.replace(/'/g, "''")}'`).join(' - ');
  return `(${baseExpr} - ${minus})`;
}

async function loadCandidateRows(limit: number, force: boolean): Promise<Row[]> {
  const missingGenderOnly = force
    ? 'TRUE'
    : `NULLIF(BTRIM(COALESCE(form_data->>'registrantGender', '')), '') IS NULL`;
  const { rows } = await query<Row>(
    `SELECT id, form_data
     FROM internship.location_registrations
     WHERE status <> 'draft'
       AND NULLIF(
         regexp_replace(COALESCE(form_data->>'nationalId', form_data->>'natCode', ''), '[^0-9]', '', 'g'),
         ''
       ) ~ '^[0-9]{10}$'
       AND ${missingGenderOnly}
     ORDER BY updated_at DESC
     LIMIT $1`,
    [limit],
  );
  return rows;
}

async function countPreviewCandidates(force: boolean): Promise<number> {
  const missingGenderOnly = force
    ? 'TRUE'
    : `NULLIF(BTRIM(COALESCE(form_data->>'registrantGender', '')), '') IS NULL`;
  const r = await query<{ cnt: number }>(
    `SELECT COUNT(*)::int AS cnt
     FROM internship.location_registrations
     WHERE status <> 'draft'
       AND NULLIF(
         regexp_replace(COALESCE(form_data->>'nationalId', form_data->>'natCode', ''), '[^0-9]', '', 'g'),
         ''
       ) ~ '^[0-9]{10}$'
       AND ${missingGenderOnly}`,
  );
  return r.rows[0]?.cnt ?? 0;
}

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const force = process.argv.includes('--force');
  const limitArg = process.argv.find((a) => a.startsWith('--limit='));
  const limit = limitArg ? Math.max(1, Number(limitArg.split('=')[1]) || 500) : 2000;

  const previewTotal = await countPreviewCandidates(force);
  console.log(
    `[backfill:location-registrant-gender] dryRun=${dryRun} force=${force} limit=${limit} previewCandidates=${previewTotal}`,
  );

  const rows = await loadCandidateRows(limit, force);
  if (!rows.length) {
    console.log('[backfill:location-registrant-gender] no candidate rows in this batch');
    return;
  }

  const natByRowId = new Map<string, string>();
  const uniqueNats = new Set<string>();
  for (const row of rows) {
    const fd = row.form_data && typeof row.form_data === 'object' ? row.form_data : {};
    if (shouldSkipRegistrantGenderBackfill(fd, force)) continue;
    const nat = nationalIdFromFormData(fd);
    if (!/^\d{10}$/.test(nat)) continue;
    natByRowId.set(row.id, nat);
    uniqueNats.add(nat);
  }

  const genderByNat = new Map<string, 'male' | 'female' | null>();
  const natList = [...uniqueNats];
  for (let i = 0; i < natList.length; i += BATCH_SIZE) {
    const chunk = natList.slice(i, i + BATCH_SIZE);
    const resolved = await resolveRegistrantGenderByNatcodes(chunk);
    for (const nat of chunk) {
      genderByNat.set(nat, resolved[nat] ?? null);
    }
  }

  let updated = 0;
  let skippedNoNat = 0;
  let skippedNoGender = 0;
  let skippedAlready = 0;
  let strippedStudentGender = 0;

  for (const row of rows) {
    const fd = row.form_data && typeof row.form_data === 'object' ? row.form_data : {};
    if (shouldSkipRegistrantGenderBackfill(fd, force)) {
      skippedAlready += 1;
      continue;
    }
    if (normalizeRegistrantGenderCode(fd.registrantGender) && !force) {
      skippedAlready += 1;
      continue;
    }
    const nat = natByRowId.get(row.id);
    if (!nat) {
      skippedNoNat += 1;
      continue;
    }
    const gender = genderByNat.get(nat) ?? null;
    if (!gender) {
      skippedNoGender += 1;
      continue;
    }
    const { patch, removeKeys } = buildRegistrantGenderPatch(gender, 'totalschool_backfill', fd);
    if (removeKeys.includes('studentGender')) strippedStudentGender += 1;

    if (dryRun) {
      updated += 1;
      continue;
    }

    const mergedExpr = formDataJsonRemoveKeys(`form_data || $2::jsonb`, removeKeys);
    const whereGuard = force
      ? 'id = $1'
      : `id = $1 AND (
           NULLIF(BTRIM(COALESCE(form_data->>'registrantGender', '')), '') IS NULL
           OR NOT (BTRIM(COALESCE(form_data->>'registrantGender', '')) IN ('male', 'female'))
         )`;

    const result = await query(
      `UPDATE internship.location_registrations
       SET form_data = ${mergedExpr},
           updated_at = NOW()
       WHERE ${whereGuard}`,
      [row.id, JSON.stringify(patch)],
    );
    if ((result.rowCount ?? 0) > 0) updated += 1;
  }

  console.log(
    `[backfill:location-registrant-gender] batch=${rows.length} updated=${updated} skippedNoNat=${skippedNoNat} skippedNoGender=${skippedNoGender} skippedAlready=${skippedAlready} strippedStudentGender=${strippedStudentGender}`,
  );
}

main()
  .catch((err) => {
    console.error('[backfill:location-registrant-gender]', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
