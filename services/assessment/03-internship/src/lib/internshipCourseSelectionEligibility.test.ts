import assert from 'node:assert/strict';
import test from 'node:test';
import {
  hasPassingInternshipCourseScore,
  INTERNSHIP_COURSE_PASSING_SCORE_MIN,
  isGrade12Student,
  resolvePreviousAcademicYearId,
} from './internshipCourseSelectionEligibility.js';
import { PRIOR_INTERNSHIP_COURSE_SELECTION_MESSAGE_FA } from './classificationEligibilityRules.js';
import type { SavabeghCourseScoreDto } from './savabeghCourseScoresClient.js';

test('resolvePreviousAcademicYearId — 1404-1405 → 1403', () => {
  assert.equal(resolvePreviousAcademicYearId('1404-1405'), 1403);
  assert.equal(resolvePreviousAcademicYearId('1404'), 1403);
});

test('isGrade12Student', () => {
  assert.equal(isGrade12Student(12), true);
  assert.equal(isGrade12Student('12'), true);
  assert.equal(isGrade12Student(11), false);
});

test('hasPassingInternshipCourseScore — score 12 passes', () => {
  const scores: SavabeghCourseScoreDto[] = [
    { courseCode: '68819', majorCode: '68810', gradeTypeId: 11, score: 12, timeYear: '1403', absence: 1 },
  ];
  assert.equal(hasPassingInternshipCourseScore(scores, '68819', '68810'), true);
});

test('hasPassingInternshipCourseScore — score 11 does not pass', () => {
  const scores: SavabeghCourseScoreDto[] = [
    { courseCode: '68819', majorCode: '68810', gradeTypeId: 11, score: 11, timeYear: '1403', absence: 1 },
  ];
  assert.equal(hasPassingInternshipCourseScore(scores, '68819', '68810'), false);
});

test('hasPassingInternshipCourseScore — unjustified absence blocks', () => {
  const scores: SavabeghCourseScoreDto[] = [
    { courseCode: '68819', majorCode: '68810', gradeTypeId: 11, score: 18, timeYear: '1403', absence: 0 },
  ];
  assert.equal(hasPassingInternshipCourseScore(scores, '68819', '68810'), false);
});

test('hasPassingInternshipCourseScore — wrong course ignored', () => {
  const scores: SavabeghCourseScoreDto[] = [
    { courseCode: '71319', majorCode: '71310', gradeTypeId: 11, score: 20, timeYear: '1403', absence: 1 },
  ];
  assert.equal(hasPassingInternshipCourseScore(scores, '68819', '68810'), false);
});

test('passing threshold constant', () => {
  assert.equal(INTERNSHIP_COURSE_PASSING_SCORE_MIN, 12);
  assert.equal(PRIOR_INTERNSHIP_COURSE_SELECTION_MESSAGE_FA, 'انتخاب واحد ندارند');
});
