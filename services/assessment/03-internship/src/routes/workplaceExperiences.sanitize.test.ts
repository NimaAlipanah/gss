import assert from 'node:assert/strict';
import test from 'node:test';
import {
  assertTransitionAllowed,
  canApplyReviewDecision,
  canOwnerWithdrawExperience,
  resolveReviewDecision,
  resolveStudentExperienceAction,
  sanitizeExperienceWriteBody,
  statusFromReviewDecision,
  statusFromStudentAction,
} from '../lib/workplaceExperienceStatusGuard.js';
import { mergeWorkplaceExperiencesPolicyFromDb } from '../lib/workplaceExperiencesPolicy.js';

test('create sanitize — strips client status bypass; action SUBMIT → pending_review', () => {
  const clean = sanitizeExperienceWriteBody({
    body: 'تجربه خوب بود',
    action: 'SUBMIT',
    status: 'approved',
    _bypass: true,
    rating: 5,
  });
  assert.equal(clean.status, 'pending_review');
  assert.equal(clean.ignoredClientStatus, 'approved');
  assert.equal(clean.rating, 5);
  assert.equal(clean.body, 'تجربه خوب بود');
});

test('create sanitize — action SAVE_DRAFT → draft (forged approved ignored)', () => {
  const clean = sanitizeExperienceWriteBody({
    body: 'پیش‌نویس',
    action: 'SAVE_DRAFT',
    status: 'approved',
  });
  assert.equal(clean.status, 'draft');
  assert.equal(clean.action, 'SAVE_DRAFT');
});

test('resolveStudentExperienceAction aliases', () => {
  assert.equal(resolveStudentExperienceAction({ action: 'SAVE' }), 'SAVE_DRAFT');
  assert.equal(resolveStudentExperienceAction({ decision: 'PUBLISH' }), 'SUBMIT');
});

test('statusFromStudentAction', () => {
  assert.equal(statusFromStudentAction('SAVE_DRAFT'), 'draft');
  assert.equal(statusFromStudentAction('SUBMIT'), 'pending_review');
  assert.equal(statusFromStudentAction('SUBMIT', 'course'), 'submitted');
  assert.equal(statusFromStudentAction('SAVE_DRAFT', 'course'), 'draft');
});

test('review decision — APPROVE/REJECT; forged status ignored by resolve', () => {
  assert.equal(resolveReviewDecision({ decision: 'APPROVE', status: 'draft' }), 'APPROVE');
  assert.equal(resolveReviewDecision({ action: 'REJECT' }), 'REJECT');
  assert.equal(resolveReviewDecision({ decision: 'HACK' }), null);
  assert.equal(statusFromReviewDecision('APPROVE'), 'approved');
  assert.equal(statusFromReviewDecision('REJECT'), 'rejected');
  // یادداشت مدیر در مدل نیست؛ decision فقط از decision/action resolve می‌شود
  assert.equal(
    resolveReviewDecision({ decision: 'APPROVE', reviewNote: 'hack', note: 'x', status: 'approved' }),
    'APPROVE',
  );
});

test('transition guard — draft→pending ok; pending→approved ok; draft→approved blocked', () => {
  assert.equal(assertTransitionAllowed({ fromStatus: 'draft', toStatus: 'pending_review' }).ok, true);
  assert.equal(assertTransitionAllowed({ fromStatus: 'pending_review', toStatus: 'approved' }).ok, true);
  assert.equal(assertTransitionAllowed({ fromStatus: 'draft', toStatus: 'approved' }).ok, false);
  assert.equal(
    assertTransitionAllowed({ fromStatus: 'draft', toStatus: 'submitted', kind: 'workplace' }).ok,
    false,
  );
  assert.equal(
    assertTransitionAllowed({ fromStatus: 'draft', toStatus: 'submitted', kind: 'course' }).ok,
    true,
  );
  assert.equal(
    assertTransitionAllowed({ fromStatus: 'draft', toStatus: 'pending_review', kind: 'course' }).ok,
    false,
  );
  assert.equal(
    assertTransitionAllowed({ fromStatus: 'submitted', toStatus: 'approved', kind: 'course' }).ok,
    false,
  );
});

test('transition guard — draft/pending/submitted → withdrawn ok; approved blocked', () => {
  assert.equal(assertTransitionAllowed({ fromStatus: 'draft', toStatus: 'withdrawn' }).ok, true);
  assert.equal(
    assertTransitionAllowed({ fromStatus: 'pending_review', toStatus: 'withdrawn', kind: 'workplace' }).ok,
    true,
  );
  assert.equal(
    assertTransitionAllowed({ fromStatus: 'submitted', toStatus: 'withdrawn', kind: 'course' }).ok,
    true,
  );
  assert.equal(assertTransitionAllowed({ fromStatus: 'approved', toStatus: 'withdrawn' }).ok, false);
  assert.equal(assertTransitionAllowed({ fromStatus: 'rejected', toStatus: 'withdrawn' }).ok, false);
});

test('transition guard — approved→rejected revoke ok', () => {
  assert.equal(assertTransitionAllowed({ fromStatus: 'approved', toStatus: 'rejected' }).ok, true);
});

test('canOwnerWithdrawExperience — draft, pending, submitted until seen', () => {
  assert.equal(canOwnerWithdrawExperience('draft'), true);
  assert.equal(canOwnerWithdrawExperience('pending_review'), true);
  assert.equal(canOwnerWithdrawExperience('submitted'), true);
  assert.equal(canOwnerWithdrawExperience('approved'), false);
  assert.equal(canOwnerWithdrawExperience('rejected'), false);
  assert.equal(canOwnerWithdrawExperience('withdrawn'), false);
});

test('canApplyReviewDecision — reject from approved (revoke)', () => {
  assert.equal(canApplyReviewDecision('approved', 'REJECT'), true);
  assert.equal(canApplyReviewDecision('approved', 'APPROVE'), false);
  assert.equal(canApplyReviewDecision('pending_review', 'REJECT'), true);
  assert.equal(canApplyReviewDecision('submitted', 'APPROVE'), false);
  assert.equal(canApplyReviewDecision('submitted', 'REJECT'), false);
});

test('course sanitize — client status and snapshot are ignored', () => {
  const clean = sanitizeExperienceWriteBody(
    {
      body: 'دوره مفید بود',
      action: 'SUBMIT',
      status: 'approved',
      ratingSubject: 'workplace',
      contextSnapshot: { schoolName: 'جعلی' },
      rating: 4,
    },
    'course',
  );
  assert.equal(clean.status, 'submitted');
  assert.equal(clean.ignoredClientStatus, 'approved');
  assert.equal(clean.ignoredRatingSubject, 'workplace');
  assert.deepEqual(clean.ignoredContext, { schoolName: 'جعلی' });
  assert.equal(clean.rating, 4);
});

test('policy defaults — schoolManager and expert review stages on; eligibility caps', () => {
  const p = mergeWorkplaceExperiencesPolicyFromDb({});
  assert.equal(p.reviewStages.schoolManager.enabled, true);
  assert.equal(p.reviewStages.regionReview.enabled, true);
  assert.equal(p.reviewStages.provinceReview.enabled, true);
  assert.equal(p.reviewStages.hqReview.enabled, true);
  assert.equal(p.eligibility.requireApprovedLocation, true);
  assert.equal(p.eligibility.maxActivePerStudent, 5);
  assert.equal(p.displayLevels.student, true);
});

test('policy merge — displayLevels and eligibility overrides', () => {
  const p = mergeWorkplaceExperiencesPolicyFromDb({
    displayLevels: { student: false, hq: true },
    eligibility: { maxActivePerStudent: 3, requireApprovedLocation: false },
    reviewStages: { regionReview: { enabled: false } },
  });
  assert.equal(p.displayLevels.student, false);
  assert.equal(p.displayLevels.manager, true);
  assert.equal(p.eligibility.maxActivePerStudent, 3);
  assert.equal(p.eligibility.requireApprovedLocation, false);
  assert.equal(p.reviewStages.regionReview.enabled, false);
  assert.equal(p.reviewStages.provinceReview.enabled, true);
});
