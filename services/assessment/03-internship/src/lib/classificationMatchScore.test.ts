import assert from 'node:assert/strict';
import test from 'node:test';
import { computeClassificationMatchScore } from './classificationMatchScore.js';

test('computeClassificationMatchScore — full match = 100', () => {
  const score = computeClassificationMatchScore({
    majorGroupOk: true,
    majorOk: true,
    gradeOk: true,
  });
  assert.equal(score.matchScore, 100);
  assert.deepEqual(score.matchBreakdown, { majorGroup: 40, major: 40, grade: 20 });
});

test('computeClassificationMatchScore — grade soft (no grade points)', () => {
  const score = computeClassificationMatchScore({
    majorGroupOk: true,
    majorOk: true,
    gradeOk: false,
  });
  assert.equal(score.matchScore, 80);
});

test('computeClassificationMatchScore — only group', () => {
  const score = computeClassificationMatchScore({
    majorGroupOk: true,
    majorOk: false,
    gradeOk: false,
  });
  assert.equal(score.matchScore, 40);
});
