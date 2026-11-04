export type GuestTeacherRemovalBlockReason =
  | 'already_ended'
  | 'host_mismatch'
  | 'host_path_required'
  | 'active_class_slot';

export type GuestTeacherRemovalImpact = {
  canRemove: boolean;
  needsAck: boolean;
  blockReason: GuestTeacherRemovalBlockReason | null;
  message: string;
  consequencesFa: string[];
  classNames: string[];
  nextActionFa: string;
  nextRoute: 'class-classification' | '';
  logsKeptFa: string;
};

export const GUEST_TEACHER_REMOVAL_LOGS_KEPT_FA =
  'سابقهٔ افزودن و حذف در رویدادهای نیروی انسانی می‌ماند و ردیف عضویت پاک نمی‌شود.';

export const GUEST_TEACHER_CLASS_BLOCK_MESSAGE_FA =
  'این شخص مربی یا استادکار کلاس فعال است. تا وقتی مربی را در کلاس‌بندی عوض نکنید، حذف از فهرست ممکن نیست.';

export const GUEST_TEACHER_CONSEQUENCES_ACK_REQUIRED_FA =
  'برای حذف، باید عواقب نمایش‌داده‌شده را بپذیرید.';

export function buildGuestTeacherRemovalImpact(input: {
  membershipStatus: string;
  classNames: string[];
}): GuestTeacherRemovalImpact {
  const names = [...new Set((input.classNames || []).map((n) => String(n || '').trim()).filter(Boolean))];
  const logsKeptFa = GUEST_TEACHER_REMOVAL_LOGS_KEPT_FA;

  if (names.length > 0) {
    const classList = names.map((n) => `«${n}»`).join('، ');
    return {
      canRemove: false,
      needsAck: false,
      blockReason: 'active_class_slot',
      message: GUEST_TEACHER_CLASS_BLOCK_MESSAGE_FA,
      consequencesFa: [
        GUEST_TEACHER_CLASS_BLOCK_MESSAGE_FA,
        `کلاس‌های فعلی: ${classList}.`,
        'سیستم خودش مربی را عوض نمی‌کند.',
        logsKeptFa,
      ],
      classNames: names,
      nextActionFa: 'ابتدا به کلاس‌بندی بروید، مربی را عوض کنید، سپس برای حذف برگردید.',
      nextRoute: 'class-classification',
      logsKeptFa,
    };
  }

  return {
    canRemove: true,
    needsAck: true,
    blockReason: null,
    message: 'با تأیید، هنرآموز مهمان از فهرست هنرستان میزبان خارج می‌شود. سابقهٔ افزودن و حذف می‌ماند.',
    consequencesFa: [
      'عضویت مهمان تمام می‌شود و از فهرست پرسنل آموزشی این هنرستان خارج می‌شود.',
      logsKeptFa,
    ],
    classNames: [],
    nextActionFa: '',
    nextRoute: '',
    logsKeptFa,
  };
}
