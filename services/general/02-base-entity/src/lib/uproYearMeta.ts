/** پارس meta[academicYear] در upro.person_organ_profiles — فیلدهای استاندارد SIDa/UPRO */

export type UproYearMetaBlock = {
  grade: number | null;
  major: string | null;
  stage: number | null;
  /** اولین مقدار term (سازگاری عقب‌رو) */
  term: number | null;
  /** همه مقادیر term در meta — ممکن است چند دوره در یک سال باشد */
  terms: number[];
  status: number | null;
};

/**
 * کلید سال در meta:
 * - قدیمی: `"1403"` / `"1404"` (غالباً grade آرایه)
 * - جدید: `"1404-1"` = سال ۱۴۰۴ + ترم ضمن‌سال (۱) — فیلدها اسکالر
 */
export type ParsedUproMetaYearKey = {
  year: number;
  /** null = کلید ساده سال؛ عدد = ترم از `YYYY-N` */
  term: number | null;
  rawKey: string;
};

export function parseUproMetaYearKey(rawKey: unknown): ParsedUproMetaYearKey | null {
  const k = String(rawKey ?? '').trim();
  const m = /^(\d{4})(?:-(\d{1,2}))?$/.exec(k);
  if (!m) return null;
  const year = Number(m[1]);
  if (!Number.isFinite(year) || year < 1300 || year > 1600) return null;
  if (m[2] == null) return { year, term: null, rawKey: k };
  const term = Number(m[2]);
  if (!Number.isFinite(term)) return null;
  return { year, term: Math.trunc(term), rawKey: k };
}

/** مقایسهٔ کاندید پایهٔ جاری: سال بالاتر، سپس کلید دقیق‌تر `YYYY-N` نسبت به `YYYY`. */
export function isPreferredUproSchoolGradeCandidate(
  next: ParsedUproMetaYearKey,
  prev: ParsedUproMetaYearKey | null,
): boolean {
  if (!prev) return true;
  if (next.year !== prev.year) return next.year > prev.year;
  const nextHasTerm = next.term != null;
  const prevHasTerm = prev.term != null;
  if (nextHasTerm !== prevHasTerm) return nextHasTerm;
  if (nextHasTerm && prevHasTerm) return (next.term as number) >= (prev.term as number);
  return false;
}

export function parseScalarNumber(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (Array.isArray(raw) && raw.length > 0) {
    const v = Number(raw[0]);
    return Number.isFinite(v) ? v : null;
  }
  const n = Number.parseInt(String(raw ?? '').trim(), 10);
  return Number.isFinite(n) ? n : null;
}

export type SchoolGradeSelectionFromPopMeta = {
  grade: number;
  year: number;
};

/**
 * پایه + سال برنده از metaهای upro.person_organ_profiles:
 * همهٔ کلیدهای `YYYY` و `YYYY-N`؛ برنده = بزرگ‌ترین سال؛ در همان سال `YYYY-N` بر `YYYY`.
 */
export function schoolGradeSelectionFromPopMetaList(
  metas: unknown[],
): SchoolGradeSelectionFromPopMeta | undefined {
  let bestKey: ParsedUproMetaYearKey | null = null;
  let grade: number | undefined;
  for (const raw of metas) {
    let meta: unknown = raw;
    if (typeof meta === 'string') {
      try {
        meta = JSON.parse(meta) as unknown;
      } catch {
        continue;
      }
    }
    if (!meta || typeof meta !== 'object' || Array.isArray(meta)) continue;
    const o = meta as Record<string, unknown>;
    for (const key of Object.keys(o)) {
      const parsedKey = parseUproMetaYearKey(key);
      if (!parsedKey) continue;
      const yearData = o[key];
      if (!yearData || typeof yearData !== 'object' || Array.isArray(yearData)) continue;
      const gv = parseScalarNumber((yearData as Record<string, unknown>).grade);
      if (gv == null) continue;
      if (!isPreferredUproSchoolGradeCandidate(parsedKey, bestKey)) continue;
      bestKey = parsedKey;
      grade = gv;
    }
  }
  if (grade == null || !bestKey) return undefined;
  return { grade, year: bestKey.year };
}

/** سازگاری عقب‌رو — فقط پایهٔ خام برنده. */
export function schoolGradeFromPopMetaList(metas: unknown[]): number | undefined {
  return schoolGradeSelectionFromPopMetaList(metas)?.grade;
}

export function parseTermNumberList(raw: unknown): number[] {
  if (typeof raw === 'number' && Number.isFinite(raw)) return [raw];
  if (Array.isArray(raw)) {
    return raw.map((v) => Number(v)).filter((n) => Number.isFinite(n));
  }
  const n = Number.parseInt(String(raw ?? '').trim(), 10);
  return Number.isFinite(n) ? [n] : [];
}

function parseScalarString(raw: unknown): string | null {
  if (typeof raw === 'string' && raw.trim()) return raw.trim();
  if (typeof raw === 'number' && Number.isFinite(raw)) return String(raw);
  if (Array.isArray(raw) && raw.length > 0) {
    const v = String(raw[0] ?? '').trim();
    return v || null;
  }
  return null;
}

export function parseUproYearMetaBlock(meta: unknown, academicYearKey: string): UproYearMetaBlock {
  const empty: UproYearMetaBlock = {
    grade: null,
    major: null,
    stage: null,
    term: null,
    terms: [],
    status: null,
  };
  if (meta == null || typeof meta !== 'object' || Array.isArray(meta)) return empty;
  const yearBlock = (meta as Record<string, unknown>)[academicYearKey];
  if (yearBlock == null || typeof yearBlock !== 'object' || Array.isArray(yearBlock)) return empty;
  const block = yearBlock as Record<string, unknown>;
  const terms = parseTermNumberList(block.term);
  return {
    grade: parseScalarNumber(block.grade),
    major: parseScalarString(block.major),
    stage: parseScalarNumber(block.stage),
    term: terms[0] ?? parseScalarNumber(block.term),
    terms,
    status: parseScalarNumber(block.status),
  };
}

/** یک سطر roles.student — snapshot کامل meta سال جاری */
export type StudentEnrollmentEntry = UproYearMetaBlock & {
  profileRowId: number;
  schoolOrgPath: string | null;
};

export function buildStudentEnrollmentEntry(
  profileRowId: number,
  schoolOrgPath: string | null,
  meta: unknown,
  academicYearKey: string,
): StudentEnrollmentEntry | null {
  const block = parseUproYearMetaBlock(meta, academicYearKey);
  if (block.grade == null && block.terms.length === 0) return null;
  return {
    profileRowId,
    schoolOrgPath,
    ...block,
  };
}

/** flat legacy — primary entry (ترجیح مسیر مدرسه در صورت match) */
export function pickPrimaryEnrollmentEntry(
  entries: StudentEnrollmentEntry[],
  preferredSchoolOrgPath: string | null,
): StudentEnrollmentEntry {
  if (!entries.length) throw new Error('pickPrimaryEnrollmentEntry: empty entries');
  const preferred = preferredSchoolOrgPath
    ? String(preferredSchoolOrgPath)
        .trim()
        .replace(/\u200c/g, '')
        .replace(/\s+/g, '')
        .replace(/^ir2o2/i, 'IR2O2')
    : null;
  if (preferred) {
    const match = entries.find((entry) => {
      if (!entry.schoolOrgPath) return false;
      const path = String(entry.schoolOrgPath)
        .trim()
        .replace(/\u200c/g, '')
        .replace(/\s+/g, '')
        .replace(/^ir2o2/i, 'IR2O2');
      return path === preferred;
    });
    if (match) return match;
  }
  return entries[0];
}

/** فیلدهای flat legacy — از primary entry */
export function flatBlockFromPrimaryEntry(entry: StudentEnrollmentEntry): UproYearMetaBlock {
  return {
    grade: entry.grade,
    major: entry.major,
    stage: entry.stage,
    term: entry.term,
    terms: [...entry.terms],
    status: entry.status,
  };
}
