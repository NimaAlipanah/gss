import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { resolveSidaUpstreamPath } from '../integrations/meduSida/config.js';
import { DEFAULT_SIDA_GRADE_EXPORT, type SidaGradeExportParams } from './internshipRuntimePolicies.js';
import {
  buildSidaGradeExportPlan,
  formatSidaNimeh2,
  interpretSidaKaramoziHttp,
  sidaExportSchoolAllowed,
  type SidaGradeExportClassInput,
  type SidaGradeExportStudentInput,
} from './sidaGradeExportPlan.js';

const policy: SidaGradeExportParams = {
  ...DEFAULT_SIDA_GRADE_EXPORT,
  enabled: true,
  schoolScope: 'all',
  schoolLocalIds: [],
};

function classInfo(patch: Partial<SidaGradeExportClassInput> = {}): SidaGradeExportClassInput {
  return {
    classificationComplete: true,
    workflowStatus: 'manager_approved',
    revisionActive: false,
    rosterStale: false,
    academicYear: '1404-1405',
    periodType: 'during_year',
    gradeLabel: '12',
    hostSchoolLocalId: '46529408',
    stateId: '23',
    activeStudentCount: 1,
    ...patch,
  };
}

function student(patch: Partial<SidaGradeExportStudentInput> = {}): SidaGradeExportStudentInput {
  return {
    studentUserId: 's1',
    studentName: 'علی رضایی',
    nationalId: '9990006016',
    schoolLocalId: '46529408',
    majorCode: '68810',
    courseId: '68819',
    alreadySent: false,
    grade: {
      supervisorTech: 3,
      supervisorReport: 3,
      supervisorAttendance: 3,
      workshopTech: 3,
      workshopAttendance: 3,
      competencyAttained: true,
      finalScore: 7.75,
    },
    ...patch,
  };
}

test('اتباع با شناسه یکتای ۱۲رقمی به‌عنوان StudentId می‌رود', () => {
  const plan = buildSidaGradeExportPlan({
    policy,
    classInfo: classInfo(),
    students: [student({ nationalId: '123456789012' })],
  });
  assert.equal(plan.canSend, true);
  assert.equal(plan.students[0]?.payload?.CourseScore.StudentId, '123456789012');
});

test('اتباع با شناسه یکتای ۸رقمی به‌عنوان StudentId می‌رود', () => {
  const plan = buildSidaGradeExportPlan({
    policy,
    classInfo: classInfo(),
    students: [student({ nationalId: '94244592' })],
  });
  assert.equal(plan.canSend, true);
  assert.equal(plan.students[0]?.payload?.CourseScore.StudentId, '94244592');
});

test('شناسه بلندتر از ۱۲ رقم مانع ارسال است', () => {
  const plan = buildSidaGradeExportPlan({
    policy,
    classInfo: classInfo(),
    students: [student({ nationalId: '1234567890123' })],
  });
  assert.equal(plan.canSend, false);
  assert.equal(plan.students[0]?.payload, null);
  assert.equal(plan.students[0]?.issues.some((item) => item.code === 'STUDENT_ID'), true);
});

test('نمره آماده با Absence4 یک و کد درس رشته می‌رود', () => {
  const plan = buildSidaGradeExportPlan({
    policy,
    classInfo: classInfo(),
    students: [student()],
  });
  assert.equal(plan.canSend, true);
  const payload = plan.students[0]?.payload;
  assert.ok(payload);
  assert.equal(payload.TimeYearTypeId, '1404');
  assert.equal(payload.TimeDoreTypeId, '1');
  assert.equal(payload.StateId, '23');
  assert.equal(payload.CourseScore.CourseId, '68819');
  assert.equal(payload.CourseScore.GroupTypeId, '1');
  assert.equal(payload.CourseScore.GradeTypeId, '12');
  assert.equal(payload.CourseScore.StudentId, '9990006016');
  assert.equal(payload.CourseScore.SchoolId, '46529408');
  assert.equal(payload.CourseScore.Nimeh2, '7.75');
  assert.equal(payload.CourseScore.Absence4, '1');
});

test('محدوده فقط یک کد هنرستان', () => {
  const listed: SidaGradeExportParams = {
    ...policy,
    schoolScope: 'listed',
    schoolLocalIds: ['46529408'],
  };
  assert.equal(sidaExportSchoolAllowed(listed, '46529408').ok, true);
  const denied = sidaExportSchoolAllowed(listed, '111');
  assert.equal(denied.ok, false);
  if (!denied.ok) assert.match(denied.message, /این هنرستان/);
  const plan = buildSidaGradeExportPlan({
    policy: { ...listed, schoolLocalIds: [] },
    classInfo: classInfo(),
    students: [student()],
  });
  assert.equal(plan.canSend, false);
  assert.equal(plan.classIssues.some((item) => item.code === 'SIDA_SCOPE'), true);
});

test('نمره ناقص نام هنرجو و معیار را می‌گوید و چیزی به سیدا نمی‌رود', () => {
  const plan = buildSidaGradeExportPlan({
    policy,
    classInfo: classInfo(),
    students: [
      student({
        grade: {
          supervisorTech: null,
          supervisorReport: 2,
          supervisorAttendance: null,
          workshopTech: null,
          workshopAttendance: 2,
          competencyAttained: true,
          finalScore: null,
        },
      }),
    ],
  });
  assert.equal(plan.canSend, false);
  const message = plan.students[0]?.issues.map((item) => item.message).join(' ');
  assert.match(message, /علی رضایی/);
  assert.match(message, /فعالیت تخصصی مربی/);
  assert.match(message, /حضور مربی/);
  assert.match(message, /فعالیت تخصصی کارگاه/);
  assert.equal(plan.students[0]?.payload, null);
});

test('عدم احراز با نمره صفر ارسال می‌شود', () => {
  const plan = buildSidaGradeExportPlan({
    policy,
    classInfo: classInfo(),
    students: [
      student({
        grade: {
          supervisorTech: null,
          supervisorReport: null,
          supervisorAttendance: null,
          workshopTech: null,
          workshopAttendance: null,
          competencyAttained: false,
          finalScore: 0,
        },
      }),
    ],
  });
  assert.equal(plan.canSend, true);
  assert.equal(plan.students[0]?.payload?.CourseScore.Nimeh2, '0');
  assert.equal(plan.zeroScoreStudents.length, 1);
});

test('نمره خارج از ربع سیدا مانع ارسال است', () => {
  const plan = buildSidaGradeExportPlan({
    policy,
    classInfo: classInfo(),
    students: [student({ grade: { ...student().grade, finalScore: 7.8 } })],
  });
  assert.equal(plan.canSend, false);
  assert.equal(plan.students[0]?.issues.some((item) => item.code === 'SCORE_QUARTER'), true);
});

test('کد درس خالی هنرجو و وضعیت غیرنهایی جدا گفته می‌شود', () => {
  const plan = buildSidaGradeExportPlan({
    policy,
    classInfo: classInfo({ workflowStatus: 'pending_manager_review' }),
    students: [student({ courseId: '' })],
  });
  assert.equal(plan.canSend, false);
  assert.equal(plan.students[0]?.issues.some((item) => item.code === 'COURSE_CODE_MISSING'), true);
  assert.equal(plan.classIssues.some((item) => item.code === 'NOT_FINALIZED'), true);
});

test('کلاس گروه‌رشته: هر هنرجو با کد درس رشتهٔ خودش می‌رود', () => {
  const plan = buildSidaGradeExportPlan({
    policy,
    classInfo: classInfo({ activeStudentCount: 2 }),
    students: [
      student(),
      student({
        studentUserId: 's2',
        studentName: 'رضا احمدی',
        nationalId: '0012345679',
        majorCode: '71310',
        courseId: '71319',
      }),
    ],
  });
  assert.equal(plan.canSend, true);
  assert.equal(plan.students[0]?.payload?.CourseScore.CourseId, '68819');
  assert.equal(plan.students[1]?.payload?.CourseScore.CourseId, '71319');
});

test('رشتهٔ هنرجو نامعلوم: با رشتهٔ مجوز کلاس جایگزین نمی‌شود و ارسال بسته است', () => {
  const plan = buildSidaGradeExportPlan({
    policy,
    classInfo: classInfo(),
    students: [student({ majorCode: '', courseId: '' })],
  });
  assert.equal(plan.canSend, false);
  assert.equal(plan.students[0]?.payload, null);
  const issue = plan.students[0]?.issues.find((item) => item.code === 'STUDENT_MAJOR_MISSING');
  assert.ok(issue);
  assert.equal(issue.message, 'رشتهٔ علی رضایی در پروفایل ثبت‌نام پیدا نشد.');
  assert.equal(/upro/i.test(issue.message), false);
});

test('formatSidaNimeh2 ربع‌ها را مثل سیدا می‌نویسد', () => {
  assert.equal(formatSidaNimeh2(7.75), '7.75');
  assert.equal(formatSidaNimeh2(12), '12');
  assert.equal(formatSidaNimeh2(10.5), '10.50');
});

test('آدرس مستقیم سیدا پیشوند nginx را برمی‌دارد', () => {
  assert.equal(
    resolveSidaUpstreamPath(
      '/services/sida/api/StudentInfo/GetScoresFromNewKaramozi',
      'http://192.168.100.20:88',
    ),
    '/api/StudentInfo/GetScoresFromNewKaramozi',
  );
});

test('مسیر ارسال تأیید سرور می‌خواهد و نمره را از بدنه کلاینت نمی‌خواند', () => {
  const route = readFileSync(new URL('../routes/classGrades.ts', import.meta.url), 'utf8');
  assert.match(route, /body\.confirm !== true/);
  assert.match(route, /assertModuleWriteAccess\(req, 'grades_management'\)/);
  const service = readFileSync(new URL('./sidaGradeExportService.ts', import.meta.url), 'utf8');
  assert.equal(service.includes('req.body'), false);
});

test('پاسخ سیدا برای هر هنرجو تفسیر می‌شود', () => {
  assert.equal(interpretSidaKaramoziHttp(200, '{"resultCode":0,"message":"ok"}').ok, true);
  const rejected = interpretSidaKaramoziHttp(200, '{"resultCode":4,"message":"دانش‌آموز یافت نشد"}');
  assert.equal(rejected.ok, false);
  if (!rejected.ok) {
    assert.equal(rejected.code, 'SIDA_REJECTED');
    assert.match(rejected.message, /یافت نشد/);
  }
  const http = interpretSidaKaramoziHttp(503, '');
  assert.equal(http.ok, false);
  if (!http.ok) assert.equal(http.code, 'SIDA_HTTP');
  const bad = interpretSidaKaramoziHttp(200, 'not-json');
  assert.equal(bad.ok, false);
  if (!bad.ok) assert.equal(bad.code, 'SIDA_BAD_RESPONSE');
});
