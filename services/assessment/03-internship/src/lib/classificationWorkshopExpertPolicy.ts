export const CLASSIFICATION_WORKSHOP_EXPERT_SELECTION_ENABLED = false;

function str(value: unknown): string {
  return String(value ?? '').trim();
}

/**
 * انتخاب کارشناس کارگاه فعلاً غیرفعال است:
 * - کلاس جدید: هیچ تخصیصی پذیرفته نمی‌شود.
 * - ویرایش کلاس خارج هنرستان: تخصیص قدیمی فقط حفظ می‌شود تا ویرایش‌های نامرتبط آن را پاک نکنند.
 * - کلاس داخل هنرستان: همیشه خالی است.
 */
export function resolveClassificationWorkshopExpertId(input: {
  locationScope: unknown;
  requestedId: unknown;
  existingId: unknown;
  selectionEnabled?: boolean;
}): string {
  if (str(input.locationScope) !== 'outside_school') return '';
  if (input.selectionEnabled ?? CLASSIFICATION_WORKSHOP_EXPERT_SELECTION_ENABLED) {
    return str(input.requestedId);
  }
  return str(input.existingId);
}
