import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isGuestTeacherResponsibilityAcknowledged } from './guestTeacherPolicy.js';

describe('isGuestTeacherResponsibilityAcknowledged', () => {
  it('accepts only strict true from client body', () => {
    assert.equal(isGuestTeacherResponsibilityAcknowledged({ responsibilityAcknowledged: true }), true);
  });

  it('rejects missing, forged, or non-boolean bypass values', () => {
    assert.equal(isGuestTeacherResponsibilityAcknowledged(undefined), false);
    assert.equal(isGuestTeacherResponsibilityAcknowledged({}), false);
    assert.equal(isGuestTeacherResponsibilityAcknowledged({ responsibilityAcknowledged: false }), false);
    assert.equal(isGuestTeacherResponsibilityAcknowledged({ responsibilityAcknowledged: 'true' }), false);
    assert.equal(isGuestTeacherResponsibilityAcknowledged({ responsibilityAcknowledged: 1 }), false);
    assert.equal(isGuestTeacherResponsibilityAcknowledged({ responsibilityAcknowledged: 'yes' }), false);
  });
});
