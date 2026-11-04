import assert from 'node:assert/strict';
import test from 'node:test';
import {
  aggregateCourseSurveyAverages,
  buildCourseSurveyResponses,
  buildCourseSurveyStaffAnalytics,
  COURSE_SURVEY_QUESTIONS,
  extractAnswersMapFromBody,
  getCourseSurveyContentSnapshot,
  sanitizeCourseSurveyAnswers,
  sanitizeCourseSurveySubmitBody,
} from '../lib/courseSurveyContent.js';

function validAnswers(): Record<string, string> {
  return {
    q1: '2_per_week',
    q2: 'good',
    q3: 'excellent',
    q4: 'average',
    q5: 'good',
    q6: 'poor',
    q7: 'good',
  };
}

test('sanitize answers — accepts full valid map', () => {
  const r = sanitizeCourseSurveyAnswers(validAnswers());
  assert.equal(r.ok, true);
  if (r.ok) assert.equal(r.answers.q1, '2_per_week');
});

test('sanitize answers — rejects missing question', () => {
  const partial = { ...validAnswers() };
  delete partial.q3;
  const r = sanitizeCourseSurveyAnswers(partial);
  assert.equal(r.ok, false);
});

test('sanitize answers — rejects value outside options', () => {
  const bad = { ...validAnswers(), q2: 'forged_excellent' };
  const r = sanitizeCourseSurveyAnswers(bad);
  assert.equal(r.ok, false);
});

test('extractAnswersMapFromBody — prefers answers over questions', () => {
  const map = extractAnswersMapFromBody({
    answers: { q1: 'a' },
    questions: { q1: 'b' },
  });
  assert.equal(map.q1, 'a');
});

test('extractAnswersMapFromBody — accepts merged responses array', () => {
  const map = extractAnswersMapFromBody({
    responses: [
      { key: 'q1', label: 'جعلی', options: [], answer: '2_per_week' },
      { key: 'q2', answer: 'good' },
    ],
  });
  assert.equal(map.q1, '2_per_week');
  assert.equal(map.q2, 'good');
});

test('buildCourseSurveyResponses — merges catalog + answers', () => {
  const responses = buildCourseSurveyResponses(validAnswers());
  assert.equal(responses.length, COURSE_SURVEY_QUESTIONS.length);
  assert.equal(responses[0]?.key, 'q1');
  assert.equal(responses[0]?.answer, '2_per_week');
  assert.equal(responses[0]?.options.length, 4);
  assert.equal(responses[1]?.answer, 'good');
});

test('submit sanitize — strips forged labels; builds server responses', () => {
  const clean = sanitizeCourseSurveySubmitBody({
    answers: validAnswers(),
    content: [{ key: 'q1', label: 'جعلی', options: [] }],
    responses: [{ key: 'q1', label: 'جعلی دیگر', options: [], answer: 'not_done' }],
    coursePermissionId: 'case-1:item-9',
    locationRegistrationId: '00000000-0000-4000-8000-000000000099',
    studentId: 'other-student',
    _bypass: true,
  });
  assert.equal(clean.answersOk, true);
  assert.ok(clean.responses);
  assert.equal(clean.responses![0]?.label, getCourseSurveyContentSnapshot()[0]?.label);
  assert.equal(clean.responses![0]?.answer, '2_per_week');
  assert.notEqual(clean.responses![0]?.label, 'جعلی');
  assert.equal(clean.ignoredClientPayload.studentId, 'other-student');
  assert.equal(clean.ignoredClientPayload.coursePermissionId, 'case-1:item-9');
});

test('submit sanitize — legacy questions field works', () => {
  const clean = sanitizeCourseSurveySubmitBody({ questions: validAnswers() });
  assert.equal(clean.answersOk, true);
  assert.equal(clean.answers?.q2, 'good');
  assert.equal(clean.responses?.find((r) => r.key === 'q2')?.answer, 'good');
});

test('aggregate averages — uses responses labels and answer scores', () => {
  const responsesA = buildCourseSurveyResponses(validAnswers());
  const responsesB = buildCourseSurveyResponses({
    ...validAnswers(),
    q2: 'excellent',
    q1: '3_per_week',
  });
  const summary = aggregateCourseSurveyAverages([
    { responses: responsesA },
    { responses: responsesB },
  ]);
  assert.equal(summary.respondentCount, 2);
  const q2 = summary.averages.find((a) => a.key === 'q2');
  assert.ok(q2);
  assert.equal(q2!.label, COURSE_SURVEY_QUESTIONS.find((q) => q.key === 'q2')!.label);
  // good=3, excellent=4 → avg 3.5
  assert.equal(q2!.avg, 3.5);
});

test('staff analytics — distributions and overallAvg', () => {
  const responsesA = buildCourseSurveyResponses(validAnswers());
  const responsesB = buildCourseSurveyResponses({
    ...validAnswers(),
    q2: 'excellent',
    q1: '3_per_week',
  });
  const analytics = buildCourseSurveyStaffAnalytics([
    {
      responses: responsesA,
      operational_class_id: 'c1',
      class_name: 'کلاس الف',
      location_registration_id: 'l1',
      location_org_name: 'کارگاه نمونه',
    },
    {
      responses: responsesB,
      operational_class_id: 'c1',
      class_name: 'کلاس الف',
      location_registration_id: 'l2',
      location_org_name: 'کارگاه دوم',
    },
  ]);
  assert.equal(analytics.respondentCount, 2);
  assert.ok(analytics.overallAvg > 0);
  const distQ2 = analytics.distributions.find((d) => d.key === 'q2');
  assert.ok(distQ2);
  const excellent = distQ2!.options.find((o) => o.value === 'excellent');
  const good = distQ2!.options.find((o) => o.value === 'good');
  assert.equal(excellent?.count, 1);
  assert.equal(good?.count, 1);
  assert.equal(analytics.byClass.length, 1);
  assert.equal(analytics.byClass[0]!.label, 'کلاس الف');
  assert.equal(analytics.byLocation.length, 2);
});
