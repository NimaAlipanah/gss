import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isGuestStudentLegalProcessAcknowledged } from './guestStudentPolicy.js';

describe('isGuestStudentLegalProcessAcknowledged', () => {
  it('accepts only strict true from client body', () => {
    assert.equal(isGuestStudentLegalProcessAcknowledged({ legalProcessAcknowledged: true }), true);
  });

  it('rejects missing, forged, or non-boolean bypass values', () => {
    assert.equal(isGuestStudentLegalProcessAcknowledged(undefined), false);
    assert.equal(isGuestStudentLegalProcessAcknowledged({}), false);
    assert.equal(isGuestStudentLegalProcessAcknowledged({ legalProcessAcknowledged: false }), false);
    assert.equal(isGuestStudentLegalProcessAcknowledged({ legalProcessAcknowledged: 'true' }), false);
    assert.equal(isGuestStudentLegalProcessAcknowledged({ legalProcessAcknowledged: 1 }), false);
    assert.equal(isGuestStudentLegalProcessAcknowledged({ legalProcessAcknowledged: 'yes' }), false);
  });
});
