import assert from 'node:assert/strict';
import test from 'node:test';
import { supervisorInquirySnapshotFromResult } from './supervisorPersonnelInquiry.js';

test('supervisorInquirySnapshotFromResult — marks server verification', () => {
  const snap = supervisorInquirySnapshotFromResult({
    status: 'found_in_school',
    inquiryOutcome: 'has_role',
    hasWorkshopExpertRole: true,
    nationalId: '1234567890',
    personId: 'person-1',
    fullName: 'علی رضایی',
    school: 'هنرستان نمونه',
    roleLabel: 'سرپرست کارگاه',
    message: 'ok',
    canImport: false,
  });
  assert.equal(snap.verifiedBy, 'server_inquiry');
  assert.equal(snap.inquiryOutcome, 'has_role');
  assert.equal(snap.personId, 'person-1');
});
