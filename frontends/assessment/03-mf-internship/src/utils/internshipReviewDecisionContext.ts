import { GRADE_OPTIONS, LOCATION_SCOPES, PERIOD_TYPES } from '../constants';
import { internshipPeriodLocationFa } from './internshipResetLabels';
import { formatPersianDateFromValue, toPersianDigits } from './persianDigits';
import type { InternshipFlowCatalogDto } from '../api/internship';
import type { ReviewStageKey } from '../utils/internshipFlowCatalogAccess';
import { reviewStageKeyFromStageNumber } from './internshipReviewStage';

export type ReviewDecisionAction = 'approve' | 'reject' | 'return';

export type ReviewDecisionSummary = {
  caseId: string;
  itemId: string;
  caseTitle: string;
  school: string;
  region: string;
  province: string;
  managerName: string;
  major: string;
  grade: string;
  periodLocation: string;
  dateRange: string;
  itemTitle: string;
  courseHours: string;
};

type LegacyStoreSlice = {
  timingPermissions?: Array<Record<string, unknown>>;
};

function labelFromOptions(value: unknown, options: Array<{ value: string; label: string }>): string {
  const key = String(value || '').trim();
  if (!key) return '—';
  return options.find((o) => o.value === key)?.label || key;
}

function fmtDateOnly(raw: unknown): string {
  const s = formatPersianDateFromValue(raw);
  return s === '—' ? '' : s;
}

function fmtDateRange(start: unknown, end: unknown): string {
  const a = fmtDateOnly(start);
  const b = fmtDateOnly(end);
  if (!a && !b) return '—';
  if (a && b) return `${a} تا ${b}`;
  return a || b;
}

function asRecord(v: unknown): Record<string, unknown> {
  return v && typeof v === 'object' ? (v as Record<string, unknown>) : {  };
}

function findCaseItem(caseId: string, itemId: string): {
  permission: Record<string, unknown>;
  item: Record<string, unknown>;
} | null {
  if (typeof window === 'undefined') return null;
  const store = (
    window as unknown as { __INTERNSHIP__?: { Store?: { get?: () => LegacyStoreSlice } } }
  ).__INTERNSHIP__?.Store?.get?.();
  if (!store) return null;

  const permissions = Array.isArray(store.timingPermissions) ? store.timingPermissions : [];
  const permission = permissions.find((row) => String(row.id || '') === String(caseId));
  if (!permission) return null;

  const items = Array.isArray(permission.items) ? permission.items : [];
  const item = items.find((row) => String(row.id || '') === String(itemId)) || items[0];
  if (!item) return null;

  return { permission: asRecord(permission), item: asRecord(item) };
}

/** مرحلهٔ بررسی از روی currentStage آیتم — مستقل از نقش UI */
export function resolveReviewStageFromCaseItem(
  caseId: string,
  itemId: string,
  catalog?: InternshipFlowCatalogDto | null,
): ReviewStageKey | null {
  const hit = findCaseItem(caseId, itemId);
  if (!hit) return null;
  const wf = asRecord(hit.item.workflow);
  const stage = Number(hit.item.currentStage ?? wf.currentStage ?? 1);
  return reviewStageKeyFromStageNumber(stage, catalog);
}

/** خلاصه پرونده/مجوز از Store legacy برای نمایش در مدال بررسی. */
export function resolveReviewDecisionSummary(
  caseId: string,
  itemId: string,
): ReviewDecisionSummary | null {
  const hit = findCaseItem(caseId, itemId);
  if (!hit) return null;
  const permission = hit.permission;
  const item = hit.item;
  const plan = asRecord(item.operationalPlan || permission.operationalPlan);
  const pd = asRecord(item.permissionData);

  const periodType = item.periodType ?? permission.periodType ?? pd.periodType;
  const locationScope = item.locationScope ?? permission.locationScope ?? pd.locationScope;
  const major = String(item.major ?? permission.major ?? pd.major ?? '—').trim() || '—';
  const grade = labelFromOptions(item.grade ?? permission.grade ?? pd.grade, GRADE_OPTIONS);
  const hoursRaw = item.courseHours ?? permission.courseHours ?? pd.courseHours;
  const courseHours =
    hoursRaw != null && String(hoursRaw).trim() !== '' ? `${toPersianDigits(String(hoursRaw))} ساعت` : '—';

  const itemTitle = String(
    item.title || plan.title || permission.caseTitle || permission.case_title || 'مجوز دوره',
  ).trim();

  return {
    caseId: String(caseId),
    itemId: String(item.id || itemId),
    caseTitle: String(permission.caseTitle || permission.case_title || itemTitle || '—').trim(),
    school: String(permission.school || '—').trim() || '—',
    region: String(permission.region || '—').trim() || '—',
    province: String(permission.province || '—').trim() || '—',
    managerName: String(permission.managerName || permission.manager_name || '—').trim() || '—',
    major: major === '—' ? major : toPersianDigits(major),
    grade,
    periodLocation:
      internshipPeriodLocationFa(periodType, locationScope) ||
      `${labelFromOptions(periodType, PERIOD_TYPES)} · ${labelFromOptions(locationScope, LOCATION_SCOPES)}`.replace(
        /^ · | · $/g,
        '',
      ) ||
      '—',
    dateRange: fmtDateRange(plan.startDate, plan.endDate),
    itemTitle,
    courseHours,
  };
}
