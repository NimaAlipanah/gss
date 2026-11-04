import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { evaluateGuestEndGate } from './guestStudentEndGate.js';

describe('evaluateGuestEndGate', () => {
  const base = {
    membershipStatus: 'active' as const,
    actorOrgPath: 'IR2O2OaObOd',
    hostSchoolOrgPath: 'IR2O2OaObOd',
    hasFinalGradeOrCertificate: false,
  };

  it('allows host manager to remove an idle guest', () => {
    const r = evaluateGuestEndGate(base);
    assert.equal(r.ok, true);
  });

  it('rejects another school (IDOR)', () => {
    const r = evaluateGuestEndGate({
      ...base,
      actorOrgPath: 'IR2O2OaObOc',
    });
    assert.equal(r.ok, false);
    if (!r.ok) {
      assert.equal(r.reason, 'host_mismatch');
      assert.equal(r.status, 403);
    }
  });

  it('rejects a second end (already ended)', () => {
    const r = evaluateGuestEndGate({
      ...base,
      membershipStatus: 'ended',
    });
    assert.equal(r.ok, false);
    if (!r.ok) {
      assert.equal(r.reason, 'already_ended');
      assert.equal(r.status, 409);
    }
  });

  it('rejects when grades are final or a certificate exists', () => {
    const r = evaluateGuestEndGate({
      ...base,
      hasFinalGradeOrCertificate: true,
    });
    assert.equal(r.ok, false);
    if (!r.ok) {
      assert.equal(r.reason, 'has_final_grade_or_certificate');
      assert.equal(r.status, 409);
    }
  });
});
