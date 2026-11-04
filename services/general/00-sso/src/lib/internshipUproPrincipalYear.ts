function str(v: unknown): string {
  return String(v ?? '').trim();
}

function parseYearList(raw: string): string[] {
  return raw
    .split(/[,\s]+/)
    .map((s) => s.trim())
    .filter((y) => /^\d{4}$/.test(y));
}

/** هم‌تراز سرویس کارورزی — در گذار سال، انتصاب مدیر ممکن است فقط در یکی از دو سال status=1 داشته باشد. */
const TRANSITION_YEARS = ['1405', '1404'] as const;

export function internshipUproPrincipalAcademicYear(): string {
  const fromEnv =
    str(process.env.INTERNSHIP_UPRO_PRINCIPAL_ACADEMIC_YEAR) ||
    str(process.env.INTERNSHIP_CURRENT_ACADEMIC_YEAR) ||
    str(process.env.CURRENT_ACADEMIC_YEAR) ||
    '1404';
  return /^\d{4}$/.test(fromEnv) ? fromEnv : '1404';
}

/** سال‌های UPRO برای اعتبارسنجی مدیر هنرستان — باید با `03-internship` یکسان بماند. */
export function internshipUproPrincipalAcademicYears(): string[] {
  const fromList = parseYearList(str(process.env.INTERNSHIP_UPRO_PRINCIPAL_ACADEMIC_YEARS));
  if (fromList.length) return [...new Set(fromList)];

  const years = new Set<string>([internshipUproPrincipalAcademicYear()]);
  for (const y of TRANSITION_YEARS) years.add(y);
  return [...years].sort((a, b) => Number(b) - Number(a));
}
