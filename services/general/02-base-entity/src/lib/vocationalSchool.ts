/** فنی‌حرفه‌ای (۱۲)، کاردانش (۱۵)، و stagetype ۳۷ — فقط این مدارس در کارورزی/کارآموزی */
export const VOCATIONAL_STAGETYPE_IDS = [12, 15, 37] as const

export type VocationalStagetypeId = (typeof VOCATIONAL_STAGETYPE_IDS)[number]

export function isVocationalStagetypeId(id: number | null | undefined): boolean {
  if (id == null || !Number.isFinite(id)) return false
  return (VOCATIONAL_STAGETYPE_IDS as readonly number[]).includes(id)
}

/** شرط SQL روی ستون sida2 در entity.ir_organs — alias جدول اختیاری (مثلاً o.) */
export function sqlVocationalSchoolFromSida2(tableAlias = ''): string {
  const col = `${tableAlias}sida2`
  const ids = VOCATIONAL_STAGETYPE_IDS.join(', ')
  return `NULLIF(TRIM(COALESCE(${col}->>'stagetype_id', '')), '')::int IN (${ids})`
}

export function parseStagetypeIdFromSida2(sida2: unknown): number | null {
  if (!sida2 || typeof sida2 !== 'object') return null
  const raw = (sida2 as Record<string, unknown>).stagetype_id
  const v = Number(String(raw ?? '').trim())
  return Number.isFinite(v) ? v : null
}

export function isVocationalSchoolFromSida2(sida2: unknown): boolean {
  return isVocationalStagetypeId(parseStagetypeIdFromSida2(sida2))
}

/** پارامترهای query برای محدود کردن به هنرستان (فنی‌حرفه‌ای / کاردانش) */
export function parseVocationalOnlyQuery(query: Record<string, unknown>): boolean {
  const raw =
    query.vocational_only ??
    query.vocationalOnly ??
    (query.school_kind === 'vocational' ? '1' : undefined)
  if (raw === true || raw === 1) return true
  const s = String(raw ?? '')
    .trim()
    .toLowerCase()
  return s === '1' || s === 'true' || s === 'yes'
}
