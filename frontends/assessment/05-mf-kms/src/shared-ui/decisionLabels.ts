/** Persian labels for form decision codes (F01–F07 / training / settings). */
export const DECISION_LABELS: Record<string, string> = {
  CONTINUE: "ادامه",
  SAVE: "ذخیره",
  SAVE_DRAFT: "ذخیره پیش‌نویس",
  SUBMIT: "ارسال نهایی",
  BACK: "بازگشت",
  LOCK: "قفل پارامتر",
  ROLLBACK: "بازگردانی نسخه",
  EXTEND: "تمدید اعتبار",
  ARCHIVE: "آرشیو",
  REPLACE: "جایگزینی",
  SOFT_DELETE: "حذف منطقی",
  DEACTIVATE: "غیرفعال‌سازی",
  ACTIVATE: "فعال‌سازی",
  APPROVE: "تأیید",
  RETURN: "بازگردانی برای اصلاح",
  REJECT_FINAL: "رد نهایی",
  PROPOSE_MERGE: "پیشنهاد ادغام",
};

export function decisionLabel(code: string): string {
  return DECISION_LABELS[code] || code;
}
