import { internshipPermitStatusFa } from './internshipResetLabels';

import { formatPersianDateTime, toPersianDigits } from './persianDigits';

export function extractNodeDisplayLabelsFromFlowSpec(spec: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!spec || typeof spec !== 'object') return out;
  const nodes = (spec as { nodes?: Record<string, unknown> }).nodes;
  if (!nodes || typeof nodes !== 'object') return out;
  for (const [id, raw] of Object.entries(nodes)) {
    if (!raw || typeof raw !== 'object') continue;
    const name = (raw as { name?: unknown }).name;
    if (typeof name === 'string' && name.trim()) out[id] = name.trim();
  }
  return out;
}

const NODE_HINT_FA: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /^start$/i, label: 'شروع' },
  { pattern: /course_type_select/i, label: 'انتخاب شیوه اجرای دوره' },
  { pattern: /permit_request/i, label: 'ثبت درخواست مجوز' },
  { pattern: /region_review/i, label: 'بررسی کارشناس منطقه' },
  { pattern: /province_review/i, label: 'بررسی کارشناس استان' },
  { pattern: /hq_expert_review/i, label: 'بررسی کارشناس ستاد' },
  { pattern: /school_edit_after_return/i, label: 'اصلاح توسط مدیر مدرسه' },
  { pattern: /end_issued/i, label: 'صدور مجوز' },
  { pattern: /end_no_permit_required/i, label: 'بدون نیاز به مجوز' },
  { pattern: /end_rejected/i, label: 'رد شده' },
  { pattern: /end_draft_saved/i, label: 'پیش‌نویس ذخیره شد' },
  { pattern: /step_select_course/i, label: 'انتخاب مجوز' },
  { pattern: /step_create_class/i, label: 'ایجاد کلاس و هنرجویان' },
  { pattern: /step_assign_supervisor/i, label: 'تخصیص مربی ناظر' },
  { pattern: /step_classification_summary/i, label: 'خلاصه و تأیید نهایی' },
  { pattern: /end_classification_complete/i, label: 'تکمیل کلاس‌بندی' },
  { pattern: /end_class_ready_for_staff/i, label: 'آماده تخصیص نیروی اداری' },
  { pattern: /side_effect_finalize_class/i, label: 'نهایی‌سازی کلاس' },
  { pattern: /notify_class_ready_for_staff/i, label: 'اعلان آمادگی تخصیص نیرو' },
];

export function faFlowNodeLabel(nodeId: string | null | undefined, labels: Record<string, string>): string {
  const k = String(nodeId ?? '').trim();
  if (!k) return '—';
  const fromSpec = labels[k];
  if (fromSpec?.trim() && fromSpec !== k) return fromSpec.trim();
  for (const { pattern, label } of NODE_HINT_FA) {
    if (pattern.test(k)) return label;
  }
  return k;
}

const ACTION_FA: Record<string, string> = {
  START: 'شروع فرآیند',
  ADVANCE: 'انتقال به مرحله بعد',
  CONTINUE: 'ادامه بررسی',
  AUTO_ADVANCE: 'انتقال خودکار',
  SUBMIT: 'ارسال',
  APPROVE: 'تأیید',
  REJECT: 'رد',
  RETURN: 'برگشت برای اصلاح',
  RETURN_FOR_CORRECTION: 'برگشت برای اصلاح',
  NEXT: 'مرحله بعد',
  SAVE: 'ذخیره',
  SAVE_DRAFT: 'ذخیره پیش‌نویس',
  CANCEL: 'لغو',
  REGION_APPROVE: 'تأیید کارشناس منطقه',
  REGION_REJECT: 'رد کارشناس منطقه',
  REGION_RETURN: 'بازگشت کارشناس منطقه',
  PROVINCE_APPROVE: 'تأیید کارشناس استان',
  PROVINCE_REJECT: 'رد کارشناس استان',
  PROVINCE_RETURN: 'بازگشت کارشناس استان',
  HQ_APPROVE: 'تأیید کارشناس ستاد',
  HQ_REJECT: 'رد کارشناس ستاد',
  HQ_RETURN: 'بازگشت کارشناس ستاد',
};

export function faFlowTimelineAction(action: string | null | undefined): string {
  const u = String(action ?? '').trim().toUpperCase();
  if (!u) return 'ثبت اقدام';
  const normalized = u.replace(/-/g, '_');
  if (ACTION_FA[normalized]) return ACTION_FA[normalized]!;
  if (normalized.includes('APPROVE')) return 'تأیید مرحله';
  if (normalized.includes('REJECT')) return 'رد درخواست';
  if (normalized.includes('RETURN')) return 'بازگشت برای اصلاح';
  if (normalized.includes('SUBMIT')) return 'ارسال برای بررسی';
  if (normalized.includes('ADVANCE')) return 'انتقال به مرحله بعد';
  return 'ثبت اقدام';
}

const ROLE_FA: Record<string, string> = {
  SCHOOL_MANAGER: 'مدیر هنرستان',
  REGION_EXPERT: 'کارشناس منطقه',
  PROVINCE_EXPERT: 'کارشناس استان',
  HQ_EXPERT: 'کارشناس ستاد',
};

export function faFlowTimelineActorRole(role: string | null | undefined): string {
  const k = String(role ?? '').trim();
  if (!k) return '—';
  return ROLE_FA[k] || ROLE_FA[k.toUpperCase()] || k;
}

export function faFlowInstanceStatus(status: string | null | undefined): string {
  const s = String(status ?? '').trim();
  if (!s) return '—';
  if (s === 'ACTIVE' || s === 'IN_PROGRESS') return 'در جریان';
  if (s === 'COMPLETED') return 'پایان‌یافته';
  if (s === 'CANCELLED') return 'لغو شده';
  return s;
}

export function faPermitDomainStatus(status: string | null | undefined): string {
  return internshipPermitStatusFa(String(status ?? ''));
}

export function formatFlowTimelineDateTime(iso: string | null | undefined): string {
  return formatPersianDateTime(iso);
}

export function describeFlowTimelineEvent(
  ev: {
    fromNode?: string | null;
    toNode?: string | null;
    action?: string | null;
    actorRole?: string | null;
  },
  labels: Record<string, string>,
): string {
  const action = faFlowTimelineAction(ev.action);
  const to = faFlowNodeLabel(ev.toNode, labels);
  const role = faFlowTimelineActorRole(ev.actorRole);
  if (action !== '—' && to !== '—') return `${action} — ${to} (${role})`;
  if (to !== '—') return `انتقال به ${to}`;
  return action;
}

export function internshipFlowTitleFa(flowKey: string | null | undefined): string {
  const k = String(flowKey ?? '').trim().toLowerCase();
  if (k.includes('classification') || k.includes('class-classification') || k.includes('operational_class')) {
    return 'فرآیند کلاس‌بندی کارورزی';
  }
  if (k.includes('staff') || k.includes('admin_staff') || k.includes('course_staff')) {
    return 'فرآیند تخصیص نیروی اداری';
  }
  if (k.includes('location')) {
    return 'فرآیند ثبت محل کارورزی';
  }
  if (k.includes('grade') || k.includes('competency')) {
    return 'فرآیند ثبت نمره شایستگی';
  }
  if (k.includes('internship') || k.includes('permit')) return 'فرآیند کسب مجوز کارآموزی';
  return k || 'گردش کار';
}
