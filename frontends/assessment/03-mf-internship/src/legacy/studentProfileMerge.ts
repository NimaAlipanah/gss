/** ادغام فیلدهای پروفایل هنرجو بدون بازنویسی پایه/رشتهٔ معتبر با null خالی */
export function mergeStudentProfileFields(
  base: Record<string, unknown>,
  incoming: Record<string, unknown> | null | undefined,
): Record<string, unknown> {
  if (!incoming || typeof incoming !== 'object') return { ...base };
  const merged = { ...base, ...incoming };

  const incomingGrade = incoming.grade;
  if ((incomingGrade == null || incomingGrade === '') && base.grade != null && base.grade !== '') {
    merged.grade = base.grade;
  }

  const hasIncomingMajor = String(
    incoming.major || incoming.majorCode || incoming.majorTitle || '',
  ).trim();
  if (!hasIncomingMajor) {
    if (base.major) merged.major = base.major;
    if (base.majorCode) merged.majorCode = base.majorCode;
    if (base.majorTitle) merged.majorTitle = base.majorTitle;
  }

  const baseNat = String(base.natCode || base.nationalId || '').replace(/\D/g, '');
  const incomingNat = String(incoming.natCode || incoming.nationalId || '').replace(/\D/g, '');
  if (!incomingNat && baseNat) {
    merged.nationalId = base.nationalId ?? base.natCode;
    merged.natCode = base.natCode ?? base.nationalId;
  }

  if (
    (incoming.courseHours == null || incoming.courseHours === '') &&
    base.courseHours != null &&
    base.courseHours !== ''
  ) {
    merged.courseHours = base.courseHours;
  }

  return merged;
}
