import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateIssuePermitEligibility } from './flowCallbackIssuePermit.js';

const baseApproved = {
  status: 'IN_PROGRESS',
  course_route: 'full',
  region_decision: 'approve',
  province_decision: 'approve',
  hq_decision: 'approve',
  tracking_code: null,
};

test('evaluateIssuePermitEligibility — full route with all approvals allows issue', () => {
  const out = evaluateIssuePermitEligibility(baseApproved);
  assert.equal(out.ok, true);
  if (out.ok) assert.equal(out.idempotent, false);
});

test('evaluateIssuePermitEligibility — no_hq route needs province only', () => {
  const out = evaluateIssuePermitEligibility({
    ...baseApproved,
    course_route: 'no_hq',
    hq_decision: null,
  });
  assert.equal(out.ok, true);
});

test('evaluateIssuePermitEligibility — bypass without region approval blocked', () => {
  const out = evaluateIssuePermitEligibility({
    ...baseApproved,
    region_decision: null,
  });
  assert.equal(out.ok, false);
});

test('evaluateIssuePermitEligibility — bypass without hq on full route blocked', () => {
  const out = evaluateIssuePermitEligibility({
    ...baseApproved,
    hq_decision: 'reject',
  });
  assert.equal(out.ok, false);
});

test('evaluateIssuePermitEligibility — no_permit route auto-issues without expert chain', () => {
  const out = evaluateIssuePermitEligibility({
    status: 'IN_PROGRESS',
    course_route: 'no_permit',
    region_decision: null,
    province_decision: null,
    hq_decision: null,
    tracking_code: null,
  });
  assert.equal(out.ok, true);
  if (out.ok) assert.equal(out.idempotent, false);
});

test('evaluateIssuePermitEligibility — no_permit with existing tracking is idempotent', () => {
  const out = evaluateIssuePermitEligibility({
    status: 'NO_PERMIT_REQUIRED',
    course_route: 'no_permit',
    region_decision: null,
    province_decision: null,
    hq_decision: null,
    tracking_code: 'INT-1404-ABCD',
  });
  assert.equal(out.ok, true);
  if (out.ok) {
    assert.equal(out.idempotent, true);
    assert.equal(out.trackingCode, 'INT-1404-ABCD');
  }
});

test('evaluateIssuePermitEligibility — rejected status blocked', () => {
  const out = evaluateIssuePermitEligibility({
    ...baseApproved,
    status: 'REJECTED',
  });
  assert.equal(out.ok, false);
});

test('evaluateIssuePermitEligibility — no_permit + REVOKED blocked', () => {
  const out = evaluateIssuePermitEligibility({
    status: 'REVOKED',
    course_route: 'no_permit',
    region_decision: null,
    province_decision: null,
    hq_decision: null,
    tracking_code: null,
  });
  assert.equal(out.ok, false);
});

test('evaluateIssuePermitEligibility — no_permit + CANCELLED blocked', () => {
  const out = evaluateIssuePermitEligibility({
    status: 'CANCELLED',
    course_route: 'no_permit',
    region_decision: null,
    province_decision: null,
    hq_decision: null,
    tracking_code: 'INT-OLD',
  });
  assert.equal(out.ok, false);
});

test('evaluateIssuePermitEligibility — full route + REVOKED blocked', () => {
  const out = evaluateIssuePermitEligibility({
    ...baseApproved,
    status: 'REVOKED',
  });
  assert.equal(out.ok, false);
});

test('evaluateIssuePermitEligibility — already ISSUED is idempotent', () => {
  const out = evaluateIssuePermitEligibility({
    ...baseApproved,
    status: 'ISSUED',
    tracking_code: 'TRK-123',
  });
  assert.equal(out.ok, true);
  if (out.ok) {
    assert.equal(out.idempotent, true);
    assert.equal(out.trackingCode, 'TRK-123');
  }
});

test('evaluateIssuePermitEligibility — missing permit row blocked', () => {
  const out = evaluateIssuePermitEligibility(null);
  assert.equal(out.ok, false);
});
