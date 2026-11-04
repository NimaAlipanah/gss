import assert from 'node:assert/strict';
import test from 'node:test';
import {
  academicYearMatchValues,
  buildSchoolMajorProgressQuery,
  countEligibleStudentsByMajor,
  gradeLabelFa,
  locationScopeLabelFa,
  mergeSchoolMajorMetrics,
  periodTypeLabelFa,
  schoolGenderLabelFa,
  schoolMajorDataPrefix,
} from './hqSchoolMajorProgress.js';

const SCHOOL = 'IR2O2O8OhO3w';

test('حالت A: دو رشتهٔ یک مدرسه متریک همدیگر را جمع نمی‌کنند', () => {
  const rows = mergeSchoolMajorMetrics(
    [
      { schoolPath: SCHOOL, majorId: '68810', grade: '11', students: 20 },
      { schoolPath: SCHOOL, majorId: '71310', grade: '11', students: 10 },
    ],
    [
      {
        schoolPath: SCHOOL,
        majorId: '68810',
        grade: '11',
        internshipStudents: 18,
        placed: 15,
        permitted: 10,
        classified: 12,
        gradesRecorded: 9,
      },
      {
        schoolPath: SCHOOL,
        majorId: '71310',
        grade: '11',
        internshipStudents: 9,
        placed: 8,
        permitted: 5,
        classified: 6,
        gradesRecorded: 4,
      },
    ],
    new Set([SCHOOL]),
    new Set(),
  );

  assert.equal(rows.length, 2);
  const computer = rows.find((row) => row.majorId === '68810');
  const accounting = rows.find((row) => row.majorId === '71310');
  assert.ok(computer);
  assert.ok(accounting);
  assert.equal(computer.students, 20);
  assert.equal(computer.placed, 15);
  assert.equal(computer.permitted, 10);
  assert.equal(computer.studentsSource, 'roster');
  assert.equal(accounting.students, 10);
  assert.equal(accounting.placed, 8);
  assert.equal(accounting.permitted, 5);
  assert.equal(computer.placed + accounting.placed, 23);
  assert.notEqual(computer.students, 30);
});

test('رشته بدون پیشرفت در فهرست می‌ماند و رشتهٔ مهمان بدون فهرست از کارورزی شمرده می‌شود', () => {
  const rows = mergeSchoolMajorMetrics(
    [{ schoolPath: SCHOOL, majorId: '68810', grade: '11', students: 20 }],
    [
      {
        schoolPath: 'IR2O2O9OxOabc',
        majorId: '68810',
        grade: '11',
        internshipStudents: 4,
        placed: 3,
        permitted: 1,
        classified: 2,
        gradesRecorded: 0,
      },
    ],
    new Set([SCHOOL]),
    new Set(),
  );
  const listed = rows.find((row) => row.schoolPath === SCHOOL);
  const guestSchool = rows.find((row) => row.schoolPath === 'IR2O2O9OxOabc');
  assert.equal(listed?.students, 20);
  assert.equal(listed?.placed, 0);
  assert.equal(listed?.studentsSource, 'roster');
  assert.equal(guestSchool?.students, 4);
  assert.equal(guestSchool?.placed, 3);
  assert.equal(guestSchool?.studentsSource, 'internship');
});

test('شمارش فهرست فقط پایه ۱۱ و ۱۲ فعال همان مدرسه و همان رشته است', () => {
  const profiles = [
    {
      prRandId: 's1',
      orPath: [SCHOOL],
      meta: { '1404': { status: 1, grade: [11], major: ['68810'] } },
    },
    {
      prRandId: 's1',
      orPath: [SCHOOL],
      meta: { '1404': { status: 1, grade: [11], major: ['68810'] } },
    },
    {
      prRandId: 's2',
      orPath: [SCHOOL],
      meta: { '1404': { status: 1, grade: [12], major: ['71310'] } },
    },
    {
      prRandId: 's3',
      orPath: [SCHOOL],
      meta: { '1404': { status: 1, grade: [10], major: ['68810'] } },
    },
    {
      prRandId: 's4',
      orPath: [SCHOOL],
      meta: { '1404': { status: 0, grade: [11], major: ['68810'] } },
    },
    {
      prRandId: 's5',
      orPath: ['IR2O2O9OxOabc'],
      meta: { '1404': { status: 1, grade: [11], major: ['68810'] } },
    },
  ];
  const counts = countEligibleStudentsByMajor(profiles, SCHOOL, '1404-1405', null, null);
  assert.equal(counts.get('68810|11')?.size, 1);
  assert.equal(counts.get('71310|12')?.size, 1);
  assert.equal(counts.has(''), false);

  const onlyEleven = countEligibleStudentsByMajor(profiles, SCHOOL, '1404-1405', '11', null);
  assert.equal(onlyEleven.get('68810|11')?.size, 1);
  assert.equal(onlyEleven.has('71310|12'), false);
});

test('کوئری پیشرفت بر مدرسه و رشته و پایه گروه‌بندی می‌شود و هر دو شکل سال تحصیلی را می‌بندد', () => {
  const built = buildSchoolMajorProgressQuery({
    academicYear: '1404-1405',
    territoryOrgPrefix: 'IR2O2O8',
    grade: '11',
    periodType: 'during_year',
    locationScope: 'outside_school',
    majorId: '68810',
    studentGender: null,
  });
  assert.match(built.sql, /GROUP BY school_path, major_id, grade_key/);
  assert.match(built.sql, /oc\.classification_complete/);
  assert.match(built.sql, /lr\.form_data->>'major'/);
  assert.match(built.sql, /oc\.major/);
  assert.equal(built.params[0], '1404-1405');
  assert.equal(built.params[1], '1404');
  assert.equal(built.params[2], 'IR2O2O8');
  assert.ok(built.params.includes('11'));
  assert.ok(built.params.includes('68810'));
  assert.ok(built.params.includes('during_year'));
  assert.ok(built.params.includes('DURING_YEAR'));
  const years = academicYearMatchValues('1404');
  assert.equal(years.stem, '1404');
  assert.equal(years.full, '1404-1405');
});

test('کارشناس منطقه با استان والد به کل استان باز نمی‌شود', () => {
  assert.equal(
    schoolMajorDataPrefix('IR2O2O8Oh', 'IR2O2O8', '', ''),
    'IR2O2O8Oh',
  );
  assert.equal(
    schoolMajorDataPrefix('IR2O2O8Oh', 'IR2O2O8', 'IR2O2O8Oh', 'IR2O2O8OhO3w'),
    'IR2O2O8OhO3w',
  );
  assert.equal(schoolMajorDataPrefix('IR2O2O8', '', '', ''), 'IR2O2O8');
  assert.equal(schoolMajorDataPrefix(null, 'IR2O2O8', '', ''), 'IR2O2O8');
  assert.equal(schoolMajorDataPrefix(null, '', '', ''), null);
  assert.equal(schoolMajorDataPrefix('IR2O2O8', 'IR2O2O80', '', ''), 'IR2O2O8');
});

test('برچسب جنسیت مدرسه', () => {
  assert.equal(schoolGenderLabelFa('male'), 'پسرانه');
  assert.equal(schoolGenderLabelFa('female'), 'دخترانه');
  assert.equal(schoolGenderLabelFa('both'), 'مختلط');
  assert.equal(schoolGenderLabelFa(null), '');
});

test('فیلتر جنسیت روی ثبت محل و کلاس اعمال می‌شود و کلاس‌بندی فقط کلاس تکمیل‌شده است', () => {
  const built = buildSchoolMajorProgressQuery({
    academicYear: '1404-1405',
    territoryOrgPrefix: 'IR2O2O8',
    grade: null,
    periodType: null,
    locationScope: null,
    majorId: null,
    studentGender: 'female',
  });
  assert.match(built.sql, /oc\.classification_complete/);
  assert.match(built.sql, /oc\.school_gender/);
  assert.match(built.sql, /prx\.form_data->>'studentGender'/);
  assert.ok(built.params.includes('female'));
  assert.ok(built.params.includes('FEMALE'));
  assert.doesNotMatch(built.sql, /FALSE, is_permitted, TRUE, FALSE/);
});

test('برچسب نوع دوره، محل و پایه', () => {
  assert.equal(periodTypeLabelFa('summer'), 'تابستان');
  assert.equal(periodTypeLabelFa('during_year'), 'ضمن سال');
  assert.equal(periodTypeLabelFa(null), 'همه');
  assert.equal(locationScopeLabelFa('inside_school'), 'داخل');
  assert.equal(locationScopeLabelFa('outside_school'), 'خارج');
  assert.equal(locationScopeLabelFa(''), 'همه');
  assert.equal(gradeLabelFa('11'), 'یازدهم');
  assert.equal(gradeLabelFa('12'), 'دوازدهم');
  assert.equal(gradeLabelFa(''), 'همه');
});
