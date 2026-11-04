import {
  hasStaffAssignmentRegionDecision,
  isStaffAssignmentFinalLockedStatus,
} from './staffAssignmentFlowKeys.js';

export type ManagerGrantBlockReason =
  | 'invalid_national_id'
  | 'host_path_required'
  | 'person_not_found'
  | 'not_in_hrm'
  | 'already_on_host_cadre'
  | 'active_guest'
  | 'already_granted'
  | 'active_class_slot'
  | 'active_admin_hours'
  | 'hrm_lookup_unavailable'
  | 'acknowledgment_required'
  | 'invalid_cadre_kind'
  | 'position_required'
  | 'position_kind_mismatch';

const MESSAGES: Record<ManagerGrantBlockReason, string> = {
  invalid_national_id: 'کد ملی باید ۱۰ رقم باشد.',
  host_path_required: 'برای افزودن دستی، در سوییچر نقش باید مدرسهٔ خود را انتخاب کنید.',
  person_not_found: 'شخصی با این کد ملی در پایگاه اشخاص یافت نشد.',
  not_in_hrm: 'این شخص در ابلاغ HRM یافت نشد. افزودن دستی فقط برای کسی است که هم در پایگاه اشخاص و هم در HRM باشد.',
  already_on_host_cadre: 'این شخص همین حالا در فهرست نیروی انسانی این هنرستان دیده می‌شود و نیازی به افزودن دستی ندارد.',
  active_guest: 'این شخص در سال جاری به‌عنوان هنرآموز مهمان فعال است.',
  already_granted: 'این شخص همین حالا به‌صورت دستی در فهرست همین هنرستان هست.',
  active_class_slot: 'به این شخص در سامانه کلاس فعال کارورزی داده شده است. تا وقتی کلاس دارد نمی‌توان او را دستی اضافه کرد.',
  active_admin_hours: 'برای این شخص در همین هنرستان ساعت عامل اداری ثبت شده است. تا وقتی در همین هنرستان ساعت دارد، حذف از فهرست دستی ممکن نیست.',
  hrm_lookup_unavailable: 'استعلام ابلاغ HRM موقتاً در دسترس نیست. بدون ابلاغ، افزودن دستی انجام نمی‌شود.',
  acknowledgment_required: 'برای افزودن دستی، باید عواقب را بپذیرید.',
  invalid_cadre_kind: 'اول مشخص کنید نیرو آموزشی است یا اداری.',
  position_required: 'پست را از فهرست آموزشی یا اداری انتخاب کنید.',
  position_kind_mismatch: 'پست انتخاب‌شده با نوع آموزشی یا اداری هم‌خوان نیست.',
};

export function managerGrantBlockMessage(reason: ManagerGrantBlockReason): string {
  return MESSAGES[reason];
}

export type ManagerGrantEligibilityInput = {
  nationalId: string;
  personId: string;
  hostSchoolOrgPath: string;
  inHrm: boolean;
  alreadyOnHostCadre: boolean;
  activeGuest: boolean;
  alreadyGrantedOnHost: boolean;
  activeClassSlots: number;
};

export function evaluateManagerGrantEligibility(
  input: ManagerGrantEligibilityInput,
): { ok: true } | { ok: false; reason: ManagerGrantBlockReason; message: string } {
  const nationalId = String(input.nationalId || '').trim();
  if (!/^\d{10}$/.test(nationalId)) {
    return { ok: false, reason: 'invalid_national_id', message: MESSAGES.invalid_national_id };
  }
  if (!String(input.personId || '').trim()) {
    return { ok: false, reason: 'person_not_found', message: MESSAGES.person_not_found };
  }
  if (!String(input.hostSchoolOrgPath || '').trim()) {
    return { ok: false, reason: 'host_path_required', message: MESSAGES.host_path_required };
  }
  if (input.inHrm !== true) {
    return { ok: false, reason: 'not_in_hrm', message: MESSAGES.not_in_hrm };
  }
  if (input.alreadyOnHostCadre) {
    return { ok: false, reason: 'already_on_host_cadre', message: MESSAGES.already_on_host_cadre };
  }
  if (input.activeGuest) {
    return { ok: false, reason: 'active_guest', message: MESSAGES.active_guest };
  }
  if (input.alreadyGrantedOnHost) {
    return { ok: false, reason: 'already_granted', message: MESSAGES.already_granted };
  }
  if (Number(input.activeClassSlots) > 0) {
    return { ok: false, reason: 'active_class_slot', message: MESSAGES.active_class_slot };
  }
  return { ok: true };
}

export type ManagerGrantRemovalBlockReason =
  | 'active_class_slot'
  | 'hours_need_edit'
  | 'hours_pending_or_approved';

export type ManagerGrantHourLock = 'none' | 'editable' | 'pending_or_approved';

const REMOVAL_MESSAGES: Record<ManagerGrantRemovalBlockReason, string> = {
  active_class_slot:
    'این شخص مربی یا استادکار کلاس فعال است. تا وقتی مربی را در کلاس‌بندی عوض نکنید، حذف از فهرست دستی ممکن نیست.',
  hours_need_edit:
    'برای این شخص ساعت عامل اداری ثبت شده است. ابتدا در ویرایش تخصیص عوامل اداری ساعت را بردارید، سپس برای حذف برگردید.',
  hours_pending_or_approved:
    'ساعت این شخص در صف بررسی کارشناس منطقه یا تأییدشده است. حذف از فهرست ممکن نیست. ابتدا در ویرایش تخصیص، ساعت را بردارید؛ پس از تأیید منطقه می‌توانید حذف کنید.',
};

export function resolveManagerGrantHourLock(input: {
  hours: number;
  workflowStatus?: string | null;
  regionDecision?: string | null;
}): ManagerGrantHourLock {
  if (Number(input.hours) <= 0) return 'none';
  const st = String(input.workflowStatus || '').trim();
  if (isStaffAssignmentFinalLockedStatus(st)) return 'pending_or_approved';
  if (st === 'submitted_to_region' && !hasStaffAssignmentRegionDecision({ region_decision: input.regionDecision })) {
    return 'pending_or_approved';
  }
  return 'editable';
}

export function evaluateManagerGrantRemoval(input: {
  activeClassSlots: number;
  activeAdminHours: number;
  hourWorkflowStatus?: string | null;
  regionDecision?: string | null;
}): { ok: true } | { ok: false; reason: ManagerGrantRemovalBlockReason; message: string } {
  if (Number(input.activeClassSlots) > 0) {
    return { ok: false, reason: 'active_class_slot', message: REMOVAL_MESSAGES.active_class_slot };
  }
  const hourLock = resolveManagerGrantHourLock({
    hours: input.activeAdminHours,
    workflowStatus: input.hourWorkflowStatus,
    regionDecision: input.regionDecision,
  });
  if (hourLock === 'pending_or_approved') {
    return {
      ok: false,
      reason: 'hours_pending_or_approved',
      message: REMOVAL_MESSAGES.hours_pending_or_approved,
    };
  }
  if (hourLock === 'editable' || Number(input.activeAdminHours) > 0) {
    return { ok: false, reason: 'hours_need_edit', message: REMOVAL_MESSAGES.hours_need_edit };
  }
  return { ok: true };
}

export type ManagerGrantRemovalImpact = {
  canRemove: boolean;
  needsAck: boolean;
  blockReason: ManagerGrantRemovalBlockReason | 'already_ended' | null;
  message: string;
  consequencesFa: string[];
  classNames: string[];
  hours: number;
  nextActionFa: string;
  nextRoute: 'class-classification' | 'admin-staff-assignment' | '';
  logsKeptFa: string;
};

export const MANAGER_GRANT_REMOVAL_LOGS_KEPT_FA =
  'سابقهٔ افزودن و حذف در رویدادهای نیروی انسانی می‌ماند و ردیف فهرست دستی پاک نمی‌شود.';

export function buildManagerGrantRemovalImpact(input: {
  classNames: string[];
  hours: number;
  hourWorkflowStatus?: string | null;
  regionDecision?: string | null;
}): ManagerGrantRemovalImpact {
  const logsKeptFa = MANAGER_GRANT_REMOVAL_LOGS_KEPT_FA;
  const names = [...new Set((input.classNames || []).map((n) => String(n || '').trim()).filter(Boolean))];
  const decision = evaluateManagerGrantRemoval({
    activeClassSlots: names.length,
    activeAdminHours: input.hours,
    hourWorkflowStatus: input.hourWorkflowStatus,
    regionDecision: input.regionDecision,
  });
  if (!decision.ok && decision.reason === 'active_class_slot') {
    return {
      canRemove: false,
      needsAck: false,
      blockReason: 'active_class_slot',
      message: decision.message,
      consequencesFa: [
        decision.message,
        names.length ? `کلاس‌های فعلی: ${names.map((n) => `«${n}»`).join('، ')}.` : '',
        'سیستم خودش مربی را عوض نمی‌کند.',
        logsKeptFa,
      ].filter(Boolean),
      classNames: names,
      hours: Number(input.hours) || 0,
      nextActionFa: 'ابتدا به کلاس‌بندی بروید، مربی را عوض کنید، سپس برای حذف برگردید.',
      nextRoute: 'class-classification',
      logsKeptFa,
    };
  }
  if (!decision.ok) {
    const pending = decision.reason === 'hours_pending_or_approved';
    return {
      canRemove: false,
      needsAck: false,
      blockReason: decision.reason,
      message: decision.message,
      consequencesFa: [decision.message, logsKeptFa],
      classNames: names,
      hours: Number(input.hours) || 0,
      nextActionFa: pending
        ? 'به تخصیص عوامل اداری بروید، ساعت را بردارید و منتظر تأیید کارشناس منطقه بمانید.'
        : 'به تخصیص عوامل اداری بروید و ساعت این شخص را از جدول بردارید، سپس برگردید.',
      nextRoute: 'admin-staff-assignment',
      logsKeptFa,
    };
  }
  return {
    canRemove: true,
    needsAck: true,
    blockReason: null,
    message: 'با تأیید، این شخص از فهرست دستی همین هنرستان خارج می‌شود. سابقهٔ افزودن و حذف می‌ماند.',
    consequencesFa: [
      'از فهرست دستی همین هنرستان خارج می‌شود.',
      logsKeptFa,
    ],
    classNames: [],
    hours: 0,
    nextActionFa: '',
    nextRoute: '',
    logsKeptFa,
  };
}

export type ManagerGrantCadreKind = 'educational' | 'administrative';
export type ManagerGrantEducationalRole = 'supervisor' | 'workshop_expert';
export type ManagerGrantHrmClassification = 'educational' | 'administrative' | 'none';

export type ManagerGrantPositionOption = {
  cadreKind: ManagerGrantCadreKind;
  code: string;
  labelFa: string;
  educationalRole: ManagerGrantEducationalRole | null;
};

/**
 * پست‌هایی که مدیر می‌تواند برای نمایش در فهرست همین هنرستان انتخاب کند. ابلاغ HRM را عوض نمی‌کند.
 * پست‌های اداری همان عنوان پست ابلاغی HRM هستند. کد ساده `MANAGER` عمداً پذیرفته نمی‌شود.
 */
export const MANAGER_GRANT_POSITIONS: readonly ManagerGrantPositionOption[] = [
  { cadreKind: 'educational', code: 'ART_TEACHER', labelFa: 'هنرآموز', educationalRole: 'supervisor' },
  { cadreKind: 'educational', code: 'MASTER_CRAFTSMAN', labelFa: 'استادکار', educationalRole: 'workshop_expert' },
  { cadreKind: 'administrative', code: 'WAREHOUSE_KEEPER_VOCATIONAL', labelFa: 'انباردار بخش هنرستان', educationalRole: null },
  { cadreKind: 'administrative', code: 'JANITOR', labelFa: 'خدمتگزار', educationalRole: null },
  { cadreKind: 'administrative', code: 'CARETAKER_JANITOR', labelFa: 'سرایداروخدمتگزار', educationalRole: null },
  { cadreKind: 'administrative', code: 'DEPARTMENT_HEAD', labelFa: 'سرپرست بخش', educationalRole: null },
  { cadreKind: 'administrative', code: 'MANAGER_LITERACY_CENTER', labelFa: 'مدیر پایگاه سوادآموزی', educationalRole: null },
  { cadreKind: 'administrative', code: 'MANAGER_SPECIAL_SCHOOL', labelFa: 'مدیر مدرسه استثنائی', educationalRole: null },
  { cadreKind: 'administrative', code: 'MANAGER_TECHNICAL_SCHOOL', labelFa: 'مدیر هنرستان فنی', educationalRole: null },
  { cadreKind: 'administrative', code: 'MANAGER_KARDANESH_SCHOOL', labelFa: 'مدیر هنرستان کارودانش', educationalRole: null },
  { cadreKind: 'administrative', code: 'COUNSELOR', labelFa: 'مشاور', educationalRole: null },
  { cadreKind: 'administrative', code: 'DEPUTY_EDUCATIONAL', labelFa: 'معاون آموزشی مدرسه', educationalRole: null },
  { cadreKind: 'administrative', code: 'DEPUTY_EDUCATIONAL_RESEARCH', labelFa: 'معاون آموزشی و پژوهشی', educationalRole: null },
  { cadreKind: 'administrative', code: 'DEPUTY_EXECUTIVE', labelFa: 'معاون اجرایی مدارس', educationalRole: null },
  { cadreKind: 'administrative', code: 'DEPUTY_GENERAL_AFFAIRS', labelFa: 'معاون امورعمومی مدارس', educationalRole: null },
  { cadreKind: 'administrative', code: 'DEPUTY_CULTURAL_PE', labelFa: 'معاون پرورشی و تربیت بدنی مدرسه', educationalRole: null },
  { cadreKind: 'administrative', code: 'DEPUTY_TECHNICAL', labelFa: 'معاون فنی و مهارتی', educationalRole: null },
];

/** برچسب پست افزودن دستی برای کد ذخیره‌شده؛ کد ناشناخته → null */
export function managerGrantPositionLabel(code: string): string | null {
  const key = String(code || '').trim().toUpperCase();
  return MANAGER_GRANT_POSITIONS.find((item) => item.code === key)?.labelFa ?? null;
}

/** نقش‌های باز در تنظیمات. انتخاب بین آموزشی و اداری، و خود پست، با مدیر است. */
export function resolveManualAddCadreKinds(input: {
  allowEducational: boolean;
  allowAdministrative: boolean;
}): ManagerGrantCadreKind[] {
  const kinds: ManagerGrantCadreKind[] = [];
  if (input.allowEducational === true) kinds.push('educational');
  if (input.allowAdministrative === true) kinds.push('administrative');
  return kinds;
}

export function listManagerGrantPositions(
  kinds: readonly ManagerGrantCadreKind[],
): ManagerGrantPositionOption[] {
  const open = new Set(kinds);
  return MANAGER_GRANT_POSITIONS.filter((item) => open.has(item.cadreKind));
}

/** سمت‌هایی که از متن ابلاغ HRM قابل تشخیص‌اند؛ فقط برای گزارش، نه برای محدود کردن انتخاب مدیر. */
export function classifiableHrmCadreKinds(
  classifications: readonly ManagerGrantHrmClassification[],
): ManagerGrantCadreKind[] {
  const fromHrm = new Set<ManagerGrantCadreKind>();
  for (const item of classifications) {
    if (item === 'educational' || item === 'administrative') fromHrm.add(item);
  }
  return [...fromHrm];
}

export function evaluateManagerGrantChoice(input: {
  cadreKind: unknown;
  positionCode: unknown;
  responsibilityAcknowledged: unknown;
}):
  | {
      ok: true;
      cadreKind: ManagerGrantCadreKind;
      educationalRole: ManagerGrantEducationalRole | null;
      positionCode: string;
      positionLabel: string;
    }
  | { ok: false; reason: ManagerGrantBlockReason; message: string } {
  if (input.responsibilityAcknowledged !== true) {
    return { ok: false, reason: 'acknowledgment_required', message: MESSAGES.acknowledgment_required };
  }
  const kind = String(input.cadreKind || '').trim();
  if (kind !== 'educational' && kind !== 'administrative') {
    return { ok: false, reason: 'invalid_cadre_kind', message: MESSAGES.invalid_cadre_kind };
  }
  const code = String(input.positionCode || '').trim().toUpperCase();
  const match = MANAGER_GRANT_POSITIONS.find((item) => item.code === code);
  if (!match) {
    return { ok: false, reason: 'position_required', message: MESSAGES.position_required };
  }
  if (match.cadreKind !== kind) {
    return { ok: false, reason: 'position_kind_mismatch', message: MESSAGES.position_kind_mismatch };
  }
  return {
    ok: true,
    cadreKind: kind,
    educationalRole: match.educationalRole,
    positionCode: match.code,
    positionLabel: match.labelFa,
  };
}
