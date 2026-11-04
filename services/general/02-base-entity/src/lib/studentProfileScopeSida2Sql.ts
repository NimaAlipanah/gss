import {
  buildSqlAndBindForJsonCriteria,
  type JsonFieldCriteria,
} from './jsonFieldCriteria.js';
import { VOCATIONAL_STAGETYPE_IDS, sqlVocationalSchoolFromSida2 } from './vocationalSchool.js';

/** preset کارورزی: stagetype_id IN (12, 15, 37) — بدون jsonb_array_elements */
export function isVocationalStagetypeSida2Criteria(criteria: JsonFieldCriteria): boolean {
  if (criteria.length !== 1) return false;
  const c = criteria[0];
  if (c?.field !== 'stagetype_id' || c.op !== 'in') return false;
  const raw = Array.isArray(c.value) ? c.value : [c.value];
  const got = raw
    .map((v) => Number.parseInt(String(v ?? '').trim(), 10))
    .filter((n) => Number.isFinite(n))
    .sort((a, b) => a - b);
  const want = [...VOCATIONAL_STAGETYPE_IDS].sort((a, b) => a - b);
  return got.length === want.length && got.every((v, i) => v === want[i]);
}

/** فیلتر sida2 روی alias جدول ir_organs (مثلاً o.) */
export function buildOrganSida2FilterSql(
  criteria: JsonFieldCriteria,
  bindOffset: number,
): { sql: string; bind: unknown[] } {
  if (isVocationalStagetypeSida2Criteria(criteria)) {
    return { sql: sqlVocationalSchoolFromSida2('o.'), bind: [] };
  }
  const frag = buildSqlAndBindForJsonCriteria('o.sida2', [], criteria, bindOffset);
  return { sql: frag.sql, bind: frag.bind };
}
