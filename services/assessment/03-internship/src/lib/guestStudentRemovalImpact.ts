/**
 * عواقب پایان عضویت هنرجوی مهمان — ارزیابی خالص.
 * باطل‌سازی ردیف‌ها را پاک نمی‌کند؛ فقط وضعیت را عوض می‌کند.
 */

export type GuestStudentRemovalBlockReason =
  | 'already_ended'
  | 'host_mismatch'
  | 'host_path_required'
  | 'has_final_grade_or_certificate';

export type GuestStudentRemovalItemKind =
  | 'membership'
  | 'location'
  | 'class'
  | 'daily_reports'
  | 'surveys'
  | 'workplace_experience';

export type GuestStudentRemovalItem = {
  kind: GuestStudentRemovalItemKind;
  action: 'end' | 'void' | 'deactivate';
  labelFa: string;
  count?: number;
  locationStatus?: string;
  className?: string;
};

export type GuestStudentRemovalFacts = {
  membershipStatus: string;
  locationStatus: string | null;
  className: string | null;
  gradesFinalized: boolean;
  certificateIssued: boolean;
  dailyReportCount: number;
  surveyCount: number;
  workplaceCount: number;
};

export type GuestStudentRemovalImpact = {
  canRemove: boolean;
  needsAck: boolean;
  blockReason: GuestStudentRemovalBlockReason | null;
  message: string;
  consequencesFa: string[];
  items: GuestStudentRemovalItem[];
  logsKeptFa: string;
};

export const GUEST_STUDENT_REMOVAL_LOGS_KEPT_FA =
  'رکورد عضویت، رویداد افزودن/حذف، و ردیف‌های باطل‌شده پاک نمی‌شوند؛ فقط از فهرست فعال خارج می‌شوند.';

export const GUEST_STUDENT_FINAL_LOCK_MESSAGE_FA =
  'این هنرجو نمرهٔ تأیید نهایی یا گواهی دارد. درخواست حذف ممکن نیست.';

export const GUEST_STUDENT_CONSEQUENCES_ACK_REQUIRED_FA =
  'برای حذف، باید عواقب نمایش‌داده‌شده را بپذیرید.';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export function locationVoidLabelFa(status: string): string {
  const st = str(status).toLowerCase();
  if (st === 'draft') {
    return 'ثبت محل پیش‌نویس باطل می‌شود. سابقهٔ همان ردیف می‌ماند.';
  }
  if (st === 'returned') {
    return 'ثبت محل برگشتی باطل می‌شود. سابقه می‌ماند.';
  }
  if (st === 'submitted') {
    return 'ثبت محل در جریان بررسی باطل می‌شود. هنرجو باید بعداً در هنرستان مبدأ یا میزبان جدید دوباره ثبت کند.';
  }
  if (st === 'approved' || st === 'finalized') {
    return 'ثبت محل تأییدشده باطل می‌شود. هنرجو باید بعداً در هنرستان مبدأ یا میزبان جدید دوباره ثبت کند.';
  }
  if (st === 'rejected') {
    return 'ثبت محل ردشده از ثبت جاری خارج می‌شود تا ثبت جدید ممکن باشد. سابقه می‌ماند.';
  }
  return 'ثبت محل باطل می‌شود. سابقه می‌ماند.';
}

export function buildGuestStudentRemovalImpact(
  facts: GuestStudentRemovalFacts,
): GuestStudentRemovalImpact {
  const items: GuestStudentRemovalItem[] = [
    {
      kind: 'membership',
      action: 'end',
      labelFa: 'عضویت مهمان تمام می‌شود و از فهرست هنرستان میزبان خارج می‌شود.',
    },
  ];

  const locationStatus = str(facts.locationStatus);
  if (locationStatus && locationStatus !== 'cancelled') {
    items.push({
      kind: 'location',
      action: 'void',
      locationStatus,
      labelFa: locationVoidLabelFa(locationStatus),
    });
  }

  const className = str(facts.className);
  if (className) {
    items.push({
      kind: 'class',
      action: 'deactivate',
      className,
      labelFa: `از کلاس «${className}» خارج می‌شود. ردیف کلاس‌بندی برای سابقه می‌ماند.`,
    });
  }

  const daily = Number(facts.dailyReportCount) || 0;
  if (daily > 0) {
    items.push({
      kind: 'daily_reports',
      action: 'void',
      count: daily,
      labelFa: `${daily} گزارش روزانه از اعتبار خارج می‌شود. متن و سابقهٔ گزارش می‌ماند.`,
    });
  }

  const surveys = Number(facts.surveyCount) || 0;
  if (surveys > 0) {
    items.push({
      kind: 'surveys',
      action: 'void',
      count: surveys,
      labelFa: 'نظرسنجی این دوره از اعتبار خارج می‌شود. پاسخ‌ها برای ممیزی می‌مانند.',
    });
  }

  const workplace = Number(facts.workplaceCount) || 0;
  if (workplace > 0) {
    items.push({
      kind: 'workplace_experience',
      action: 'void',
      count: workplace,
      labelFa: 'تجربهٔ محیط کار باطل می‌شود. ردیف برای ممیزی می‌ماند.',
    });
  }

  const consequencesFa = items.map((item) => item.labelFa);
  consequencesFa.push(GUEST_STUDENT_REMOVAL_LOGS_KEPT_FA);

  if (facts.certificateIssued || facts.gradesFinalized) {
    return {
      canRemove: false,
      needsAck: false,
      blockReason: 'has_final_grade_or_certificate',
      message: GUEST_STUDENT_FINAL_LOCK_MESSAGE_FA,
      consequencesFa: [GUEST_STUDENT_FINAL_LOCK_MESSAGE_FA, GUEST_STUDENT_REMOVAL_LOGS_KEPT_FA],
      items,
      logsKeptFa: GUEST_STUDENT_REMOVAL_LOGS_KEPT_FA,
    };
  }

  const extra = items.length > 1;
  const message = extra
    ? 'با تأیید، این هنرجو از فهرست مهمان خارج می‌شود و وابستگی‌های زیر باطل می‌شوند.'
    : 'با تأیید، عضویت مهمان تمام می‌شود. سابقهٔ افزودن و حذف در سامانه می‌ماند.';

  return {
    canRemove: true,
    needsAck: true,
    blockReason: null,
    message,
    consequencesFa,
    items,
    logsKeptFa: GUEST_STUDENT_REMOVAL_LOGS_KEPT_FA,
  };
}
