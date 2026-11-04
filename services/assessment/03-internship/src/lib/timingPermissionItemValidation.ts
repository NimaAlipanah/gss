import { computeCourseRoute } from './flowRuntime.js';
import { isDirectMode } from './workflow.js';
import type { PermissionItem } from './workflow.js';

export const VALID_PERIOD_TYPES = new Set(['summer', 'during_year']);
export const VALID_LOCATION_SCOPES = new Set(['inside_school', 'outside_school']);

const DATE_RE = /^\d{4}\/\d{2}\/\d{2}$/;

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function operationalPlanOf(item: PermissionItem): Record<string, unknown> {
  const raw = item.operationalPlan;
  return raw && typeof raw === 'object' && !Array.isArray(raw)
    ? (raw as Record<string, unknown>)
    : {};
}

function resolveOperationalPlanTitle(
  plan: Record<string, unknown>,
  raw: PermissionItem,
): string {
  const top = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return str(plan.planTitle ?? plan.title ?? top.planTitle ?? top.title);
}

export type TimingPermissionItemValidationResult =
  | { ok: true; item: PermissionItem; courseRoute: string }
  | { ok: false; message: string };

/** اعتبارسنجی enum و مسیر — courseRoute فقط از periodType/locationScope سرور */
export function normalizeTimingPermissionItemRouting(
  raw: PermissionItem,
  options?: { submit?: boolean },
): TimingPermissionItemValidationResult {
  const periodType = str(raw.periodType);
  const locationScope = str(raw.locationScope);

  if (!VALID_PERIOD_TYPES.has(periodType)) {
    return { ok: false, message: 'نوع دوره (تابستان/ضمن‌سال) نامعتبر است.' };
  }
  if (!VALID_LOCATION_SCOPES.has(locationScope)) {
    return { ok: false, message: 'محل اجرا (داخل/خارج هنرستان) نامعتبر است.' };
  }

  const clientRoute = str((raw as Record<string, unknown>).courseRoute);
  const courseRoute = computeCourseRoute(periodType, locationScope);
  if (clientRoute && clientRoute !== courseRoute) {
    return { ok: false, message: 'مسیر گردش‌کار با نوع دوره و محل اجرا هم‌خوان نیست.' };
  }

  if (!options?.submit) {
    return {
      ok: true,
      item: { ...raw, periodType, locationScope, courseRoute },
      courseRoute,
    };
  }

  const plan = operationalPlanOf(raw);
  const planTitle = resolveOperationalPlanTitle(plan, raw);
  const description = str(plan.description ?? raw.description);
  const startDate = str(plan.startDate ?? raw.startDate);
  const endDate = str(plan.endDate ?? raw.endDate);
  const grade = str(raw.grade);
  const major = str(raw.major);
  const courseHours = Number(raw.courseHours);

  if (!grade) return { ok: false, message: 'پایه برای هر مجوز الزامی است.' };
  if (!major) return { ok: false, message: 'رشته برای هر مجوز الزامی است.' };
  if (!Number.isFinite(courseHours) || courseHours <= 0) {
    return { ok: false, message: 'ساعت دوره باید عدد مثبت باشد.' };
  }
  if (!planTitle) return { ok: false, message: 'عنوان برنامه عملیاتی الزامی است.' };
  if (!startDate || !DATE_RE.test(startDate)) {
    return { ok: false, message: 'تاریخ شروع برنامه عملیاتی نامعتبر است.' };
  }
  if (!endDate || !DATE_RE.test(endDate)) {
    return { ok: false, message: 'تاریخ پایان برنامه عملیاتی نامعتبر است.' };
  }
  if (endDate < startDate) {
    return { ok: false, message: 'تاریخ پایان باید بعد از تاریخ شروع باشد.' };
  }

  const needsDescription = !isDirectMode(periodType, locationScope);
  if (needsDescription && !description) {
    return { ok: false, message: 'توضیحات برنامه عملیاتی برای این نوع مجوز الزامی است.' };
  }

  return {
    ok: true,
    item: { ...raw, periodType, locationScope, courseRoute },
    courseRoute,
  };
}

export type ValidateTimingPermissionItemsResult =
  | { ok: true; items: PermissionItem[] }
  | { ok: false; message: string };

export function validateTimingPermissionItemsForSubmit(
  items: PermissionItem[],
): ValidateTimingPermissionItemsResult {
  if (!items.length) {
    return { ok: false, message: 'حداقل یک مجوز برای ارسال پرونده لازم است.' };
  }
  const normalized: PermissionItem[] = [];
  for (let i = 0; i < items.length; i += 1) {
    const result = normalizeTimingPermissionItemRouting(items[i]!, { submit: true });
    if (!result.ok) {
      return { ok: false, message: `مجوز ${i + 1}: ${result.message}` };
    }
    normalized.push(result.item);
  }
  return { ok: true, items: normalized };
}
