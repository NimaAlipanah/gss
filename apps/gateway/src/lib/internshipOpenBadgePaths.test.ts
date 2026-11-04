import assert from 'node:assert/strict';
import test from 'node:test';
import { isPublicInternshipOpenBadgePath } from './internshipOpenBadgePaths.ts';

test('open badge GET paths are public', () => {
  assert.equal(isPublicInternshipOpenBadgePath('/api/v1/internship/open-badges'), true);
  assert.equal(isPublicInternshipOpenBadgePath('/api/v1/internship/open-badges/issuer'), true);
  assert.equal(isPublicInternshipOpenBadgePath('/api/v1/internship/open-badges/inquiry'), true);
  assert.equal(
    isPublicInternshipOpenBadgePath('/api/v1/internship/open-badges/inquiry?n=CERT-1404-AAAABBBB-1234'),
    true,
  );
  assert.equal(
    isPublicInternshipOpenBadgePath(
      '/api/v1/internship/open-badges/v/11111111-1111-4111-8111-111111111111/abcdef0123456789abcdef0123456789',
    ),
    true,
  );
  assert.equal(
    isPublicInternshipOpenBadgePath(
      '/api/v1/internship/open-badges/assertions/11111111-1111-1111-1111-111111111111?sig=abc',
    ),
    true,
  );
  // مسیر نسبی بعد از mount گیت‌وی روی /api/v1
  assert.equal(isPublicInternshipOpenBadgePath('/internship/open-badges/inquiry'), true);
});

test('other internship paths stay private', () => {
  assert.equal(isPublicInternshipOpenBadgePath('/api/v1/internship/certificates'), false);
  assert.equal(isPublicInternshipOpenBadgePath('/api/v1/internship/certificate-receipts/verify'), false);
  assert.equal(isPublicInternshipOpenBadgePath('/api/v1/internship/open-badges-admin'), false);
  assert.equal(isPublicInternshipOpenBadgePath('/internship/certificate-receipts/verify'), false);
});
