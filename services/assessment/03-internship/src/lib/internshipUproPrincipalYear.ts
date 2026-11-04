/** سال UPRO برای اعتبارسنجی مدیر هنرستان (meta[year].status) — جدا از سال عملیاتی پرونده‌ها */
function str(v: unknown): string {
  return String(v ?? '').trim();
}

function parseYearList(raw: string): string[] {
  return raw
    .split(/[,\s]+/)
    .map((s) => s.trim())
    .filter((y) => /^\d{4}$/.test(y));
}

const TRANSITION_YEARS = ['1405', '1404'] as const;

export function internshipUproPrincipalAcademicYears(): string[] {
  const fromList = parseYearList(str(process.env.INTERNSHIP_UPRO_PRINCIPAL_ACADEMIC_YEARS));
  if (fromList.length) return [...new Set(fromList)];

  const years = new Set<string>();
  const single = str(process.env.INTERNSHIP_UPRO_PRINCIPAL_ACADEMIC_YEAR);
  if (/^\d{4}$/.test(single)) years.add(single);
  for (const y of TRANSITION_YEARS) years.add(y);
  return [...years].sort((a, b) => Number(b) - Number(a));
}

export function internshipUproPrincipalAcademicYear(): string {
  return internshipUproPrincipalAcademicYears()[0] ?? '1405';
}
