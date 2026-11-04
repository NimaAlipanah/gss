import assert from 'node:assert/strict';
import test from 'node:test';
import {
  mergeWorkplaceExperiencesPolicyFromDb,
  validateWorkplaceExperiencesPolicy,
  evaluateWorkplaceExperiencesAvailability,
  evaluateStudentExperienceWithdraw,
  DEFAULT_WORKPLACE_EXPERIENCES_POLICY,
} from './workplaceExperiencesPolicy.js';

test('validateWorkplaceExperiencesPolicy — empty title throws', () => {
  const p = mergeWorkplaceExperiencesPolicyFromDb({
    form: { titleFa: '   ' },
  });
  // merge keeps default title when blank trimmed empty from mergeForm — force empty
  p.form.titleFa = '';
  assert.throws(() => validateWorkplaceExperiencesPolicy(p));
});

test('evaluateWorkplaceExperiencesAvailability — disabled', () => {
  const p = mergeWorkplaceExperiencesPolicyFromDb({ enabled: false });
  const r = evaluateWorkplaceExperiencesAvailability(p);
  assert.equal(r.ok, false);
  if (!r.ok) assert.equal(r.code, 'disabled');
});

test('default policy form title is Persian', () => {
  assert.match(DEFAULT_WORKPLACE_EXPERIENCES_POLICY.form.titleFa, /تجربه/);
});

test('studentWithdraw defaults — enabled until manager seen', () => {
  const p = mergeWorkplaceExperiencesPolicyFromDb({});
  assert.equal(p.studentWithdraw.enabled, true);
  assert.equal(p.studentWithdraw.until, 'before_manager_seen');
});

test('evaluateStudentExperienceWithdraw — draft ok; submitted until staff opens; seen pending cutoff', () => {
  const p = mergeWorkplaceExperiencesPolicyFromDb({});
  assert.equal(evaluateStudentExperienceWithdraw(p, { status: 'draft' }).ok, true);
  assert.equal(evaluateStudentExperienceWithdraw(p, { status: 'pending_review' }).ok, true);
  assert.equal(
    evaluateStudentExperienceWithdraw(p, { status: 'pending_review', managerSeenAt: '2026-10-05T10:00:00Z' }).ok,
    false,
  );
  assert.equal(evaluateStudentExperienceWithdraw(p, { status: 'submitted' }).ok, true);
  assert.equal(
    evaluateStudentExperienceWithdraw(p, { status: 'submitted', managerSeenAt: '2026-10-05T10:00:00Z' }).ok,
    false,
  );
  assert.equal(evaluateStudentExperienceWithdraw(p, { status: 'approved' }).ok, false);
  const untilDecision = mergeWorkplaceExperiencesPolicyFromDb({
    studentWithdraw: { until: 'before_review_decision' },
  });
  assert.equal(
    evaluateStudentExperienceWithdraw(untilDecision, {
      status: 'pending_review',
      managerSeenAt: '2026-10-05T10:00:00Z',
    }).ok,
    true,
  );
  const disabled = mergeWorkplaceExperiencesPolicyFromDb({
    studentWithdraw: { enabled: false },
  });
  const r = evaluateStudentExperienceWithdraw(disabled, { status: 'draft' });
  assert.equal(r.ok, false);
  if (!r.ok) assert.equal(r.code, 'disabled');
});
