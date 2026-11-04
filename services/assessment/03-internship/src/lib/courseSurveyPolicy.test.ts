import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_COURSE_SURVEY_POLICY,
  evaluateCourseSurveyPolicyAvailability,
  mergeCourseSurveyPolicyFromDb,
} from './courseSurveyPolicy.js';

test('mergeCourseSurveyPolicyFromDb — defaults when empty', () => {
  const p = mergeCourseSurveyPolicyFromDb(null);
  assert.equal(p.enabled, true);
  assert.equal(p.form.titleFa, DEFAULT_COURSE_SURVEY_POLICY.form.titleFa);
});

test('mergeCourseSurveyPolicyFromDb — patches form and availability', () => {
  const p = mergeCourseSurveyPolicyFromDb({
    enabled: false,
    availability: { useWindow: true, startAt: '2026-01-01T00:00:00.000Z', endAt: '2026-12-31T00:00:00.000Z' },
    form: { titleFa: 'عنوان سفارشی' },
  });
  assert.equal(p.enabled, false);
  assert.equal(p.form.titleFa, 'عنوان سفارشی');
  assert.equal(p.availability.useWindow, true);
});

test('evaluateCourseSurveyPolicyAvailability — disabled', () => {
  const p = mergeCourseSurveyPolicyFromDb({ enabled: false });
  const r = evaluateCourseSurveyPolicyAvailability(p);
  assert.equal(r.ok, false);
  if (!r.ok) assert.equal(r.code, 'disabled');
});
