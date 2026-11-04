/**
 * کاتالوگ ثابت سؤالات نظرسنجی کیفیت دوره — منبع authoritative برای snapshot `responses`.
 * باید با SURVEY_QUESTIONS در legacy constants.js هم‌تراز بماند.
 */

export type CourseSurveyOption = { value: string; label: string };

export type CourseSurveyQuestion = {
  key: string;
  label: string;
  options: CourseSurveyOption[];
};

/** مدل ادغام‌شده ذخیره‌شده در DB: سؤال + گزینه‌ها + پاسخ انتخاب‌شده */
export type CourseSurveyResponseItem = CourseSurveyQuestion & {
  answer: string;
};

const QUALITY_OPTIONS: CourseSurveyOption[] = [
  { value: 'excellent', label: 'عالی' },
  { value: 'good', label: 'خوب' },
  { value: 'average', label: 'متوسط' },
  { value: 'poor', label: 'ضعیف' },
];

/** Snapshot سرور — کلاینت label/options را trust نمی‌کند. */
export const COURSE_SURVEY_QUESTIONS: CourseSurveyQuestion[] = [
  {
    key: 'q1',
    label: 'تعداد بازدید مربی ناظر در هفته',
    options: [
      { value: '1_per_week', label: 'یک بار' },
      { value: '2_per_week', label: 'دو بار' },
      { value: '3_per_week', label: 'سه بار' },
      { value: 'not_done', label: 'انجام نشده' },
    ],
  },
  {
    key: 'q2',
    label: 'کیفیت تجهیزات محل کارآموزی',
    options: QUALITY_OPTIONS,
  },
  {
    key: 'q3',
    label: 'شایستگی سرپرست کارگاه',
    options: QUALITY_OPTIONS,
  },
  {
    key: 'q4',
    label: 'رفتار محل کارآموزی با هنرجو',
    options: QUALITY_OPTIONS,
  },
  {
    key: 'q5',
    label: 'آموزش‌های عملی ارائه‌شده',
    options: QUALITY_OPTIONS,
  },
  {
    key: 'q6',
    label: 'ارتباط کار با رشته تحصیلی',
    options: QUALITY_OPTIONS,
  },
  {
    key: 'q7',
    label: 'میزان مهارت‌های جدید کسب‌شده',
    options: QUALITY_OPTIONS,
  },
];

export function getCourseSurveyContentSnapshot(): CourseSurveyQuestion[] {
  return COURSE_SURVEY_QUESTIONS.map((q) => ({
    key: q.key,
    label: q.label,
    options: q.options.map((o) => ({ value: o.value, label: o.label })),
  }));
}

/** ساخت responses authoritative از map پاسخ‌های sanitize‌شده */
export function buildCourseSurveyResponses(
  answers: Record<string, string>,
  catalog: CourseSurveyQuestion[] = COURSE_SURVEY_QUESTIONS,
): CourseSurveyResponseItem[] {
  return catalog.map((q) => ({
    key: q.key,
    label: q.label,
    options: q.options.map((o) => ({ value: o.value, label: o.label })),
    answer: String(answers[q.key] ?? '').trim(),
  }));
}

export function answersMapFromResponses(responses: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!Array.isArray(responses)) return out;
  for (const item of responses) {
    if (!item || typeof item !== 'object') continue;
    const key = String((item as { key?: unknown }).key ?? '').trim();
    const answer = String((item as { answer?: unknown }).answer ?? '').trim();
    if (key && answer) out[key] = answer;
  }
  return out;
}

export function contentFromResponses(responses: unknown): CourseSurveyQuestion[] {
  if (!Array.isArray(responses) || !responses.length) return getCourseSurveyContentSnapshot();
  return responses.map((item) => {
    const row = item && typeof item === 'object' ? (item as Record<string, unknown>) : {};
    const optionsRaw = Array.isArray(row.options) ? row.options : [];
    return {
      key: String(row.key ?? '').trim(),
      label: String(row.label ?? '').trim(),
      options: optionsRaw.map((o) => {
        const opt = o && typeof o === 'object' ? (o as Record<string, unknown>) : {};
        return {
          value: String(opt.value ?? '').trim(),
          label: String(opt.label ?? '').trim(),
        };
      }),
    };
  }).filter((q) => q.key);
}

/** نمرهٔ نمایشی برای تجمیع نتایج staff — هم‌تراز SurveyResultsPage */
export const COURSE_SURVEY_VALUE_SCORES: Record<string, number> = {
  excellent: 4,
  good: 3,
  average: 2,
  poor: 1,
  '1_per_week': 1,
  '2_per_week': 2,
  '3_per_week': 3,
  not_done: 0,
};

export function extractAnswersMapFromBody(body: Record<string, unknown>): Record<string, unknown> {
  const answers = body.answers;
  if (answers && typeof answers === 'object' && !Array.isArray(answers)) {
    return answers as Record<string, unknown>;
  }
  if (Array.isArray(body.responses)) {
    return answersMapFromResponses(body.responses);
  }
  const questions = body.questions;
  if (questions && typeof questions === 'object' && !Array.isArray(questions)) {
    return questions as Record<string, unknown>;
  }
  return {};
}

export function sanitizeCourseSurveyAnswers(
  rawMap: unknown,
  content: CourseSurveyQuestion[] = COURSE_SURVEY_QUESTIONS,
):
  | { ok: true; answers: Record<string, string> }
  | { ok: false; message: string } {
  const map =
    rawMap && typeof rawMap === 'object' && !Array.isArray(rawMap)
      ? (rawMap as Record<string, unknown>)
      : {};

  const answers: Record<string, string> = {};
  for (const q of content) {
    const allowed = new Set(q.options.map((o) => o.value));
    const value = String(map[q.key] ?? '').trim();
    if (!value) {
      return { ok: false, message: `پاسخ سؤال «${q.label}» الزامی است.` };
    }
    if (!allowed.has(value)) {
      return { ok: false, message: `پاسخ نامعتبر برای سؤال «${q.label}».` };
    }
    answers[q.key] = value;
  }
  return { ok: true, answers };
}

export function sanitizeCourseSurveySubmitBody(body: Record<string, unknown>) {
  const catalog = getCourseSurveyContentSnapshot();
  const answersResult = sanitizeCourseSurveyAnswers(extractAnswersMapFromBody(body), catalog);
  const responses = answersResult.ok
    ? buildCourseSurveyResponses(answersResult.answers, catalog)
    : null;
  return {
    responses,
    answers: answersResult.ok ? answersResult.answers : null,
    answersOk: answersResult.ok,
    answersMessage: answersResult.ok ? '' : answersResult.message,
    ignoredClientPayload: {
      content: body.content,
      responses: body.responses,
      locationId: body.locationId,
      locationRegistrationId: body.locationRegistrationId,
      permissionItemId: body.permissionItemId,
      coursePermissionId: body.coursePermissionId,
      operationalClassId: body.operationalClassId,
      studentId: body.studentId,
    },
  };
}

export type CourseSurveyAverageItem = {
  key: string;
  label: string;
  avg: number;
  pct: number;
};

export type CourseSurveyOptionDistribution = {
  value: string;
  label: string;
  count: number;
  pct: number;
};

export type CourseSurveyQuestionDistribution = {
  key: string;
  label: string;
  avg: number;
  pct: number;
  options: CourseSurveyOptionDistribution[];
};

export type CourseSurveyGroupAverage = {
  id: string;
  label: string;
  respondentCount: number;
  overallAvg: number;
  averages: CourseSurveyAverageItem[];
};

export type CourseSurveyStaffAnalytics = {
  respondentCount: number;
  overallAvg: number;
  strongCount: number;
  weakCount: number;
  averages: CourseSurveyAverageItem[];
  distributions: CourseSurveyQuestionDistribution[];
  byClass: CourseSurveyGroupAverage[];
  byLocation: CourseSurveyGroupAverage[];
};

function answersForRow(row: {
  responses?: unknown;
  content?: unknown;
  answers?: unknown;
}): Record<string, string> {
  const fromResponses = answersMapFromResponses(row.responses);
  if (Object.keys(fromResponses).length) return fromResponses;
  if (row.answers && typeof row.answers === 'object' && !Array.isArray(row.answers)) {
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(row.answers as Record<string, unknown>)) {
      const key = String(k || '').trim();
      const val = String(v ?? '').trim();
      if (key && val) out[key] = val;
    }
    return out;
  }
  return {};
}

function catalogQuestionsForRows(
  rows: Array<{ responses?: unknown; content?: unknown }>,
): CourseSurveyQuestion[] {
  const labelByKey = new Map<string, string>();
  const optionsByKey = new Map<string, CourseSurveyOption[]>();
  for (const row of rows) {
    const list = Array.isArray(row.responses)
      ? row.responses
      : Array.isArray(row.content)
        ? row.content
        : [];
    for (const q of list) {
      if (!q || typeof q !== 'object') continue;
      const key = String((q as { key?: unknown }).key ?? '').trim();
      const label = String((q as { label?: unknown }).label ?? '').trim();
      if (!key) continue;
      if (label && !labelByKey.has(key)) labelByKey.set(key, label);
      if (!optionsByKey.has(key)) {
        const optionsRaw = Array.isArray((q as { options?: unknown }).options)
          ? ((q as { options: unknown[] }).options)
          : [];
        const options = optionsRaw
          .map((o) => {
            const opt = o && typeof o === 'object' ? (o as Record<string, unknown>) : {};
            return {
              value: String(opt.value ?? '').trim(),
              label: String(opt.label ?? '').trim(),
            };
          })
          .filter((o) => o.value);
        if (options.length) optionsByKey.set(key, options);
      }
    }
  }
  for (const q of COURSE_SURVEY_QUESTIONS) {
    if (!labelByKey.has(q.key)) labelByKey.set(q.key, q.label);
    if (!optionsByKey.has(q.key)) {
      optionsByKey.set(
        q.key,
        q.options.map((o) => ({ value: o.value, label: o.label })),
      );
    }
  }
  return [...labelByKey.entries()].map(([key, label]) => ({
    key,
    label,
    options: optionsByKey.get(key) || [],
  }));
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function averagesForRows(
  rows: Array<{ responses?: unknown; content?: unknown; answers?: unknown }>,
  questions: CourseSurveyQuestion[],
): CourseSurveyAverageItem[] {
  if (!rows.length) return [];
  return questions.map((q) => {
    const vals = rows.map((row) => {
      const answers = answersForRow(row);
      return COURSE_SURVEY_VALUE_SCORES[String(answers[q.key] ?? '').trim()] ?? 0;
    });
    const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
    return {
      key: q.key,
      label: q.label,
      avg: round1(avg),
      pct: Math.round((avg / 4) * 100),
    };
  });
}

function overallAvgFromAverages(averages: CourseSurveyAverageItem[]): number {
  if (!averages.length) return 0;
  const sum = averages.reduce((a, b) => a + (Number(b.avg) || 0), 0);
  return round1(sum / averages.length);
}

function distributionsForRows(
  rows: Array<{ responses?: unknown; content?: unknown; answers?: unknown }>,
  questions: CourseSurveyQuestion[],
): CourseSurveyQuestionDistribution[] {
  const averages = averagesForRows(rows, questions);
  const avgByKey = new Map(averages.map((a) => [a.key, a]));
  return questions.map((q) => {
    const counts = new Map<string, number>();
    for (const opt of q.options) counts.set(opt.value, 0);
    for (const row of rows) {
      const answer = String(answersForRow(row)[q.key] ?? '').trim();
      if (!answer) continue;
      counts.set(answer, (counts.get(answer) || 0) + 1);
    }
    const total = rows.length || 1;
    const avgItem = avgByKey.get(q.key);
    return {
      key: q.key,
      label: q.label,
      avg: avgItem?.avg ?? 0,
      pct: avgItem?.pct ?? 0,
      options: q.options.map((opt) => {
        const count = counts.get(opt.value) || 0;
        return {
          value: opt.value,
          label: opt.label,
          count,
          pct: Math.round((count / total) * 100),
        };
      }),
    };
  });
}

function groupAverages(
  rows: Array<{
    responses?: unknown;
    content?: unknown;
    answers?: unknown;
    operational_class_id?: string;
    operationalClassId?: string;
    class_name?: string | null;
    className?: string | null;
    location_registration_id?: string;
    locationRegistrationId?: string;
    location_org_name?: string | null;
    locationOrgName?: string | null;
  }>,
  questions: CourseSurveyQuestion[],
  mode: 'class' | 'location',
): CourseSurveyGroupAverage[] {
  const buckets = new Map<string, typeof rows>();
  for (const row of rows) {
    const id =
      mode === 'class'
        ? strPick(row.operationalClassId ?? row.operational_class_id)
        : strPick(row.locationRegistrationId ?? row.location_registration_id);
    if (!id) continue;
    const list = buckets.get(id) || [];
    list.push(row);
    buckets.set(id, list);
  }
  return [...buckets.entries()]
    .map(([id, groupRows]) => {
      const sample = groupRows[0]!;
      const label =
        mode === 'class'
          ? strPick(sample.className ?? sample.class_name) || 'کلاس بدون نام'
          : strPick(sample.locationOrgName ?? sample.location_org_name) || 'محل بدون نام';
      const averages = averagesForRows(groupRows, questions);
      return {
        id,
        label,
        respondentCount: groupRows.length,
        overallAvg: overallAvgFromAverages(averages),
        averages,
      };
    })
    .sort((a, b) => b.respondentCount - a.respondentCount || a.label.localeCompare(b.label, 'fa'));
}

function strPick(v: unknown): string {
  return String(v ?? '').trim();
}

/** تجمیع کامل برای صفحهٔ نتایج staff (آماری + گروه‌بندی) */
export function buildCourseSurveyStaffAnalytics(
  rows: Array<{
    responses?: unknown;
    content?: unknown;
    answers?: unknown;
    operational_class_id?: string;
    operationalClassId?: string;
    class_name?: string | null;
    className?: string | null;
    location_registration_id?: string;
    locationRegistrationId?: string;
    location_org_name?: string | null;
    locationOrgName?: string | null;
  }>,
): CourseSurveyStaffAnalytics {
  const respondentCount = rows.length;
  if (!respondentCount) {
    return {
      respondentCount: 0,
      overallAvg: 0,
      strongCount: 0,
      weakCount: 0,
      averages: [],
      distributions: [],
      byClass: [],
      byLocation: [],
    };
  }
  const questions = catalogQuestionsForRows(rows);
  const averages = averagesForRows(rows, questions);
  const overallAvg = overallAvgFromAverages(averages);
  return {
    respondentCount,
    overallAvg,
    strongCount: averages.filter((a) => Number(a.avg) >= 3).length,
    weakCount: averages.filter((a) => Number(a.avg) > 0 && Number(a.avg) < 2).length,
    averages,
    distributions: distributionsForRows(rows, questions),
    byClass: groupAverages(rows, questions, 'class'),
    byLocation: groupAverages(rows, questions, 'location'),
  };
}

/**
 * شاخص‌های مرتبط با خود مرکز (نه بازدید مربی).
 * هم‌تراز CENTER_RELATED_SURVEY_KEYS در TrainingCenterDetailPage.
 */
export const CENTER_RELATED_SURVEY_KEYS = new Set([
  'q2',
  'q3',
  'q4',
  'q5',
  'q6',
  'q7',
]);

export type CenterSurveyAggregateDto = {
  locationRegistrationId: string;
  locationOrgName: string;
  respondentCount: number;
  overallAvg: number;
  averages: CourseSurveyAverageItem[];
};

/**
 * تجمیع بدون PII برای بانک مراکز — فقط میانگین شاخص‌های مرتبط با مرکز.
 * منبع حقیقت همان نمره‌دهی COURSE_SURVEY_VALUE_SCORES / groupAverages است.
 */
export function buildCenterRelatedSurveyAggregatesByLocation(
  rows: Array<{
    responses?: unknown;
    content?: unknown;
    answers?: unknown;
    location_registration_id?: string;
    locationRegistrationId?: string;
    location_org_name?: string | null;
    locationOrgName?: string | null;
  }>,
): CenterSurveyAggregateDto[] {
  if (!rows.length) return [];
  const catalog = catalogQuestionsForRows(rows).filter((q) =>
    CENTER_RELATED_SURVEY_KEYS.has(q.key),
  );
  if (!catalog.length) return [];
  return groupAverages(rows, catalog, 'location').map((g) => ({
    locationRegistrationId: g.id,
    locationOrgName: g.label,
    respondentCount: g.respondentCount,
    overallAvg: g.overallAvg,
    averages: g.averages,
  }));
}

export function aggregateCourseSurveyAverages(
  rows: Array<{ responses?: unknown; content?: unknown; answers?: unknown }>,
): { respondentCount: number; averages: CourseSurveyAverageItem[] } {
  const analytics = buildCourseSurveyStaffAnalytics(rows);
  return {
    respondentCount: analytics.respondentCount,
    averages: analytics.averages,
  };
}
