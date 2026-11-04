import {
  ACADEMIC_YEAR_OPTIONS,
  LOCATION_LABELS,
  PERIOD_LABELS,
  STUDENT_GENDER_LABELS,
} from '../../constants';
import {
  internshipClassificationStatusFa,
  internshipGradeCertificateStatusFa,
  internshipStaffAssignmentStatusFa,
} from '../../utils/internshipResetLabels';

const UNKNOWN_FA = 'نامشخص';

export function periodTypeDistributionLabel(_key: string, label: string): string {
  const raw = String(label || _key || '').trim().toUpperCase();
  if (raw === 'SUMMER' || raw === 'summer') return PERIOD_LABELS.summer || 'تابستان';
  if (raw === 'DURING_YEAR' || raw === 'during_year') return PERIOD_LABELS.during_year || 'ضمن سال';
  if (!raw || raw === 'UNKNOWN') return UNKNOWN_FA;
  return PERIOD_LABELS[raw.toLowerCase()] || UNKNOWN_FA;
}

export function locationScopeDistributionLabel(_key: string, label: string): string {
  const raw = String(label || _key || '').trim().toUpperCase();
  if (raw === 'INSIDE' || raw === 'inside_school') return LOCATION_LABELS.inside_school || 'داخل هنرستان';
  if (raw === 'OUTSIDE' || raw === 'outside_school') return LOCATION_LABELS.outside_school || 'خارج هنرستان';
  if (!raw || raw === 'UNKNOWN') return UNKNOWN_FA;
  return LOCATION_LABELS[raw.toLowerCase()] || UNKNOWN_FA;
}

export function gradeDistributionLabel(_key: string, label: string): string {
  const raw = String(label || _key || '').trim();
  if (raw === '10') return 'پایه دهم';
  if (raw === '11') return 'پایه یازدهم';
  if (raw === '12') return 'پایه دوازدهم';
  if (raw === 'OTHER' || !raw) return 'سایر';
  return `پایه ${raw}`;
}

/** نمایش «عنوان / کد» برای رشته سیدا — هم‌تراز formatMajorCodeWithTitle بک‌اند */
export function majorDistributionLabel(key: string, label: string): string {
  const id = String(key || '').trim();
  const title = String(label || '').trim();
  if ((!id || id === 'UNKNOWN') && (!title || title === 'UNKNOWN' || title === UNKNOWN_FA)) {
    return UNKNOWN_FA;
  }
  if (!id || id === 'UNKNOWN') {
    return !title || title === 'UNKNOWN' || title === UNKNOWN_FA ? UNKNOWN_FA : title;
  }
  const numeric = /^\d+$/.test(id);
  const fallback = numeric ? `رشته ${id}` : id;
  if (!title || title === 'UNKNOWN' || title === UNKNOWN_FA || title === id || title === fallback) {
    return fallback;
  }
  // بک‌اند معمولاً از قبل «عنوان / کد» می‌فرستد
  if (title.includes(id)) return title;
  if (numeric) return `${title} / ${id}`;
  return title;
}

export function academicYearDistributionLabel(_key: string, label: string): string {
  const v = String(label || _key || '').trim();
  if (!v || v === 'نامشخص') return UNKNOWN_FA;
  return ACADEMIC_YEAR_OPTIONS.find((o) => o.value === v)?.label || v;
}

export function classStaffStatusFa(status: string): string {
  const st = String(status || '').trim().toLowerCase();
  if (st === 'supervisor_assigned') return 'مربی تخصیص‌یافته';
  if (st === 'complete') return 'تکمیل‌شده';
  if (st === 'draft') return 'پیش‌نویس';
  if (st === 'pending' || !st) return 'در انتظار';
  return UNKNOWN_FA;
}

export function safeClassificationStatusFa(status: string): string {
  const fa = internshipClassificationStatusFa(status);
  const key = String(status || '').trim();
  if (!key || fa === key || fa === '—') return UNKNOWN_FA;
  return fa;
}

export function safeStaffStatusFa(status: string): string {
  const fa = internshipStaffAssignmentStatusFa(status);
  const key = String(status || '').trim().toLowerCase();
  if (!key || fa === status || fa === '—') return UNKNOWN_FA;
  return fa;
}

export function safeGradeStatusFa(status: string): string {
  const fa = internshipGradeCertificateStatusFa(status);
  const key = String(status || '').trim().toLowerCase();
  if (!key || fa === status || fa === '—') return UNKNOWN_FA;
  return fa;
}

export function schoolTypeDistributionLabel(key: string, label: string): string {
  const raw = String(key || label || '')
    .trim()
    .toLowerCase();
  if (raw === 'male') return 'پسرانه';
  if (raw === 'female') return 'دخترانه';
  if (raw === 'both' || raw === 'mixed') return STUDENT_GENDER_LABELS.both || 'مختلط';
  if (!raw || raw === 'unknown') return UNKNOWN_FA;
  return label || UNKNOWN_FA;
}

export type ProcessDistributionDimension =
  | 'status'
  | 'locationScope'
  | 'periodType'
  | 'academicYear'
  | 'major'
  | 'grade'
  | 'schoolType';

export function processDistributionLabelFn(
  dimension: ProcessDistributionDimension,
  statusLabel: (key: string) => string,
): (key: string, label: string) => string {
  switch (dimension) {
    case 'academicYear':
      return academicYearDistributionLabel;
    case 'locationScope':
      return locationScopeDistributionLabel;
    case 'periodType':
      return periodTypeDistributionLabel;
    case 'grade':
      return gradeDistributionLabel;
    case 'major':
      return majorDistributionLabel;
    case 'schoolType':
      return schoolTypeDistributionLabel;
    case 'status':
      return (key, label) => statusLabel(label || key);
    default:
      return (_k, label) => label || UNKNOWN_FA;
  }
}

/** وضعیت تجمیعی کلاس‌بندی برای کارت توزیع گردش‌کار */
export function classificationWorkflowAggregateSegments(
  statusFunnel: Record<string, number>,
): Array<{ name: string; value: number }> {
  let complete = 0;
  let readyForStaff = 0;
  let draft = 0;
  let other = 0;
  for (const [key, count] of Object.entries(statusFunnel)) {
    const k = key.toLowerCase();
    if (k === 'classification_complete') complete += count;
    else if (k === 'draft' || k === 'end_draft_saved') draft += count;
    else if (k === 'ready_for_staff' || k === 'end_class_ready_for_staff') readyForStaff += count;
    else other += count;
  }
  return [
    { name: 'کلاس‌بندی تکمیل‌شده', value: complete },
    { name: 'آماده تخصیص نیرو', value: readyForStaff },
    { name: 'پیش‌نویس', value: draft },
    { name: 'سایر مراحل', value: other },
  ].filter((s) => s.value > 0);
}

/** وضعیت تجمیعی تخصیص — کارتابل / تأیید / بازگشت / سایر */
export function staffWorkflowAggregateSegments(
  statusFunnel: Record<string, number>,
): Array<{ name: string; value: number }> {
  let approved = 0;
  let pendingRegion = 0;
  let returned = 0;
  let inFlight = 0;
  for (const [key, count] of Object.entries(statusFunnel)) {
    const k = key.toLowerCase();
    if (['region_approved', 'hrm_approved_locked', 'submitted_to_hrm'].includes(k)) approved += count;
    else if (k === 'submitted_to_region') pendingRegion += count;
    else if (k === 'region_returned') returned += count;
    else if (k !== 'superseded' && k !== 'unknown') inFlight += count;
  }
  return [
    { name: 'تأیید و ثبت‌شده', value: approved },
    { name: 'در کارتابل منطقه', value: pendingRegion },
    { name: 'بازگشت از منطقه', value: returned },
    { name: 'سایر مراحل', value: inFlight },
  ].filter((s) => s.value > 0);
}

/** وضعیت تجمیعی نمره — تأیید / کارتابل مدیر / بازگشت / در جریان */
export function gradeWorkflowAggregateSegments(
  statusFunnel: Record<string, number>,
): Array<{ name: string; value: number }> {
  let approved = 0;
  let pendingManager = 0;
  let returned = 0;
  let inProgress = 0;
  let notStarted = 0;
  const pendingKeys = new Set([
    'pending_manager_review',
    'supervisor_submitted',
    'both_submitted',
    'workshop_submitted',
  ]);
  const returnedKeys = new Set(['returned_to_supervisor', 'supervisor_returned', 'workshop_returned']);
  const inProgressKeys = new Set(['supervisor_draft', 'workshop_draft', 'in_progress', 'manager_in_progress']);
  for (const [key, count] of Object.entries(statusFunnel)) {
    const k = key.toLowerCase();
    if (k === 'manager_approved') approved += count;
    else if (pendingKeys.has(k)) pendingManager += count;
    else if (returnedKeys.has(k)) returned += count;
    else if (k === 'not_started') notStarted += count;
    else if (inProgressKeys.has(k)) inProgress += count;
    else inProgress += count;
  }
  return [
    { name: 'تأیید نهایی مدیر', value: approved },
    { name: 'در دست مدیر', value: pendingManager },
    { name: 'بازگشتی', value: returned },
    { name: 'در جریان ثبت', value: inProgress },
    { name: 'شروع‌نشده', value: notStarted },
  ].filter((s) => s.value > 0);
}
