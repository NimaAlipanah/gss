import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCenterRelatedSurveyAggregatesByLocation,
  CENTER_RELATED_SURVEY_KEYS,
} from './courseSurveyContent.js';

test('buildCenterRelatedSurveyAggregatesByLocation — averages q2–q7 only, no PII fields', () => {
  const rows = [
    {
      location_registration_id: 'loc-a',
      location_org_name: 'مرکز الف',
      responses: [
        { key: 'q1', answer: '3_per_week' },
        { key: 'q2', answer: 'excellent' },
        { key: 'q3', answer: 'good' },
        { key: 'q4', answer: 'excellent' },
        { key: 'q5', answer: 'good' },
        { key: 'q6', answer: 'excellent' },
        { key: 'q7', answer: 'average' },
      ],
    },
    {
      location_registration_id: 'loc-a',
      location_org_name: 'مرکز الف',
      responses: [
        { key: 'q1', answer: '1_per_week' },
        { key: 'q2', answer: 'good' },
        { key: 'q3', answer: 'good' },
        { key: 'q4', answer: 'good' },
        { key: 'q5', answer: 'average' },
        { key: 'q6', answer: 'good' },
        { key: 'q7', answer: 'good' },
      ],
    },
  ];
  const out = buildCenterRelatedSurveyAggregatesByLocation(rows);
  assert.equal(out.length, 1);
  assert.equal(out[0]!.locationRegistrationId, 'loc-a');
  assert.equal(out[0]!.respondentCount, 2);
  assert.equal(out[0]!.locationOrgName, 'مرکز الف');
  for (const avg of out[0]!.averages) {
    assert.ok(CENTER_RELATED_SURVEY_KEYS.has(avg.key));
    assert.notEqual(avg.key, 'q1');
  }
  // q2: excellent(4)+good(3) => 3.5
  const q2 = out[0]!.averages.find((a) => a.key === 'q2');
  assert.equal(q2?.avg, 3.5);
  assert.ok(out[0]!.overallAvg > 0);
});

test('buildCenterRelatedSurveyAggregatesByLocation — empty rows => empty', () => {
  assert.deepEqual(buildCenterRelatedSurveyAggregatesByLocation([]), []);
});
