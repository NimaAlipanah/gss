/**
 * طرح ارسال نمره به سیدا — بدون I/O.
 * Absence4 همیشه «1» است. نمره از ردیف ذخیره‌شده خوانده می‌شود، نه از بدنهٔ کلاینت.
 */
import { isSidaQuarterScore } from './classGradeScoreQuarterBackfill.js';
import { workflowStatusLabelFa } from './classGradeFlowKeys.js';
import {
  hasFullEvaluationComplete,
  hasSupervisorCriteriaComplete,
  hasWorkshopCriteriaComplete,
  type StudentGradeInput,
} from './classGradeCalculations.js';
import {
  resolveSidaStudentIdentityCode,
  sidaStudentIdentityFormatMessage,
} from './nationalIdDigits.js';
import type { SidaGradeExportParams } from './internshipRuntimePolicies.js';

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';

export type SidaGradeExportIssue = {
  code: string;
  message: string;
  severity: 'error' | 'info';
  studentUserId?: string;
  studentName?: string;
};

export type SidaKaramoziScoreBody = {
  TimeYearTypeId: string;
  TimeDoreTypeId: string;
  StateId: string;
  CourseScore: {
    CourseId: string;
    GroupTypeId: string;
    GradeTypeId: string;
    StudentId: string;
    SchoolId: string;
    Nimeh2: string;
    Absence4: '1';
  };
};

export type SidaGradeExportStudentInput = {
  studentUserId: string;
  studentName: string;
  nationalId: string;
  schoolLocalId: string;
  /** رشتهٔ خود هنرجو (UPRO) — کلاس ممکن است چند رشتهٔ یک گروه را داشته باشد. */
  majorCode: string;
  /** کد درس کارآموزی همان رشته از کاتالوگ. */
  courseId: string;
  alreadySent: boolean;
  grade: StudentGradeInput & { finalScore: number | null };
};

export type SidaGradeExportClassInput = {
  classificationComplete: boolean;
  workflowStatus: string;
  revisionActive: boolean;
  rosterStale: boolean;
  academicYear: string;
  periodType: string;
  gradeLabel: string;
  hostSchoolLocalId: string;
  stateId: string;
  activeStudentCount: number;
};

export type SidaGradeExportStudentPlan = {
  studentUserId: string;
  studentName: string;
  majorCode: string;
  alreadySent: boolean;
  competencyFailed: boolean;
  issues: SidaGradeExportIssue[];
  payload: SidaKaramoziScoreBody | null;
};

export type SidaGradeExportPlan = {
  canSend: boolean;
  exportStatus: 'none' | 'partial' | 'sent';
  locked: boolean;
  blockRevision: boolean;
  classIssues: SidaGradeExportIssue[];
  students: SidaGradeExportStudentPlan[];
  pendingCount: number;
  sentCount: number;
  failedCount: number;
  zeroScoreStudents: Array<{ studentUserId: string; studentName: string }>;
  summaryFa: string;
};

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function latinDigits(input: unknown): string {
  return str(input)
    .replace(/[۰-۹]/g, (ch) => String(FA_DIGITS.indexOf(ch)))
    .replace(/[٠-٩]/g, (ch) => String(AR_DIGITS.indexOf(ch)));
}

export function timeYearTypeIdFromAcademicYear(academicYear: unknown): string {
  const digits = latinDigits(academicYear).replace(/\D/g, '');
  const m = digits.match(/(\d{4})/);
  if (!m) return '';
  const year = Number(m[1]);
  if (!Number.isFinite(year) || year < 1300 || year > 1600) return '';
  return m[1]!;
}

export function timeDoreTypeIdFromPeriod(periodType: unknown): string {
  const p = latinDigits(periodType).trim().toLowerCase();
  if (p === 'summer' || p === '2') return '2';
  if (p === 'during_year' || p === '1') return '1';
  return '';
}

export function gradeTypeIdFromLabel(grade: unknown): string {
  const digits = latinDigits(grade).replace(/\D/g, '');
  const m = digits.match(/(10|11|12)/);
  return m ? m[1]! : '';
}

export function formatSidaNimeh2(score: number): string {
  const cents = Math.round(score * 100);
  const sign = cents < 0 ? -1 : 1;
  const abs = Math.abs(cents);
  const whole = Math.trunc(abs / 100) * sign;
  const frac = abs % 100;
  if (frac === 0) return String(whole);
  if (frac === 25) return `${whole}.25`;
  if (frac === 50) return `${whole}.50`;
  if (frac === 75) return `${whole}.75`;
  return (cents / 100).toFixed(2);
}

export function sidaExportSchoolAllowed(
  policy: SidaGradeExportParams,
  hostSchoolLocalId: string,
): { ok: true } | { ok: false; message: string } {
  if (!policy.enabled) {
    return { ok: false, message: 'ارسال نمره به سیدا در تنظیمات فرایند خاموش است.' };
  }
  if (policy.schoolScope === 'all') return { ok: true };
  const school = str(hostSchoolLocalId);
  if (!school) {
    return { ok: false, message: 'کد هنرستان این کلاس ثبت نشده است.' };
  }
  if (!policy.schoolLocalIds.includes(school)) {
    return { ok: false, message: 'ارسال نمره به سیدا برای این هنرستان فعال نشده است.' };
  }
  return { ok: true };
}

function issue(
  code: string,
  message: string,
  student?: { studentUserId: string; studentName: string },
  severity: 'error' | 'info' = 'error',
): SidaGradeExportIssue {
  return {
    code,
    message,
    severity,
    studentUserId: student?.studentUserId,
    studentName: student?.studentName,
  };
}

function missingCriteria(row: StudentGradeInput): string[] {
  const missing: string[] = [];
  if (row.competencyAttained === false) return missing;
  if (!hasSupervisorCriteriaComplete(row)) {
    if (row.supervisorTech == null) missing.push('فعالیت تخصصی مربی');
    if (row.supervisorReport == null) missing.push('گزارش کار');
    if (row.supervisorAttendance == null) missing.push('حضور مربی');
  }
  if (!hasWorkshopCriteriaComplete(row)) {
    if (row.workshopTech == null) missing.push('فعالیت تخصصی کارگاه');
    if (row.workshopAttendance == null) missing.push('حضور کارگاه');
  }
  return missing;
}

export function buildSidaGradeExportPlan(input: {
  policy: SidaGradeExportParams;
  classInfo: SidaGradeExportClassInput;
  students: SidaGradeExportStudentInput[];
}): SidaGradeExportPlan {
  const classIssues: SidaGradeExportIssue[] = [];
  const info = input.classInfo;
  const schoolGate = sidaExportSchoolAllowed(input.policy, info.hostSchoolLocalId);
  if (!schoolGate.ok) classIssues.push(issue('SIDA_SCOPE', schoolGate.message));

  if (!info.classificationComplete) {
    classIssues.push(issue('CLASSIFICATION_INCOMPLETE', 'کلاس‌بندی این کلاس تکمیل نشده است.'));
  }
  if (info.revisionActive) {
    classIssues.push(
      issue(
        'REVISION_OPEN',
        'ویرایش پس از تأیید هنوز باز است. اول نمره‌ها را کامل کنید و دوباره تأیید نهایی بزنید.',
      ),
    );
  } else if (str(info.workflowStatus) !== 'manager_approved') {
    classIssues.push(
      issue(
        'NOT_FINALIZED',
        `نمره هنوز تأیید نهایی نشده است (وضعیت: ${workflowStatusLabelFa(info.workflowStatus)}).`,
      ),
    );
  }
  if (info.rosterStale) {
    classIssues.push(
      issue(
        'ROSTER_STALE',
        'فهرست هنرجویان بعد از تأیید نهایی عوض شده است. نمره‌ها را کامل کنید و دوباره تأیید نهایی بزنید.',
      ),
    );
  }
  if (info.activeStudentCount <= 0) {
    classIssues.push(issue('NO_STUDENTS', 'هنرجوی فعالی در این کلاس نیست.'));
  }

  const timeYear = timeYearTypeIdFromAcademicYear(info.academicYear);
  if (!timeYear) {
    classIssues.push(issue('ACADEMIC_YEAR', 'سال تحصیلی کلاس نامعتبر است و سال سیدا ساخته نمی‌شود.'));
  }
  const timeDore = timeDoreTypeIdFromPeriod(info.periodType);
  if (!timeDore) {
    classIssues.push(issue('PERIOD_TYPE', 'نوع دوره (ضمن سال یا تابستان) مشخص نیست.'));
  }
  const gradeTypeId = gradeTypeIdFromLabel(info.gradeLabel);
  if (!gradeTypeId) {
    classIssues.push(issue('GRADE_TYPE', 'پایهٔ کلاس باید ۱۰، ۱۱ یا ۱۲ باشد.'));
  }
  const stateId = str(info.stateId);
  if (!/^\d+$/.test(stateId) || Number(stateId) <= 0) {
    classIssues.push(issue('STATE_ID', 'کد استان از مسیر سازمان مدرسه خوانده نشد.'));
  }
  const groupTypeId = str(input.policy.groupTypeId);
  if (!/^\d+$/.test(groupTypeId)) {
    classIssues.push(issue('GROUP_TYPE', 'شناسهٔ گروه سیدا در تنظیمات فرایند نامعتبر است.'));
  }

  const sharedOk =
    classIssues.length === 0 &&
    !!timeYear &&
    !!timeDore &&
    !!gradeTypeId &&
    /^\d+$/.test(stateId) &&
    /^\d+$/.test(groupTypeId);

  const nationalOwners = new Map<string, string[]>();
  for (const student of input.students) {
    const nid = resolveSidaStudentIdentityCode(student.nationalId);
    if (!nid) continue;
    const list = nationalOwners.get(nid) ?? [];
    list.push(student.studentUserId);
    nationalOwners.set(nid, list);
  }

  const students: SidaGradeExportStudentPlan[] = input.students.map((student) => {
    const name = str(student.studentName) || 'هنرجو';
    const who = { studentUserId: student.studentUserId, studentName: name };
    const issues: SidaGradeExportIssue[] = [];
    const competencyFailed = student.grade.competencyAttained === false;

    if (student.alreadySent) {
      return {
        studentUserId: student.studentUserId,
        studentName: name,
        majorCode: str(student.majorCode),
        alreadySent: true,
        competencyFailed,
        issues: [],
        payload: null,
      };
    }

    if (!hasFullEvaluationComplete(student.grade)) {
      const missing = missingCriteria(student.grade);
      issues.push(
        issue(
          'GRADE_INCOMPLETE',
          missing.length
            ? `نمرهٔ ${name} ناقص است: ${missing.join('، ')}.`
            : `نمرهٔ ${name} ناقص است و باید تکمیل شود.`,
          who,
        ),
      );
    }

    const finalScore = student.grade.finalScore;
    if (finalScore == null || !Number.isFinite(Number(finalScore))) {
      issues.push(issue('SCORE_MISSING', `نمرهٔ نهایی ${name} خالی است.`, who));
    } else if (Number(finalScore) < 0 || Number(finalScore) > 20) {
      issues.push(issue('SCORE_RANGE', `نمرهٔ نهایی ${name} خارج از ۰ تا ۲۰ است.`, who));
    } else if (!isSidaQuarterScore(Number(finalScore))) {
      issues.push(
        issue(
          'SCORE_QUARTER',
          `نمرهٔ نهایی ${name} روی ربع نمره نیست (${formatSidaNimeh2(Number(finalScore))}). قبل از ارسال باید بازنگری و دوباره تأیید شود.`,
          who,
        ),
      );
    }

    const nationalId = resolveSidaStudentIdentityCode(student.nationalId);
    if (!nationalId) {
      const hint = sidaStudentIdentityFormatMessage(student.nationalId);
      issues.push(
        issue(
          'STUDENT_ID',
          student.nationalId
            ? `شناسه ${name} برای سیدا قابل استفاده نیست. ${hint}`
            : `کد ملی یا شناسه یکتای اتباع ${name} ثبت نشده است.`,
          who,
        ),
      );
    } else if ((nationalOwners.get(nationalId)?.length ?? 0) > 1) {
      issues.push(
        issue('STUDENT_ID_DUPLICATE', `شناسه ${name} در این کلاس تکرار شده است.`, who),
      );
    }

    const schoolId = str(student.schoolLocalId);
    if (!/^\d+$/.test(schoolId)) {
      issues.push(
        issue(
          'SCHOOL_ID',
          schoolId
            ? `کد مدرسهٔ سیدا برای ${name} نامعتبر است.`
            : `کد مدرسهٔ سیدا برای ${name} ثبت نشده است. اگر هنرجو مهمان است، مدرسهٔ مبدأ لازم است.`,
          who,
        ),
      );
    }

    const majorCode = str(student.majorCode);
    const courseId = str(student.courseId);
    if (!majorCode) {
      issues.push(
        issue('STUDENT_MAJOR_MISSING', `رشتهٔ ${name} در پروفایل ثبت‌نام پیدا نشد.`, who),
      );
    } else if (!/^\d+$/.test(courseId)) {
      issues.push(
        issue(
          'COURSE_CODE_MISSING',
          `برای رشتهٔ ${majorCode} (${name}) کد درس کارآموزی در کاتالوگ نیست.`,
          who,
        ),
      );
    }

    const scoreOk =
      finalScore != null &&
      Number.isFinite(Number(finalScore)) &&
      Number(finalScore) >= 0 &&
      Number(finalScore) <= 20 &&
      isSidaQuarterScore(Number(finalScore));

    const payload =
      sharedOk &&
      issues.length === 0 &&
      nationalId &&
      /^\d+$/.test(schoolId) &&
      /^\d+$/.test(courseId) &&
      scoreOk
        ? {
            TimeYearTypeId: timeYear,
            TimeDoreTypeId: timeDore,
            StateId: stateId,
            CourseScore: {
              CourseId: courseId,
              GroupTypeId: groupTypeId,
              GradeTypeId: gradeTypeId,
              StudentId: nationalId,
              SchoolId: schoolId,
              Nimeh2: formatSidaNimeh2(Number(finalScore)),
              Absence4: '1' as const,
            },
          }
        : null;

    return {
      studentUserId: student.studentUserId,
      studentName: name,
      majorCode,
      alreadySent: false,
      competencyFailed,
      issues,
      payload,
    };
  });

  const sentCount = students.filter((s) => s.alreadySent).length;
  const pending = students.filter((s) => !s.alreadySent);
  const failedCount = pending.filter((s) => s.issues.length > 0 || !s.payload).length;
  const readyCount = pending.filter((s) => s.payload && s.issues.length === 0).length;
  const exportStatus: SidaGradeExportPlan['exportStatus'] =
    sentCount === 0 ? 'none' : pending.length === 0 ? 'sent' : 'partial';

  if (exportStatus === 'sent') {
    classIssues.push(
      issue('ALREADY_SENT', 'نمرات این کلاس قبلاً در سیدا ثبت شده و ویرایش قفل است.', undefined, 'info'),
    );
  }

  const blockingClass = classIssues.some((item) => item.severity === 'error');
  const canSend = !blockingClass && readyCount > 0 && failedCount === 0;
  const locked = exportStatus === 'sent' && input.policy.lockEditingAfterSuccess;
  const blockRevision = input.policy.lockEditingAfterSuccess && sentCount > 0;

  const zeroScoreStudents = students
    .filter((s) => s.competencyFailed && !s.alreadySent && s.payload)
    .map((s) => ({ studentUserId: s.studentUserId, studentName: s.studentName }));

  let summaryFa = 'ارسال به سیدا آماده است.';
  if (exportStatus === 'sent') summaryFa = 'همهٔ نمرات این کلاس در سیدا ثبت شده است.';
  else if (blockingClass) summaryFa = classIssues.find((item) => item.severity === 'error')?.message || 'ارسال ممکن نیست.';
  else if (failedCount > 0) {
    summaryFa = `${failedCount} هنرجو آمادهٔ ارسال نیست. تا رفع این موارد درخواستی به سیدا نمی‌رود.`;
  } else if (readyCount > 0 && sentCount > 0) {
    summaryFa = `${readyCount} هنرجوی ثبت‌نشده آمادهٔ ارسال است.`;
  }

  return {
    canSend,
    exportStatus,
    locked,
    blockRevision,
    classIssues,
    students,
    pendingCount: readyCount,
    sentCount,
    failedCount,
    zeroScoreStudents,
    summaryFa,
  };
}

export type SidaKaramoziPushOutcome =
  | { ok: true; response: unknown }
  | {
      ok: false;
      code: 'SIDA_TIMEOUT' | 'SIDA_UNREACHABLE' | 'SIDA_HTTP' | 'SIDA_REJECTED' | 'SIDA_BAD_RESPONSE';
      message: string;
      response?: unknown;
    };

function sidaMessageFromBody(body: unknown, fallback: string): string {
  if (!body || typeof body !== 'object') return fallback;
  const o = body as Record<string, unknown>;
  const direct = [o.message, o.Message, o.errorMessage, o.ErrorMessage, o.resultMessage, o.title]
    .map((v) => str(v))
    .find(Boolean);
  if (direct) return direct;
  return fallback;
}

export function interpretSidaKaramoziHttp(status: number, rawText: string): SidaKaramoziPushOutcome {
  const text = str(rawText);
  let body: unknown = null;
  if (text) {
    try {
      body = JSON.parse(text) as unknown;
    } catch {
      body = null;
    }
  }

  if (status < 200 || status >= 300) {
    return {
      ok: false,
      code: 'SIDA_HTTP',
      message: sidaMessageFromBody(body, `سیدا پاسخ ${status} داد.`),
      response: body ?? text,
    };
  }
  if (text && body == null) {
    return {
      ok: false,
      code: 'SIDA_BAD_RESPONSE',
      message: 'پاسخ سیدا قابل خواندن نیست.',
      response: text,
    };
  }
  if (body && typeof body === 'object') {
    const o = body as Record<string, unknown>;
    if (o.success === false || o.isSuccess === false || o.Success === false || o.IsSuccess === false) {
      return {
        ok: false,
        code: 'SIDA_REJECTED',
        message: sidaMessageFromBody(body, 'سیدا این نمره را ثبت نکرد.'),
        response: body,
      };
    }
    if ('resultCode' in o || 'ResultCode' in o) {
      const code = Number(o.resultCode ?? o.ResultCode);
      if (!Number.isFinite(code) || (code !== 0 && code !== 200)) {
        return {
          ok: false,
          code: 'SIDA_REJECTED',
          message: sidaMessageFromBody(body, 'سیدا این نمره را ثبت نکرد.'),
          response: body,
        };
      }
    }
  }
  return { ok: true, response: body ?? { empty: true } };
}
