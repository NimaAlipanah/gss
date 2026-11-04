import assert from 'node:assert/strict';
import test from 'node:test';
import { classStudentGradeToSnapshotLine, type ClassStudentGradeRow } from './classGradeRepo.js';

function gradeRow(overrides: Partial<ClassStudentGradeRow> = {}): ClassStudentGradeRow {
  return {
    id: 'g1',
    profile_id: 'p1',
    operational_class_id: 'c1',
    student_user_id: 'stu-1',
    student_name: 'علی',
    supervisor_tech: 3,
    supervisor_report: 2,
    supervisor_attendance: 1,
    workshop_tech: 3,
    workshop_attendance: 2,
    competency_attained: true,
    supervisor_score: 12,
    workshop_score: 4,
    continuous_score: 16,
    final_score: 16,
    pass_status: 'pass',
    target_synced_at: null,
    student_national_id: '9990006016',
    sida_school_local_id: '46529408',
    ...overrides,
  };
}

test('classStudentGradeToSnapshotLine — کد ملی و SchoolId سیدا در JSON اسنپ‌شات', () => {
  const line = classStudentGradeToSnapshotLine(gradeRow());
  assert.equal(line.studentUserId, 'stu-1');
  assert.equal(line.studentNationalId, '9990006016');
  assert.equal(line.sidaSchoolLocalId, '46529408');
  assert.equal(line.finalScore, 16);
});

test('classStudentGradeToSnapshotLine — فیلد خالی مهمان مبدأ را خالی می‌گذارد نه حذف', () => {
  const line = classStudentGradeToSnapshotLine(
    gradeRow({ student_national_id: '', sida_school_local_id: undefined }),
  );
  assert.equal(line.studentNationalId, '');
  assert.equal(line.sidaSchoolLocalId, '');
  assert.ok('sidaSchoolLocalId' in line);
  assert.ok('studentNationalId' in line);
});
