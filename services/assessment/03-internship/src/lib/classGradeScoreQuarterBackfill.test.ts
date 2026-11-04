import assert from 'node:assert/strict';
import test from 'node:test';
import {
  gradeRowNeedsScoreQuarterBackfill,
  isSidaQuarterScore,
  planGradeScoreQuarterFix,
  scoreNeedsQuarterBackfill,
} from './classGradeScoreQuarterBackfill.js';

test('isSidaQuarterScore accepts lattice only', () => {
  assert.equal(isSidaQuarterScore(12), true);
  assert.equal(isSidaQuarterScore(12.25), true);
  assert.equal(isSidaQuarterScore(12.5), true);
  assert.equal(isSidaQuarterScore(12.75), true);
  assert.equal(isSidaQuarterScore(17.83), false);
  assert.equal(isSidaQuarterScore(11.67), false);
  assert.equal(isSidaQuarterScore(13.33), false);
  assert.equal(scoreNeedsQuarterBackfill(null), false);
  assert.equal(scoreNeedsQuarterBackfill(17.83), true);
});

test('plan rounds stored continuous when criteria incomplete', () => {
  const plan = planGradeScoreQuarterFix({
    id: 'g1',
    continuousScore: 11.8,
    finalScore: 11.8,
    passStatus: 'fail',
    competencyAttained: true,
  });
  assert.ok(plan);
  assert.equal(plan!.source, 'round_stored');
  assert.equal(plan!.after.continuousScore, 12);
  assert.equal(plan!.after.finalScore, 12);
  assert.equal(plan!.after.passStatus, 'pass');
  assert.equal(plan!.passFlippedToPass, true);
});

test('plan recomputes from complete criteria', () => {
  const plan = planGradeScoreQuarterFix({
    id: 'g2',
    supervisorTech: 3,
    supervisorReport: 3,
    supervisorAttendance: 2,
    workshopTech: 3,
    workshopAttendance: 2,
    competencyAttained: true,
    continuousScore: 17.5,
    finalScore: 17.83,
    passStatus: 'pass',
  });
  assert.ok(plan);
  assert.equal(plan!.source, 'recompute');
  // (3+3+2)*5/3 = 13.33; (3+2)*5/6 = 4.17; sum 17.5 → already quarter
  assert.equal(plan!.after.continuousScore, 17.5);
  assert.equal(plan!.after.finalScore, 17.5);
  assert.equal(plan!.after.passStatus, 'pass');
});

test('competency false keeps final 0 after continuous round', () => {
  const plan = planGradeScoreQuarterFix({
    id: 'g3',
    continuousScore: 16.67,
    finalScore: 16.67,
    passStatus: 'fail',
    competencyAttained: false,
  });
  assert.ok(plan);
  assert.equal(plan!.after.continuousScore, 16.75);
  assert.equal(plan!.after.finalScore, 0);
  assert.equal(plan!.after.passStatus, 'fail');
  assert.equal(plan!.passFlippedToPass, false);
});

test('already clean row needs no plan', () => {
  assert.equal(
    gradeRowNeedsScoreQuarterBackfill({
      id: 'g4',
      supervisorTech: 3,
      supervisorReport: 3,
      supervisorAttendance: 3,
      workshopTech: 3,
      workshopAttendance: 3,
      competencyAttained: true,
      continuousScore: 20,
      finalScore: 20,
      passStatus: 'pass',
    }),
    false,
  );
  assert.equal(
    planGradeScoreQuarterFix({
      id: 'g4',
      supervisorTech: 3,
      supervisorReport: 3,
      supervisorAttendance: 3,
      workshopTech: 3,
      workshopAttendance: 3,
      competencyAttained: true,
      continuousScore: 20,
      finalScore: 20,
      passStatus: 'pass',
    }),
    null,
  );
});
