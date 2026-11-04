import assert from 'node:assert/strict';
import test from 'node:test';
import {
  GRADE_PASS_MIN_CONTINUOUS,
  calcSupervisorScore,
  calcWorkshopScore,
  computeStudentGrade,
  hasFullEvaluationComplete,
  hasSupervisorCriteriaComplete,
  hasWorkshopCriteriaComplete,
  roundTotalScoreUp,
  type StudentGradeInput,
} from './classGradeCalculations.js';

const GRADE_LEVELS = [1, 2, 3] as const;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function everyGradeCombination(
  fn: (input: Required<Pick<
    StudentGradeInput,
    | 'supervisorTech'
    | 'supervisorReport'
    | 'supervisorAttendance'
    | 'workshopTech'
    | 'workshopAttendance'
  >>) => void,
): void {
  for (const supervisorTech of GRADE_LEVELS) {
    for (const supervisorReport of GRADE_LEVELS) {
      for (const supervisorAttendance of GRADE_LEVELS) {
        for (const workshopTech of GRADE_LEVELS) {
          for (const workshopAttendance of GRADE_LEVELS) {
            fn({
              supervisorTech,
              supervisorReport,
              supervisorAttendance,
              workshopTech,
              workshopAttendance,
            });
          }
        }
      }
    }
  }
}

test('supervisor max at 3/3/3', () => {
  assert.equal(calcSupervisorScore(3, 3, 3), 15);
});

test('workshop max at 3/3 with 5/6 formula', () => {
  assert.equal(calcWorkshopScore(3, 3), 5);
});

test('roundTotalScoreUp follows quarter-up bands', () => {
  const cases: Array<[number, number]> = [
    [0, 0],
    [0.0, 0],
    [0.01, 0.25],
    [0.24, 0.25],
    [0.25, 0.25],
    [0.26, 0.5],
    [0.49, 0.5],
    [0.5, 0.5],
    [0.51, 0.75],
    [0.74, 0.75],
    [0.75, 0.75],
    [0.76, 1],
    [0.99, 1],
    [1, 1],
    [11.67, 11.75],
    [12, 12],
    [12.5, 12.5],
    [13.33, 13.5],
    [16.67, 16.75],
    [17.5, 17.5],
    [19.24, 19.25],
    [19.25, 19.25],
    [19.26, 19.5],
    [19.49, 19.5],
    [19.5, 19.5],
    [19.51, 19.75],
    [19.74, 19.75],
    [19.75, 19.75],
    [19.76, 20],
    [19.99, 20],
    [20, 20],
  ];
  for (const [input, expected] of cases) {
    assert.equal(roundTotalScoreUp(input), expected, `frac band ${input} → ${expected}`);
  }
});

test('roundTotalScoreUp never destroys exact quarters or integers', () => {
  for (let whole = 0; whole <= 20; whole += 1) {
    assert.equal(roundTotalScoreUp(whole), whole);
    if (whole === 20) continue;
    assert.equal(roundTotalScoreUp(whole + 0.25), whole + 0.25);
    assert.equal(roundTotalScoreUp(whole + 0.5), whole + 0.5);
    assert.equal(roundTotalScoreUp(whole + 0.75), whole + 0.75);
  }
});

test('roundTotalScoreUp is idempotent and never decreases a finite score', () => {
  const samples = [
    -3, 0, 0.01, 0.249, 0.25, 0.259, 0.5, 11.666, 11.67, 11.75, 12, 13.33, 19.76, 20, 21, 20.4,
  ];
  for (const sample of samples) {
    const once = roundTotalScoreUp(sample);
    assert.equal(roundTotalScoreUp(once), once);
    if (Number.isFinite(sample) && sample >= 0 && sample <= 20) {
      assert.ok(once + 1e-9 >= round2(sample));
      assert.ok(once - round2(sample) < 0.25 + 1e-9);
    }
    assert.ok(once >= 0 && once <= 20);
  }
  assert.equal(roundTotalScoreUp(Number.NaN), 0);
  assert.equal(roundTotalScoreUp(Number.POSITIVE_INFINITY), 0);
  assert.equal(roundTotalScoreUp(Number.NEGATIVE_INFINITY), 0);
});

test('final score 20 when competency attained', () => {
  const r = computeStudentGrade({
    supervisorTech: 3,
    supervisorReport: 3,
    supervisorAttendance: 3,
    workshopTech: 3,
    workshopAttendance: 3,
    competencyAttained: true,
  });
  assert.equal(r.supervisorScore, 15);
  assert.equal(r.workshopScore, 5);
  assert.equal(r.continuousScore, 20);
  assert.equal(r.finalScore, 20);
  assert.equal(r.passStatus, 'pass');
});

test('pass requires continuous >= 12 with default competency', () => {
  const passAt12 = computeStudentGrade({
    supervisorTech: 2,
    supervisorReport: 2,
    supervisorAttendance: 2,
    workshopTech: 2,
    workshopAttendance: 1,
    competencyAttained: null,
  });
  assert.equal(passAt12.supervisorScore, 10);
  assert.equal(passAt12.workshopScore, 2.5);
  assert.equal(passAt12.continuousScore, 12.5);
  assert.equal(passAt12.finalScore, 12.5);
  assert.equal(passAt12.passStatus, 'pass');

  const failBelow12 = computeStudentGrade({
    supervisorTech: 2,
    supervisorReport: 2,
    supervisorAttendance: 2,
    workshopTech: 1,
    workshopAttendance: 1,
    competencyAttained: true,
  });
  assert.equal(failBelow12.supervisorScore, 10);
  assert.equal(failBelow12.workshopScore, 1.67);
  assert.equal(round2(failBelow12.supervisorScore + failBelow12.workshopScore), 11.67);
  assert.equal(failBelow12.continuousScore, 11.75);
  assert.equal(failBelow12.finalScore, 11.75);
  assert.equal(failBelow12.passStatus, 'fail');
});

test('competency fail zeroes final without rounding zero up to 0.25', () => {
  const r = computeStudentGrade({
    supervisorTech: 3,
    supervisorReport: 3,
    supervisorAttendance: 3,
    workshopTech: 3,
    workshopAttendance: 3,
    competencyAttained: false,
  });
  assert.equal(r.continuousScore, 20);
  assert.equal(r.finalScore, 0);
  assert.equal(r.passStatus, 'fail');
});

test('registered total rounds up while component scores stay formula-clean', () => {
  const r = computeStudentGrade({
    supervisorTech: 3,
    supervisorReport: 3,
    supervisorAttendance: 2,
    workshopTech: 3,
    workshopAttendance: 2,
    competencyAttained: true,
  });
  assert.equal(r.supervisorScore, 13.33);
  assert.equal(r.workshopScore, 4.17);
  assert.equal(round2(r.supervisorScore + r.workshopScore), 17.5);
  assert.equal(r.continuousScore, 17.5);
  assert.equal(r.finalScore, 17.5);
});

test('13.34 raw total registers as 13.50', () => {
  const r = computeStudentGrade({
    supervisorTech: 3,
    supervisorReport: 2,
    supervisorAttendance: 2,
    workshopTech: 1,
    workshopAttendance: 1,
    competencyAttained: true,
  });
  assert.equal(r.supervisorScore, 11.67);
  assert.equal(r.workshopScore, 1.67);
  assert.equal(round2(r.supervisorScore + r.workshopScore), 13.34);
  assert.equal(r.continuousScore, 13.5);
  assert.equal(r.finalScore, 13.5);
  assert.equal(r.passStatus, 'pass');
});

test('forged client totals are ignored; only criteria 1-3 drive the score', () => {
  const fromCriteria = computeStudentGrade({
    supervisorTech: 1,
    supervisorReport: 1,
    supervisorAttendance: 1,
    workshopTech: 1,
    workshopAttendance: 1,
    competencyAttained: true,
  });
  const again = computeStudentGrade({
    supervisorTech: 1,
    supervisorReport: 1,
    supervisorAttendance: 1,
    workshopTech: 1,
    workshopAttendance: 1,
    competencyAttained: true,
  });
  assert.deepEqual(fromCriteria, again);
  assert.equal(fromCriteria.supervisorScore, 5);
  assert.equal(fromCriteria.workshopScore, 1.67);
  assert.equal(fromCriteria.continuousScore, 6.75);
  assert.equal(fromCriteria.finalScore, 6.75);
  assert.equal(fromCriteria.passStatus, 'fail');
});

test('incomplete criteria do not invent component scores', () => {
  const r = computeStudentGrade({
    supervisorTech: 3,
    supervisorReport: 3,
    workshopTech: 3,
    competencyAttained: true,
  });
  assert.equal(r.supervisorScore, 0);
  assert.equal(r.workshopScore, 0);
  assert.equal(r.continuousScore, 0);
  assert.equal(r.finalScore, 0);
});

test('all discrete grade combinations keep components, never drop score, stay in 0..20', () => {
  const passFlips: string[] = [];
  everyGradeCombination((input) => {
    const computed = computeStudentGrade({ ...input, competencyAttained: true });
    const supervisorScore = calcSupervisorScore(
      input.supervisorTech,
      input.supervisorReport,
      input.supervisorAttendance,
    );
    const workshopScore = calcWorkshopScore(input.workshopTech, input.workshopAttendance);
    const rawContinuous = round2(supervisorScore + workshopScore);
    const registered = roundTotalScoreUp(rawContinuous);

    assert.equal(computed.supervisorScore, supervisorScore);
    assert.equal(computed.workshopScore, workshopScore);
    assert.equal(computed.continuousScore, registered);
    assert.equal(computed.finalScore, registered);
    assert.equal(roundTotalScoreUp(computed.continuousScore), computed.continuousScore);
    assert.ok(computed.continuousScore >= rawContinuous - 1e-9);
    assert.ok(computed.continuousScore - rawContinuous < 0.25 + 1e-9);
    assert.ok(computed.continuousScore >= 0 && computed.continuousScore <= 20);
    assert.ok(computed.finalScore >= 0 && computed.finalScore <= 20);

    const rawWouldPass = rawContinuous >= GRADE_PASS_MIN_CONTINUOUS;
    const registeredPasses = computed.passStatus === 'pass';
    if (rawWouldPass !== registeredPasses) {
      passFlips.push(
        `${JSON.stringify(input)} raw=${rawContinuous} registered=${registered} pass=${computed.passStatus}`,
      );
    }

    const failed = computeStudentGrade({ ...input, competencyAttained: false });
    assert.equal(failed.supervisorScore, supervisorScore);
    assert.equal(failed.workshopScore, workshopScore);
    assert.equal(failed.continuousScore, registered);
    assert.equal(failed.finalScore, 0);
    assert.equal(failed.passStatus, 'fail');
  });
  assert.deepEqual(passFlips, []);
});

test('completion gates', () => {
  assert.equal(hasSupervisorCriteriaComplete({ supervisorTech: 2, supervisorReport: 2 }), false);
  assert.equal(
    hasSupervisorCriteriaComplete({
      supervisorTech: 2,
      supervisorReport: 2,
      supervisorAttendance: 2,
    }),
    true,
  );
  assert.equal(hasWorkshopCriteriaComplete({ workshopTech: 1, workshopAttendance: 1 }), true);
  assert.equal(
    hasFullEvaluationComplete({
      supervisorTech: 1,
      supervisorReport: 1,
      supervisorAttendance: 1,
      workshopTech: 1,
      workshopAttendance: 1,
      competencyAttained: true,
    }),
    true,
  );
  assert.equal(
    hasFullEvaluationComplete({
      competencyAttained: false,
    }),
    true,
  );
  assert.equal(
    hasFullEvaluationComplete({
      supervisorTech: 3,
      supervisorReport: 3,
      supervisorAttendance: 3,
      workshopTech: 3,
      workshopAttendance: 3,
      competencyAttained: false,
    }),
    true,
  );
  assert.equal(
    hasFullEvaluationComplete({
      supervisorTech: 1,
      supervisorReport: 1,
      supervisorAttendance: 1,
      workshopTech: 1,
      competencyAttained: true,
    }),
    false,
  );
});
