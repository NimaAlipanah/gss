import type { FormScoringSpecExtension, ScoringCriterionDef, ScoringCriterionRowState } from './types.js';
import { resolveCriterionEntryMode } from './criterionEntryMode.js';

export type ScoringInquirySubjectRole = 'student' | 'father' | 'mother';
export type ScoringInquirySubjectPick = ScoringInquirySubjectRole | 'auto';

/** کلیدهای فیلد پاسخ استعلام بنیاد شهید (هم‌نام فیلدهای API) */
export type ScoringInquiryFlagKey =
  | 'isShd'
  | 'isShdChild'
  | 'isShdParent'
  | 'isShdSibling'
  | 'isShdSpouse'
  | 'isShdRelated'
  | 'isJbz'
  | 'isJbzChild'
  | 'isJbzSpouse'
  | 'isAzd'
  | 'isAzdChild'
  | 'isAzdSpouse'
  | 'isAsr'
  | 'isAsrChild'
  | 'isAsrParent'
  | 'isAsrSibling'
  | 'isAsrSpouse'
  | 'isMfq'
  | 'isMfqChild'
  | 'isMfqParent'
  | 'isMfqSibling'
  | 'isMfqSpouse'
  | 'jbzPercent'
  | 'parentJbzPercent'
  | 'spouseJbzPercent'
  | 'captivityDurationDays'
  | 'parentCaptivityDurationDays'
  | 'spouseCaptivityDurationDays';

export const SCORING_INQUIRY_FLAG_CATALOG: ReadonlyArray<{
  key: ScoringInquiryFlagKey;
  labelFa: string;
  valueKind: 'boolean' | 'numeric';
}> = [
  { key: 'isShdChild', labelFa: 'فرزند شهید', valueKind: 'boolean' },
  { key: 'isShdSibling', labelFa: 'خواهر/برادر شهید', valueKind: 'boolean' },
  { key: 'isShdParent', labelFa: 'والد شهید', valueKind: 'boolean' },
  { key: 'isShd', labelFa: 'خود شخص شهید', valueKind: 'boolean' },
  { key: 'isShdSpouse', labelFa: 'همسر شهید', valueKind: 'boolean' },
  { key: 'isShdRelated', labelFa: 'وابسته به خانواده شهید', valueKind: 'boolean' },
  { key: 'isJbzChild', labelFa: 'فرزند جانباز', valueKind: 'boolean' },
  { key: 'isJbz', labelFa: 'خود شخص جانباز', valueKind: 'boolean' },
  { key: 'isJbzSpouse', labelFa: 'همسر جانباز', valueKind: 'boolean' },
  { key: 'jbzPercent', labelFa: 'درصد جانبازی (شخص)', valueKind: 'numeric' },
  { key: 'parentJbzPercent', labelFa: 'درصد جانبازی والد', valueKind: 'numeric' },
  { key: 'spouseJbzPercent', labelFa: 'درصد جانبازی همسر', valueKind: 'numeric' },
  { key: 'isAzdChild', labelFa: 'فرزند آزاده', valueKind: 'boolean' },
  { key: 'isAzd', labelFa: 'خود شخص آزاده', valueKind: 'boolean' },
  { key: 'isAzdSpouse', labelFa: 'همسر آزاده', valueKind: 'boolean' },
  { key: 'isAsrChild', labelFa: 'فرزند اسیر', valueKind: 'boolean' },
  { key: 'isAsr', labelFa: 'خود شخص اسیر', valueKind: 'boolean' },
  { key: 'isAsrParent', labelFa: 'والد اسیر', valueKind: 'boolean' },
  { key: 'isAsrSibling', labelFa: 'خواهر/برادر اسیر', valueKind: 'boolean' },
  { key: 'isAsrSpouse', labelFa: 'همسر اسیر', valueKind: 'boolean' },
  { key: 'captivityDurationDays', labelFa: 'مدت اسارت (شخص)', valueKind: 'numeric' },
  { key: 'parentCaptivityDurationDays', labelFa: 'مدت اسارت والد', valueKind: 'numeric' },
  { key: 'spouseCaptivityDurationDays', labelFa: 'مدت اسارت همسر', valueKind: 'numeric' },
  { key: 'isMfqChild', labelFa: 'فرزند مفقودالاثر', valueKind: 'boolean' },
  { key: 'isMfq', labelFa: 'مفقودالاثر', valueKind: 'boolean' },
  { key: 'isMfqParent', labelFa: 'والد مفقودالاثر', valueKind: 'boolean' },
  { key: 'isMfqSibling', labelFa: 'خواهر/برادر مفقودالاثر', valueKind: 'boolean' },
  { key: 'isMfqSpouse', labelFa: 'همسر مفقودالاثر', valueKind: 'boolean' },
];

const BOOLEAN_FLAG_KEYS = new Set(
  SCORING_INQUIRY_FLAG_CATALOG.filter((x) => x.valueKind === 'boolean').map((x) => x.key),
);

const NUMERIC_FLAG_KEYS = new Set(
  SCORING_INQUIRY_FLAG_CATALOG.filter((x) => x.valueKind === 'numeric').map((x) => x.key),
);

export type ScoringInquiryHouseholdSubject = {
  role: ScoringInquirySubjectRole;
  skipped?: boolean;
  outcome?: string;
  summaryKind?: string;
  flags?: Record<string, unknown>;
};

export type ScoringInquiryHouseholdBundle = {
  subjects: ScoringInquiryHouseholdSubject[];
};

function truthyFlag(v: unknown): boolean {
  if (v === true || v === 1 || v === '1') return true;
  if (typeof v === 'string' && v.toLowerCase() === 'true') return true;
  return false;
}

function normalizeDigitsToAscii(input: string): string {
  return input
    .replace(/[۰-۹]/g, (ch) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(ch)))
    .replace(/[٠-٩]/g, (ch) => String(ch.charCodeAt(0) - 0x0660));
}

function numericFlag(v: unknown): number {
  const normalized =
    typeof v === 'string'
      ? normalizeDigitsToAscii(v).replace(/[%٪,\s]/g, '')
      : v;
  const n = Number(normalized);
  return Number.isFinite(n) ? n : 0;
}

function subjectWasQueried(subject: ScoringInquiryHouseholdSubject | undefined): boolean {
  if (!subject || subject.skipped || String(subject.outcome ?? '').toUpperCase() === 'SKIPPED') {
    return false;
  }
  const outcome = String(subject.outcome ?? '').toUpperCase();
  if (outcome === 'SUCCESS') return true;
  if (subject.summaryKind === 'findings') return true;
  if (subject.flags && Object.keys(subject.flags).length > 0) return true;
  if (subject.summaryKind === 'empty_success') return true;
  return false;
}

/** درصد جانبازی مؤثر برای فرزند جانباز (هم‌منطق سهمیهٔ خودکار) */
export function effectiveJanbaazPercentFromFlags(flags: Record<string, unknown> | undefined): number {
  if (!flags) return 0;
  const parent = numericFlag(flags.parentJbzPercent);
  const self = numericFlag(flags.jbzPercent);
  const spouse = numericFlag(flags.spouseJbzPercent);
  if (parent > 0) return parent;
  if (self > 0) return self;
  if (spouse > 0) return spouse;
  return 0;
}

export function subjectQualifiesAsJanbaazChild(flags: Record<string, unknown> | undefined): boolean {
  if (!flags) return false;
  if (truthyFlag(flags.isJbzChild)) return true;
  if (truthyFlag(flags.isJbz) && numericFlag(flags.jbzPercent) > 0) return true;
  return effectiveJanbaazPercentFromFlags(flags) > 0;
}

/**
 * درصد برای مسیر «نوه جانباز»: فقط خط والدِ والد.
 * - `parentJbzPercent` = درصد جانبازی والدِ این شخص (پدربزرگ/مادربزرگ دانش‌آموز)
 * - اگر `isJbzChild` باشد و درصد والد خالی بود، گاهی استعلام درصد را در `jbzPercent` می‌گذارد
 * - خودِ جانباز بودن شخص (`isJbz` / `spouseJbzPercent`) برای نوه حساب نمی‌شود
 */
export function grandchildJanbaazPercentFromParentFlags(
  flags: Record<string, unknown> | undefined,
): number {
  if (!flags) return 0;
  const parentLine = numericFlag(flags.parentJbzPercent);
  if (parentLine > 0) return parentLine;
  if (truthyFlag(flags.isJbzChild)) {
    const self = numericFlag(flags.jbzPercent);
    return self > 0 ? self : 1;
  }
  return 0;
}

/**
 * آیا این والد، دانش‌آموز را «نوه جانباز» می‌کند؟
 * فقط وقتی خودِ والد «فرزند جانباز» است — نه وقتی خودش جانباز است.
 */
export function subjectQualifiesAsJanbaazGrandchildLink(
  flags: Record<string, unknown> | undefined,
): boolean {
  if (!flags) return false;
  if (truthyFlag(flags.isJbzChild)) return true;
  return numericFlag(flags.parentJbzPercent) > 0;
}

/**
 * درصد برای ردیف‌های «فرزند جانباز …٪» روی **دانش‌آموز**.
 *
 * استعلام بنیاد معمولاً `isJbzChild` + `parentJbzPercent` (= درصد جانبازی والد) می‌دهد.
 * اگر درصد والد خالی بود و فقط `jbzPercent` پر بود، همان را به‌عنوان سازگاری عقب‌رو می‌گیریم.
 * خودِ جانباز بودن دانش‌آموز (`isJbz`) برای ردیف جدا «دانش‌آموز جانباز» است؛ اینجا فقط وقتی
 * `isJbzChild` نیست و درصد شخصی دارد، درصد را برمی‌گرداند (رفتار قبلی).
 */
export function directJanbaazPercentFromFlags(flags: Record<string, unknown> | undefined): number {
  if (!flags) return 0;
  if (truthyFlag(flags.isJbzChild)) {
    const parent = numericFlag(flags.parentJbzPercent);
    if (parent > 0) return parent;
    const self = numericFlag(flags.jbzPercent);
    return self > 0 ? self : 1;
  }
  const self = numericFlag(flags.jbzPercent);
  if (truthyFlag(flags.isJbz) && self > 0) return self;
  return 0;
}

/**
 * واجد شرایط بودن برای ردیف‌های percentTier «فرزند جانباز».
 * فقط با `isJbzChild` (فرزند جانباز بودن دانش‌آموز) — نه صرفاً خودِ جانباز بودن.
 */
export function subjectQualifiesAsDirectJanbaazChild(
  flags: Record<string, unknown> | undefined,
): boolean {
  if (!flags) return false;
  return truthyFlag(flags.isJbzChild);
}

/** min شامل، max غیرشامل؛ max خالی = بی‌نهایت */
export function percentMatchesInquiryTier(
  percent: number,
  min: number | undefined,
  max: number | undefined,
): boolean {
  const lo = min ?? 0;
  if (percent < lo) return false;
  if (max == null || !Number.isFinite(max)) return true;
  return percent < max;
}

export type ScoringInquiryTierBasis =
  | 'janbaazChild'
  | 'janbaazGrandchild'
  | 'azadehGrandchild'
  | 'shahidOrJanbaazGrandchild';

/** مبناهایی که همیشه استعلام پدر و مادر را با هم ارزیابی می‌کنند */
export function grandchildTierUsesBothParents(basis: ScoringInquiryTierBasis): boolean {
  return (
    basis === 'janbaazGrandchild' ||
    basis === 'azadehGrandchild' ||
    basis === 'shahidOrJanbaazGrandchild'
  );
}

export const SCORING_INQUIRY_TIER_BASIS_CATALOG: ReadonlyArray<{
  value: ScoringInquiryTierBasis;
  labelFa: string;
}> = [
  {
    value: 'janbaazChild',
    labelFa: 'فرزند جانباز — درصد جانبازی والد روی رکورد دانش‌آموز (parentJbzPercent)',
  },
  {
    value: 'janbaazGrandchild',
    labelFa: 'نوهٔ جانباز — هر والد جدا (تعداد = والدین واجد شرایط، تا حداکثر واحد)',
  },
  {
    value: 'azadehGrandchild',
    labelFa: 'نوهٔ آزاده — هر والد جدا (تا حداکثر واحد)',
  },
  {
    value: 'shahidOrJanbaazGrandchild',
    labelFa: 'نوهٔ شهید / جانباز ۷۰٪+ — هر والد جدا (تا حداکثر واحد)',
  },
];

function normalizeShahedLabelForInference(labelFa: string): string {
  return String(labelFa ?? '')
    .replace(/\u0640/g, '')
    .replace(/[\u200c\u200d]/g, '');
}

/** «هر مورد N امتیاز» و «حداکثر M مورد» از عنوان ردیف (برای import و HQ) */
export function parsePerCaseScoringHintsFromLabelFa(labelFa: string): {
  pointsPerUnit?: number;
  maxUnits?: number;
  maxLinePoints?: number;
} {
  const t = normalizeShahedLabelForInference(labelFa);
  const out: {
    pointsPerUnit?: number;
    maxUnits?: number;
    maxLinePoints?: number;
  } = {};
  const perCase = t.match(/هر\s*مورد\s*(\d+)\s*امتیاز/i);
  if (perCase) out.pointsPerUnit = Number(perCase[1]);
  const maxCases = t.match(/حداکثر\s*(\d+)\s*مورد/i);
  if (maxCases) out.maxUnits = Number(maxCases[1]);
  const maxLineOnly = t.match(/حداکثر\s*(\d+)\s*امتیاز/i);
  if (maxLineOnly && !maxCases) out.maxLinePoints = Number(maxLineOnly[1]);
  if (out.pointsPerUnit != null && out.maxUnits != null && out.maxLinePoints == null) {
    out.maxLinePoints = out.pointsPerUnit * out.maxUnits;
  }
  return out;
}

function capGrandchildQuantity(criterion: ScoringCriterionDef, count: number): number {
  if (count <= 0) return 0;
  const cap = criterion.maxUnits ?? 2;
  return Math.min(count, cap);
}

/** استخراج بازهٔ درصد از عنوان (مشترک برای همهٔ انواع) */
export function parsePercentRangeFromLabelFa(labelFa: string): { min: number; max?: number } | null {
  const t = normalizeShahedLabelForInference(labelFa);
  const hasPercentHint = /درصد|٪|%/.test(t) || /تا\s*\d|الی\s*\d|\d\s*تا\s*\d/.test(t);
  if (!hasPercentHint && !/بالا|زیر/.test(t)) return null;

  if (/۷۰|70/.test(t) && /بالا|به\s*بالا|و\s*بالا/.test(t)) return { min: 70 };
  if (/۵۰\s*تا\s*۶۹|50\s*تا\s*69|۵۰\s*الی\s*۶۹|50\s*الی\s*69/.test(t)) return { min: 50, max: 70 };
  if (/۲۵\s*تا\s*۴۹|25\s*تا\s*49|۲۵\s*الی\s*۴۹|25\s*الی\s*49/.test(t)) return { min: 25, max: 50 };
  if (/تا\s*۲۵|تا\s*25|زیر\s*۲۵|زیر\s*25/.test(t) && !/۲۵\s*تا|25\s*تا/.test(t)) return { min: 0, max: 25 };
  if (/تا\s*۴۹|تا\s*49/.test(t) && !/۲۵\s*تا|25\s*تا|۵۰\s*تا|50\s*تا/.test(t)) return { min: 0, max: 50 };
  if (/تا\s*۶۹|تا\s*69/.test(t) && !/۵۰\s*تا|50\s*تا/.test(t)) return { min: 0, max: 70 };
  return null;
}

export function inferPercentTierFromLabelFa(labelFa: string): {
  basis: ScoringInquiryTierBasis;
  min: number;
  max?: number;
} | null {
  const t = normalizeShahedLabelForInference(labelFa);
  const range = parsePercentRangeFromLabelFa(t);
  if (!range && !/۷۰|70/.test(t)) return null;

  if (/نوه/.test(t) && /آزاده|آزاد/.test(t) && !/جانباز/.test(t)) {
    return { basis: 'azadehGrandchild', min: 0 };
  }
  if (/نوه/.test(t) && /شهید/.test(t) && (/جانباز|۷۰|70/.test(t) || (range?.min ?? 0) >= 70)) {
    return {
      basis: 'shahidOrJanbaazGrandchild',
      min: range?.min ?? 70,
      max: range?.max,
    };
  }
  if (/نوه/.test(t) && /جانباز/.test(t)) {
    if (!range) return null;
    return { basis: 'janbaazGrandchild', ...range };
  }
  if (/فرزند\s*جانباز|فرزندجانباز/.test(t)) {
    if (!range) return null;
    /** «فرزند جانباز» = درصد خود دانش‌آموز؛ «نوه جانباز» = درصد پدر/مادر (جدا در عنوان) */
    return { basis: 'janbaazChild', ...range };
  }
  if (/دانش‌آموز\s*جانباز|دانش آموز جانباز/.test(t) && range) {
    return { basis: 'janbaazChild', ...range };
  }
  return null;
}

/** @deprecated از inferPercentTierFromLabelFa استفاده کنید */
export function inferJbzChildPercentTierFromLabelFa(
  labelFa: string,
): { min: number; max?: number } | null {
  const t = inferPercentTierFromLabelFa(labelFa);
  if (!t || t.basis !== 'janbaazChild') return null;
  return { min: t.min, max: t.max };
}

export function parentQualifiesAsShahidChild(flags: Record<string, unknown> | undefined): boolean {
  if (!flags) return false;
  return truthyFlag(flags.isShdChild);
}

export function parentQualifiesAsAzadehChild(flags: Record<string, unknown> | undefined): boolean {
  if (!flags) return false;
  return truthyFlag(flags.isAzdChild);
}

function iterateQueriedParents(
  subjects: ScoringInquiryHouseholdSubject[],
  subjectRoleHint?: ScoringInquirySubjectPick | null,
): Array<{ role: ScoringInquirySubjectRole; subject: ScoringInquiryHouseholdSubject }> {
  const out: Array<{ role: ScoringInquirySubjectRole; subject: ScoringInquiryHouseholdSubject }> = [];
  for (const role of PARENT_ROLES) {
    if (
      (subjectRoleHint === 'father' || subjectRoleHint === 'mother') &&
      subjectRoleHint !== role
    ) {
      continue;
    }
    const p = subjects.find((x) => x.role === role);
    if (p && subjectWasQueried(p)) out.push({ role, subject: p });
  }
  return out;
}

/** بیشترین درصد جانبازی خطِ والد برای نوهٔ جانباز (پدر و مادر هر دو در نظر گرفته می‌شوند) */
export function maxJanbaazPercentAmongQueriedParents(
  subjects: ScoringInquiryHouseholdSubject[],
  subjectRoleHint?: ScoringInquirySubjectPick | null,
): { percent: number; role?: ScoringInquirySubjectRole } {
  let bestPercent = 0;
  let bestRole: ScoringInquirySubjectRole | undefined;
  for (const { role, subject } of iterateQueriedParents(subjects, subjectRoleHint)) {
    if (!subjectQualifiesAsJanbaazGrandchildLink(subject.flags)) continue;
    const percent = grandchildJanbaazPercentFromParentFlags(subject.flags);
    const effective =
      percent > 0 || truthyFlag(subject.flags?.isJbzChild) ? Math.max(percent, 1) : 0;
    if (effective > bestPercent) {
      bestPercent = effective;
      bestRole = role;
    }
  }
  return { percent: bestPercent, role: bestRole };
}

function firstMatchingParentRole(
  subjects: ScoringInquiryHouseholdSubject[],
  subjectRoleHint: ScoringInquirySubjectPick | null | undefined,
  test: (flags: Record<string, unknown> | undefined) => boolean,
): ScoringInquirySubjectRole | undefined {
  for (const { role, subject } of iterateQueriedParents(subjects, subjectRoleHint)) {
    if (test(subject.flags)) return role;
  }
  return undefined;
}

function normalizePercentTierBasis(criterion: ScoringCriterionDef): ScoringInquiryTierBasis {
  if (criterion.inquiryTierBasis) return criterion.inquiryTierBasis;
  return 'janbaazChild';
}

export function criterionUsesPercentTier(c: ScoringCriterionDef): boolean {
  return c.inquiryMatchMode === 'percentTier' || c.inquiryMatchMode === 'jbzChildPercentTier';
}

function readFlagFromSubject(subject: ScoringInquiryHouseholdSubject | undefined, flagKey: ScoringInquiryFlagKey): number {
  const flags = subject?.flags;
  if (!flags) return 0;
  const raw = flags[flagKey];
  if (BOOLEAN_FLAG_KEYS.has(flagKey)) return truthyFlag(raw) ? 1 : 0;
  if (NUMERIC_FLAG_KEYS.has(flagKey)) return Math.max(0, numericFlag(raw));
  return 0;
}

/** ترتیب پیش‌فرض انتخاب موضوع وقتی «خودکار» است */
export function defaultSubjectOrderForInquiryFlag(flagKey: ScoringInquiryFlagKey): ScoringInquirySubjectRole[] {
  if (flagKey === 'isShdChild') return ['father', 'mother', 'student'];
  if (flagKey.endsWith('Child') || flagKey === 'parentJbzPercent' || flagKey === 'parentCaptivityDurationDays') {
    return ['student', 'father', 'mother'];
  }
  return ['student', 'father', 'mother'];
}

const PARENT_ROLES: ScoringInquirySubjectRole[] = ['father', 'mother'];

function pickQueriedParent(
  subjects: ScoringInquiryHouseholdSubject[],
  prefer?: ScoringInquirySubjectRole,
): ScoringInquiryHouseholdSubject | undefined {
  if (prefer === 'father' || prefer === 'mother') {
    const s = subjects.find((x) => x.role === prefer);
    return s && subjectWasQueried(s) ? s : undefined;
  }
  for (const role of PARENT_ROLES) {
    const s = subjects.find((x) => x.role === role);
    if (s && subjectWasQueried(s)) return s;
  }
  return undefined;
}

function parentMatchesJanbaazGrandchildTier(
  subject: ScoringInquiryHouseholdSubject,
  min: number | undefined,
  max: number | undefined,
): boolean {
  if (!subjectQualifiesAsJanbaazGrandchildLink(subject.flags)) return false;
  const percent = grandchildJanbaazPercentFromParentFlags(subject.flags);
  const effective =
    percent > 0 || truthyFlag(subject.flags?.isJbzChild) ? Math.max(percent, 1) : 0;
  if (effective <= 0) return false;
  return percentMatchesInquiryTier(effective, min, max);
}

function countParentsMatchingJanbaazGrandchildTier(
  subjects: ScoringInquiryHouseholdSubject[],
  min: number | undefined,
  max: number | undefined,
  subjectRoleHint?: ScoringInquirySubjectPick | null,
): number {
  let count = 0;
  for (const { subject } of iterateQueriedParents(subjects, subjectRoleHint)) {
    if (parentMatchesJanbaazGrandchildTier(subject, min, max)) count += 1;
  }
  return count;
}

function firstParentInJanbaazGrandchildTier(
  subjects: ScoringInquiryHouseholdSubject[],
  min: number | undefined,
  max: number | undefined,
  subjectRoleHint?: ScoringInquirySubjectPick | null,
): ScoringInquirySubjectRole | undefined {
  for (const { role, subject } of iterateQueriedParents(subjects, subjectRoleHint)) {
    if (parentMatchesJanbaazGrandchildTier(subject, min, max)) return role;
  }
  return undefined;
}

function evalPercentTierQuantity(
  criterion: ScoringCriterionDef,
  subjects: ScoringInquiryHouseholdSubject[],
  subjectRoleHint?: ScoringInquirySubjectPick | null,
): number {
  const basis = normalizePercentTierBasis(criterion);
  const min = criterion.inquiryPercentMin;
  const max = criterion.inquiryPercentMax;

  if (basis === 'janbaazChild') {
    if (subjectRoleHint === 'father' || subjectRoleHint === 'mother') return 0;
    const s = subjects.find((x) => x.role === 'student');
    if (!s || !subjectWasQueried(s)) return 0;
    if (!subjectQualifiesAsDirectJanbaazChild(s.flags)) return 0;
    const percent = directJanbaazPercentFromFlags(s.flags);
    if (percent <= 0) return 0;
    return percentMatchesInquiryTier(percent, min, max) ? 1 : 0;
  }

  if (basis === 'janbaazGrandchild') {
    return capGrandchildQuantity(
      criterion,
      countParentsMatchingJanbaazGrandchildTier(subjects, min, max, subjectRoleHint),
    );
  }

  if (basis === 'azadehGrandchild') {
    let count = 0;
    for (const { subject } of iterateQueriedParents(subjects, subjectRoleHint)) {
      if (parentQualifiesAsAzadehChild(subject.flags)) count += 1;
    }
    return capGrandchildQuantity(criterion, count);
  }

  // shahidOrJanbaazGrandchild — نوهٔ شهید یا جانباز با درصد بالا (هر والد یک «مورد»)
  const lo = min ?? 0;
  let count = 0;
  for (const { subject } of iterateQueriedParents(subjects, subjectRoleHint)) {
    const flags = subject.flags;
    if (parentQualifiesAsShahidChild(flags) && lo <= 70) {
      count += 1;
      continue;
    }
    if (parentMatchesJanbaazGrandchildTier(subject, min, max)) count += 1;
  }
  return capGrandchildQuantity(criterion, count);
}

export function resolveInquirySubjectForCriterion(
  criterion: ScoringCriterionDef,
  subjects: ScoringInquiryHouseholdSubject[],
  subjectOverrides?: Partial<Record<string, ScoringInquirySubjectPick>>,
): ScoringInquirySubjectRole | null {
  const pick = subjectOverrides?.[criterion.id] ?? criterion.inquirySubjectRole ?? 'auto';
  if (pick === 'student' || pick === 'father' || pick === 'mother') {
    const s = subjects.find((x) => x.role === pick);
    return subjectWasQueried(s) ? pick : null;
  }

  if (criterionUsesPercentTier(criterion)) {
    const basis = normalizePercentTierBasis(criterion);
    if (basis === 'janbaazChild') {
      if (evalPercentTierQuantity(criterion, subjects, 'student') > 0) return 'student';
      return null;
    }
    if (grandchildTierUsesBothParents(basis)) {
      const parentPick = pick === 'auto' ? 'auto' : pick;
      if (evalPercentTierQuantity(criterion, subjects, parentPick) <= 0) return null;
      if (basis === 'janbaazGrandchild') {
        return (
          firstParentInJanbaazGrandchildTier(
            subjects,
            criterion.inquiryPercentMin,
            criterion.inquiryPercentMax,
            parentPick,
          ) ?? null
        );
      }
      if (basis === 'azadehGrandchild') {
        return (
          firstMatchingParentRole(subjects, parentPick, parentQualifiesAsAzadehChild) ?? null
        );
      }
      if (basis === 'shahidOrJanbaazGrandchild') {
        const lo = criterion.inquiryPercentMin ?? 0;
        const shahidRole = firstMatchingParentRole(
          subjects,
          parentPick,
          parentQualifiesAsShahidChild,
        );
        if (shahidRole && lo <= 70) return shahidRole;
        return (
          firstParentInJanbaazGrandchildTier(
            subjects,
            criterion.inquiryPercentMin,
            criterion.inquiryPercentMax,
            parentPick,
          ) ?? shahidRole ?? null
        );
      }
      return null;
    }
    for (const role of PARENT_ROLES) {
      const p = subjects.find((x) => x.role === role);
      if (!p || !subjectWasQueried(p)) continue;
      if (evalPercentTierQuantity(criterion, subjects, role) > 0) return role;
    }
    return null;
  }

  const flagKey = criterion.inquiryFlagKey as ScoringInquiryFlagKey | undefined;
  if (!flagKey) return null;
  for (const role of defaultSubjectOrderForInquiryFlag(flagKey)) {
    const s = subjects.find((x) => x.role === role);
    if (!subjectWasQueried(s)) continue;
    if (readFlagFromSubject(s, flagKey) > 0) return role;
  }
  for (const role of defaultSubjectOrderForInquiryFlag(flagKey)) {
    const s = subjects.find((x) => x.role === role);
    if (subjectWasQueried(s)) return role;
  }
  return null;
}

export function quantityFromInquiryForCriterion(
  criterion: ScoringCriterionDef,
  subjects: ScoringInquiryHouseholdSubject[],
  subjectRoleHint?: ScoringInquirySubjectPick | null,
): number {
  if (!subjects.length) return 0;

  if (criterionUsesPercentTier(criterion)) {
    return evalPercentTierQuantity(criterion, subjects, subjectRoleHint);
  }

  const subject =
    subjectRoleHint === 'student' || subjectRoleHint === 'father' || subjectRoleHint === 'mother'
      ? subjects.find((s) => s.role === subjectRoleHint)
      : subjects.find((s) => s.role === 'student');
  if (!subject) return 0;

  const flagKey = criterion.inquiryFlagKey as ScoringInquiryFlagKey | undefined;
  if (!flagKey) return 0;
  let q = readFlagFromSubject(subject, flagKey);
  if (BOOLEAN_FLAG_KEYS.has(flagKey)) {
    return q > 0 ? 1 : 0;
  }
  if (NUMERIC_FLAG_KEYS.has(flagKey)) {
    if (criterion.inputUnit === 'DISCRETE' && (flagKey.includes('Percent') || flagKey.startsWith('is'))) {
      return q > 0 ? 1 : 0;
    }
    if (criterion.maxUnits != null && Number.isFinite(criterion.maxUnits)) {
      q = Math.min(q, criterion.maxUnits);
    }
    return q;
  }
  return 0;
}

export function inferInquiryFlagKeyFromLabelFa(labelFa: string): ScoringInquiryFlagKey | undefined {
  const t = String(labelFa ?? '').trim();
  if (!t) return undefined;
  if (/فرزند\s*شهید|فرزندشهید/.test(t)) return 'isShdChild';
  if (/نوه/.test(t) && /شهید/.test(t) && !/جانباز/.test(t)) return 'isShdChild';
  if (/خواهر|برادر/.test(t) && /شهید|جانباز/.test(t)) return 'isShdSibling';
  if (/فرزند\s*جانباز/.test(t)) return 'isJbzChild'; // tier از عنوان جدا تنظیم می‌شود
  if (/دانش‌آموز\s*جانباز|دانش آموز جانباز/.test(t)) return 'isJbz';
  if (/فرزند\s*آزاده|فرزند آزاده/.test(t)) return 'isAzdChild';
  if (/آزاده/.test(t) && !/فرزند/.test(t)) return 'isAzd';
  if (/فرزند\s*اسیر/.test(t)) return 'isAsrChild';
  if (/اسیر/.test(t) && !/فرزند/.test(t)) return 'isAsr';
  if (/فرزند\s*مفقود|مفقودالاثر/.test(t) && /فرزند/.test(t)) return 'isMfqChild';
  if (/مفقود/.test(t)) return 'isMfq';
  if (/جانباز/.test(t)) return 'isJbzChild';
  return undefined;
}

export function inferInquirySubjectRoleFromLabelFa(
  labelFa: string,
  flagKey?: ScoringInquiryFlagKey,
): ScoringInquirySubjectPick {
  if (/نوه/.test(labelFa) && flagKey === 'isShdChild') return 'auto';
  return 'student';
}

/** هم‌تراز کردن inquiryTierBasis با عنوان ردیف (برای کانفیگ‌های import‌شدهٔ قدیمی) */
export function alignInquiryTierBasisWithLabel(criterion: ScoringCriterionDef): ScoringCriterionDef {
  const inferred = inferPercentTierFromLabelFa(criterion.labelFa);
  if (inferred) {
    const hints = parsePerCaseScoringHintsFromLabelFa(criterion.labelFa);
    const basis = inferred.basis;
    const next: ScoringCriterionDef = {
      ...criterion,
      inquiryMatchMode: 'percentTier',
      inquiryTierBasis: basis,
      inquiryPercentMin: inferred.min,
      inquiryPercentMax: inferred.max,
      inquirySubjectRole: basis === 'janbaazChild' ? 'student' : 'auto',
      fillsFromInquiry: true,
      manualEntryAllowed: false,
      inquiryFlagKey: undefined,
    };
    if (hints.pointsPerUnit != null && Number.isFinite(hints.pointsPerUnit)) {
      next.pointsPerUnit = hints.pointsPerUnit;
    }
    if (hints.maxUnits != null && Number.isFinite(hints.maxUnits)) {
      next.maxUnits = hints.maxUnits;
    }
    if (hints.maxLinePoints != null && Number.isFinite(hints.maxLinePoints)) {
      next.maxLinePoints = hints.maxLinePoints;
    }
    return next;
  }
  return criterion;
}

export function alignInquiryTierBasisInSpec(spec: FormScoringSpecExtension): FormScoringSpecExtension {
  return {
    ...spec,
    criteria: spec.criteria.map((c) => alignInquiryTierBasisWithLabel(c)),
  };
}

export type ApplyHouseholdInquiryToScoringResult = {
  rows: Record<string, ScoringCriterionRowState>;
  resolvedSubjects: Record<string, ScoringInquirySubjectRole>;
};

/**
 * معیارهای fillsFromInquiry را از فیلدهای پاسخ استعلام پر می‌کند.
 * ردیف‌های بدون inquiryFlagKey نادیده گرفته می‌شوند.
 */
export function applyHouseholdInquiryToScoringRows(
  spec: FormScoringSpecExtension,
  bundle: ScoringInquiryHouseholdBundle | null | undefined,
  opts?: {
    subjectOverrides?: Partial<Record<string, ScoringInquirySubjectPick>>;
    existingRows?: Record<string, ScoringCriterionRowState>;
  },
): ApplyHouseholdInquiryToScoringResult {
  const subjects = bundle?.subjects ?? [];
  const outRows: Record<string, ScoringCriterionRowState> = {};
  const resolvedSubjects: Record<string, ScoringInquirySubjectRole> = {};

  if (!subjects.length) {
    return { rows: outRows, resolvedSubjects };
  }

  for (const c of spec.criteria) {
    const mode = resolveCriterionEntryMode(c);
    const hasInquiryMapping =
      criterionUsesPercentTier(c) ||
      (c.inquiryFlagKey != null && String(c.inquiryFlagKey).trim() !== '');
    if (!mode.fillsFromInquiry || !hasInquiryMapping) continue;

    const pick = opts?.subjectOverrides?.[c.id] ?? c.inquirySubjectRole ?? 'auto';
    const basis = criterionUsesPercentTier(c) ? normalizePercentTierBasis(c) : null;
    const countBothParents = basis != null && grandchildTierUsesBothParents(basis);

    let quantity = 0;
    let role: ScoringInquirySubjectRole | null = null;

    if (countBothParents) {
      /** شمارش همیشه از هر دو والد؛ override «پدر/مادر» فقط برای نمایش منبع ردیف است */
      quantity = quantityFromInquiryForCriterion(c, subjects, 'auto');
      if (quantity > 0) {
        role = resolveInquirySubjectForCriterion(c, subjects, opts?.subjectOverrides);
      }
    } else {
      role = resolveInquirySubjectForCriterion(c, subjects, opts?.subjectOverrides);
      quantity = role
        ? quantityFromInquiryForCriterion(c, subjects, role)
        : quantityFromInquiryForCriterion(c, subjects, pick);
    }

    const prev = opts?.existingRows?.[c.id];
    outRows[c.id] = {
      ...(prev ?? {}),
      quantity,
      source: 'INQUIRY',
    };
    if (role && quantity > 0) {
      resolvedSubjects[c.id] = role;
    }
  }

  return { rows: outRows, resolvedSubjects };
}
