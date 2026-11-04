/** استخراج پایهٔ هدف از formData پیش‌ثبت‌نام — هم‌منطق با MF ویزارد */

export function parseGradeFromPersianLabel(raw: unknown): number | null {
  const s = String(raw ?? '').trim();
  if (!s) return null;
  const faToEn: Record<string, string> = {
    '۰': '0',
    '۱': '1',
    '۲': '2',
    '۳': '3',
    '۴': '4',
    '۵': '5',
    '۶': '6',
    '۷': '7',
    '۸': '8',
    '۹': '9',
  };
  const normalized = s.replace(/[۰-۹]/g, (d) => faToEn[d] ?? d);
  const m = normalized.match(/(\d{1,2})/);
  if (m?.[1]) {
    const n = Number(m[1]);
    if (Number.isFinite(n) && n >= 1 && n <= 12) return n;
  }
  // طولانی‌تر اول — «یازدهم/دوازدهم» شامل زیررشتهٔ «دهم»اند
  if (s.includes('دوازدهم')) return 12;
  if (s.includes('یازدهم')) return 11;
  if (s.includes('دهم')) return 10;
  if (s.includes('نهم')) return 9;
  if (s.includes('هشتم')) return 8;
  if (s.includes('هفتم')) return 7;
  if (s.includes('ششم')) return 6;
  if (s.includes('پنجم')) return 5;
  if (s.includes('چهارم')) return 4;
  if (s.includes('سوم')) return 3;
  if (s.includes('دوم')) return 2;
  if (s.includes('اول')) return 1;
  return null;
}

export function resolveTargetGradeFromPreregFormData(formData: Record<string, unknown>): number | null {
  const explicit = Number(formData.targetGrade ?? (formData as { target_grade?: unknown }).target_grade);
  if (Number.isFinite(explicit) && explicit >= 1 && explicit <= 12) return Math.trunc(explicit);

  const intentOtherGrade = Boolean(formData.intentRegisterOtherGrade);
  const gradeFromCalculated = parseGradeFromPersianLabel(formData.calculatedGradeLabel);
  const gradeFromOverride = parseGradeFromPersianLabel(formData.targetGradeOverride);
  if (intentOtherGrade) {
    return gradeFromOverride ?? gradeFromCalculated;
  }
  return gradeFromCalculated ?? gradeFromOverride;
}
