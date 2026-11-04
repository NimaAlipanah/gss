/**
 * قوانین خالص واجدشرایطی کلاس‌بندی کارورزی (بدون I/O).
 */
import {
  computeClassificationMatchScore,
  type ClassificationMatchScore,
} from './classificationMatchScore.js';

/** گروه رشته: مقایسهٔ کلید با کلید — نه label فارسی. */
export function resolveMajorGroupOk(input: {
  courseGroupKey: string;
  studentGroupKey: string;
  majorOk: boolean;
}): boolean {
  const courseKey = String(input.courseGroupKey || '').trim();
  const studentKey = String(input.studentGroupKey || '').trim();
  if (!courseKey || !studentKey) return true;
  if (courseKey === studentKey) return true;
  // اگر رشته یکی است، گروه هم OK (کاتالوگ ناقص / کلید خالی در پروفایل)
  return Boolean(input.majorOk);
}

export function resolveMissingApprovedLocation(input: {
  locationFinalized: boolean;
}): boolean {
  return !input.locationFinalized;
}

export type StudentClassificationGateInput = {
  majorGroupOk: boolean;
  majorOk: boolean;
  gradeMatchesPermit: boolean;
  alreadyInOtherClass: boolean;
  assignedClassLabel?: string;
  locationFinalized: boolean;
  hasConsent: boolean;
  /** پایه ۱۲ — سال قبل درس کارآموزی با نمره ≥ ۱۲ (انتخاب واحد قبلی) */
  blockedPriorInternshipCourseSelection?: boolean;
};

export const PRIOR_INTERNSHIP_COURSE_SELECTION_MESSAGE_FA = 'انتخاب واحد ندارند';

export type StudentClassificationGateResult = ClassificationMatchScore & {
  selectable: boolean;
  missingApprovedLocation: boolean;
  ineligibilityReason: string;
};

export function evaluateStudentClassificationGates(
  input: StudentClassificationGateInput,
): StudentClassificationGateResult {
  const missingApprovedLocation = resolveMissingApprovedLocation({
    locationFinalized: input.locationFinalized,
  });

  const match = computeClassificationMatchScore({
    majorGroupOk: input.majorGroupOk,
    majorOk: input.majorOk,
    gradeOk: input.gradeMatchesPermit,
  });

  let ineligibilityReason = '';
  if (!input.majorGroupOk) ineligibilityReason = 'گروه رشته با مجوز هم‌خوان نیست';
  else if (input.blockedPriorInternshipCourseSelection) {
    ineligibilityReason = PRIOR_INTERNSHIP_COURSE_SELECTION_MESSAGE_FA;
  } else if (input.alreadyInOtherClass) {
    ineligibilityReason = input.assignedClassLabel
      ? `قبلاً در کلاس «${input.assignedClassLabel}» کلاس‌بندی شده`
      : 'قبلاً در کلاس دیگری کلاس‌بندی شده';
  }

  // انتخاب سخت: گروه رشته + عدم کلاس‌بندی قبلی + عدم گذراندن کارآموزی سال قبل (پایه ۱۲).
  // رشته/پایه/محل/رضایت‌نامه نرم‌اند (امتیاز یا نمایش).
  const selectable =
    input.majorGroupOk &&
    !input.blockedPriorInternshipCourseSelection &&
    !input.alreadyInOtherClass;

  return {
    ...match,
    selectable,
    missingApprovedLocation,
    ineligibilityReason,
  };
}

/** انحصار سراسری اسلات کلاس‌بندی (ناظر / کارشناس کارگاه). */
export function isClassificationStaffSlotTaken(activeSlotCount: number): boolean {
  return Number(activeSlotCount) > 0;
}

export function classificationStaffSlotBlockedMessage(): string {
  return 'این نیرو قبلاً به یک کلاس فعال کارورزی تخصیص یافته است و نمی‌تواند همزمان در کلاس دیگری باشد.';
}
