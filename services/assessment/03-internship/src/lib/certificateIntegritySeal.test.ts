import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildCertificateIntegrityPublic,
  buildCertificateSealCanonical,
  compactPublicCode,
  signCertificateCanonical,
  verifyCertificateSealPublicCode,
} from './certificateIntegritySeal.js';

const SAMPLE = {
  certificateId: '11111111-1111-4111-8111-111111111111',
  certificateNumber: 'CERT-1404-AAAABBBB-1234',
  studentUserId: 'stu-1',
  studentName: 'علی رضایی',
  nationalId: '0012345678',
  school: 'هنرستان نمونه',
  schoolLocalId: '123456',
  province: 'تهران',
  region: 'منطقه ۲',
  courseTitle: 'کارورزی',
  finalScore: 18.5,
  passStatus: 'pass',
  issuedAt: '2026-06-01T00:00:00.000Z',
};

describe('certificateIntegritySeal', () => {
  it('signs stably and rejects score tampering', () => {
    const prev = process.env.INTERNSHIP_CERTIFICATE_QR_SECRET;
    const prevNode = process.env.NODE_ENV;
    process.env.INTERNSHIP_CERTIFICATE_QR_SECRET = '0123456789abcdef0123456789abcdef';
    process.env.NODE_ENV = 'test';
    try {
      const canonical = buildCertificateSealCanonical(SAMPLE);
      const a = signCertificateCanonical(canonical);
      const b = signCertificateCanonical(canonical);
      assert.ok(a);
      assert.ok(b);
      assert.equal(a!.hmac, b!.hmac);
      assert.equal(a!.publicCode, b!.publicCode);
      assert.match(a!.publicCode, /^CRT-[0-9A-Z]{4}-[0-9A-Z]{4}$/);

      const integrity = buildCertificateIntegrityPublic(canonical);
      assert.ok(integrity);
      assert.equal(
        verifyCertificateSealPublicCode({
          canonical,
          publicCode: integrity!.publicCode,
        }),
        true,
      );

      const tampered = buildCertificateSealCanonical({ ...SAMPLE, finalScore: 20 });
      assert.equal(
        verifyCertificateSealPublicCode({
          canonical: tampered,
          publicCode: integrity!.publicCode,
        }),
        false,
      );
      assert.notEqual(signCertificateCanonical(tampered)?.hmac, a!.hmac);
    } finally {
      if (prev != null) process.env.INTERNSHIP_CERTIFICATE_QR_SECRET = prev;
      else delete process.env.INTERNSHIP_CERTIFICATE_QR_SECRET;
      if (prevNode != null) process.env.NODE_ENV = prevNode;
      else delete process.env.NODE_ENV;
    }
  });

  it('compacts Persian digits in public codes', () => {
    assert.equal(compactPublicCode('crt-ab12-cd34'), 'CRT-AB12-CD34');
    assert.equal(compactPublicCode('سی‌آر‌تی-اب۱۲-سد۳۴'), '');
  });

  it('never uses hardcoded local seal fallback (aligned with Open Badge policy)', () => {
    const prev = process.env.INTERNSHIP_CERTIFICATE_QR_SECRET;
    const prevPermit = process.env.INTERNSHIP_PERMIT_QR_SECRET;
    const prevNode = process.env.NODE_ENV;
    const prevLocal = process.env.INTERNSHIP_ALLOW_LOCAL_OPEN_BADGE_FALLBACK;
    delete process.env.INTERNSHIP_CERTIFICATE_QR_SECRET;
    delete process.env.INTERNSHIP_PERMIT_QR_SECRET;
    delete process.env.INTERNSHIP_ALLOW_LOCAL_OPEN_BADGE_FALLBACK;
    try {
      for (const nodeEnv of ['', 'development', 'test', 'production'] as const) {
        if (nodeEnv) process.env.NODE_ENV = nodeEnv;
        else delete process.env.NODE_ENV;
        const canonical = buildCertificateSealCanonical(SAMPLE);
        assert.equal(signCertificateCanonical(canonical), null, `nodeEnv=${nodeEnv || '(empty)'}`);
        assert.equal(buildCertificateIntegrityPublic(canonical), null);
      }
    } finally {
      if (prev != null) process.env.INTERNSHIP_CERTIFICATE_QR_SECRET = prev;
      else delete process.env.INTERNSHIP_CERTIFICATE_QR_SECRET;
      if (prevPermit != null) process.env.INTERNSHIP_PERMIT_QR_SECRET = prevPermit;
      else delete process.env.INTERNSHIP_PERMIT_QR_SECRET;
      if (prevLocal != null) process.env.INTERNSHIP_ALLOW_LOCAL_OPEN_BADGE_FALLBACK = prevLocal;
      else delete process.env.INTERNSHIP_ALLOW_LOCAL_OPEN_BADGE_FALLBACK;
      if (prevNode != null) process.env.NODE_ENV = prevNode;
      else delete process.env.NODE_ENV;
    }
  });
});
