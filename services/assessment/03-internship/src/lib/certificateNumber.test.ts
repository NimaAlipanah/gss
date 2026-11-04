import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildInternshipCertificateNumber } from './certificateNumber.js';
import {
  buildCertificateQrPayload,
  buildOpenBadgeAssertionUrl,
  buildPublicCertificateInquiryUrl,
  PUBLIC_CERTIFICATE_INQUIRY_PATH,
  resolvePublicOrigin,
  safeHttpOrigin,
  selectOpenBadgeSecret,
  normalizeCertificateNumber,
  tryParseOpenBadgeAssertionRef,
  verifyCertificateQrPayload,
  verifyOpenBadgeAssertionSig,
} from './certificateVerification.js';
import {
  buildOpenBadgeAssertion,
  openBadgeConfirmationFa,
  renderOpenBadgeVerificationHtml,
  wantsOpenBadgeJson,
} from './openBadgeCertificate.js';

describe('buildInternshipCertificateNumber', () => {
  it('builds deterministic CERT prefix with hashed profile and student segments', () => {
    const num = buildInternshipCertificateNumber(
      'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
      'student-user-id-1234',
    );
    assert.match(num, /^CERT-\d{4}-[A-F0-9]{8}-[A-F0-9]{8}$/);
    assert.equal(
      buildInternshipCertificateNumber(
        'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
        'student-user-id-1234',
      ),
      num,
    );
  });

  it('does not copy TDA suffix (dot + 3 chars) into the certificate number', () => {
    const a = buildInternshipCertificateNumber(
      '11111111-2222-4333-8444-555555555555',
      'tda:1nnbsokwsh.b66',
    );
    const b = buildInternshipCertificateNumber(
      '11111111-2222-4333-8444-555555555555',
      'tda:9zzzxxyyww.b66',
    );
    assert.match(a, /^CERT-\d{4}-[A-F0-9]{8}-[A-F0-9]{8}$/);
    assert.equal(a.includes('.'), false);
    assert.equal(a.endsWith('B66'), false);
    assert.notEqual(a, b);
  });

  it('changes student segment when attempt disambiguator increases', () => {
    const first = buildInternshipCertificateNumber('profile-1', 'tda:student.aaa', 0);
    const second = buildInternshipCertificateNumber('profile-1', 'tda:student.aaa', 1);
    const firstParts = first.split('-');
    const secondParts = second.split('-');
    assert.notEqual(first, second);
    assert.equal(firstParts[0], 'CERT');
    assert.equal(firstParts[1], secondParts[1]);
    assert.equal(firstParts[2], secondParts[2]);
    assert.notEqual(firstParts[3], secondParts[3]);
  });
});

describe('certificateVerification', () => {
  it('normalizes Persian digits in certificate number', () => {
    assert.equal(normalizeCertificateNumber('cert-۱۴۰۴-abc'), 'CERT-1404-ABC');
  });

  it('signs and verifies QR payload', () => {
    const prevSecret = process.env.INTERNSHIP_CERTIFICATE_QR_SECRET;
    const prevPermit = process.env.INTERNSHIP_PERMIT_QR_SECRET;
    const prevNodeEnv = process.env.NODE_ENV;
    process.env.INTERNSHIP_CERTIFICATE_QR_SECRET = '0123456789abcdef0123456789abcdef';
    delete process.env.INTERNSHIP_PERMIT_QR_SECRET;
    process.env.NODE_ENV = 'test';
    try {
      const payload = buildCertificateQrPayload({
        certificateId: '11111111-1111-1111-1111-111111111111',
        certificateNumber: 'CERT-1404-AAAABBBB-1234',
        studentUserId: 'stu-1',
        schoolLocalId: '12345678',
      });
      assert.ok(payload.sig);
      assert.equal(verifyCertificateQrPayload(payload), true);
      assert.equal(verifyCertificateQrPayload({ ...payload, sig: 'BAD' }), false);
    } finally {
      if (prevSecret != null) process.env.INTERNSHIP_CERTIFICATE_QR_SECRET = prevSecret;
      else delete process.env.INTERNSHIP_CERTIFICATE_QR_SECRET;
      if (prevPermit != null) process.env.INTERNSHIP_PERMIT_QR_SECRET = prevPermit;
      else delete process.env.INTERNSHIP_PERMIT_QR_SECRET;
      if (prevNodeEnv != null) process.env.NODE_ENV = prevNodeEnv;
      else delete process.env.NODE_ENV;
    }
  });

  it('refuses legacy QR sign/verify without dedicated secret', () => {
    const prevSecret = process.env.INTERNSHIP_CERTIFICATE_QR_SECRET;
    const prevPermit = process.env.INTERNSHIP_PERMIT_QR_SECRET;
    const prevDb = process.env.INTERNSHIP_DB_PASSWORD;
    const prevNodeEnv = process.env.NODE_ENV;
    const prevLocal = process.env.INTERNSHIP_ALLOW_LOCAL_OPEN_BADGE_FALLBACK;
    delete process.env.INTERNSHIP_CERTIFICATE_QR_SECRET;
    delete process.env.INTERNSHIP_PERMIT_QR_SECRET;
    process.env.INTERNSHIP_DB_PASSWORD = 'db-password-must-not-be-used-as-qr';
    delete process.env.INTERNSHIP_ALLOW_LOCAL_OPEN_BADGE_FALLBACK;
    process.env.NODE_ENV = 'production';
    try {
      const payload = buildCertificateQrPayload({
        certificateId: '11111111-1111-1111-1111-111111111111',
        certificateNumber: 'CERT-1404-AAAABBBB-1234',
        studentUserId: 'stu-1',
        schoolLocalId: '12345678',
      });
      assert.equal(payload.sig, '');
      assert.equal(verifyCertificateQrPayload({ ...payload, sig: 'DEADBEEFDEADBEEFDEADBEEF' }), false);
    } finally {
      if (prevSecret != null) process.env.INTERNSHIP_CERTIFICATE_QR_SECRET = prevSecret;
      else delete process.env.INTERNSHIP_CERTIFICATE_QR_SECRET;
      if (prevPermit != null) process.env.INTERNSHIP_PERMIT_QR_SECRET = prevPermit;
      else delete process.env.INTERNSHIP_PERMIT_QR_SECRET;
      if (prevDb != null) process.env.INTERNSHIP_DB_PASSWORD = prevDb;
      else delete process.env.INTERNSHIP_DB_PASSWORD;
      if (prevLocal != null) process.env.INTERNSHIP_ALLOW_LOCAL_OPEN_BADGE_FALLBACK = prevLocal;
      else delete process.env.INTERNSHIP_ALLOW_LOCAL_OPEN_BADGE_FALLBACK;
      if (prevNodeEnv != null) process.env.NODE_ENV = prevNodeEnv;
      else delete process.env.NODE_ENV;
    }
  });

  it('builds a signed Open Badge URL that round-trips', () => {
    const certificateId = '11111111-1111-4111-8111-111111111111';
    const prevSecret = process.env.INTERNSHIP_CERTIFICATE_QR_SECRET;
    const prevPermit = process.env.INTERNSHIP_PERMIT_QR_SECRET;
    const prevNodeEnv = process.env.NODE_ENV;
    process.env.INTERNSHIP_CERTIFICATE_QR_SECRET = '0123456789abcdef0123456789abcdef';
    delete process.env.INTERNSHIP_PERMIT_QR_SECRET;
    process.env.NODE_ENV = 'test';
    try {
      const url = buildOpenBadgeAssertionUrl({
        origin: 'https://example.test',
        certificateId,
      });
      const parsed = tryParseOpenBadgeAssertionRef(url);
      assert.ok(parsed);
      assert.equal(parsed?.certificateId, certificateId);
      assert.equal(verifyOpenBadgeAssertionSig(certificateId, parsed?.sig || ''), true);
      assert.equal((parsed?.sig || '').length, 32);
      assert.equal(verifyOpenBadgeAssertionSig(certificateId, '00'), false);
      assert.equal(safeHttpOrigin('javascript:alert(1)'), '');
      assert.equal(safeHttpOrigin('https://user:pass@example.test/path'), '');
      assert.equal(safeHttpOrigin('https://example.test/path'), 'https://example.test');
      assert.equal(selectOpenBadgeSecret({ NODE_ENV: 'production' }), null);
      assert.equal(selectOpenBadgeSecret({ NODE_ENV: 'staging' }), null);
      // بدون secret ثابت سورس؛ NODE_ENV خالی هم fail-closed است
      assert.equal(selectOpenBadgeSecret({ NODE_ENV: 'development' }), null);
      assert.equal(selectOpenBadgeSecret({ NODE_ENV: '' }), null);
      assert.equal(
        selectOpenBadgeSecret({
          NODE_ENV: 'development',
          INTERNSHIP_ALLOW_LOCAL_OPEN_BADGE_FALLBACK: '1',
          INTERNSHIP_CERTIFICATE_QR_SECRET: 'short-ok',
        }),
        'short-ok',
      );
      assert.equal(
        selectOpenBadgeSecret({
          NODE_ENV: 'development',
          INTERNSHIP_CERTIFICATE_QR_SECRET: 'short-ok',
        }),
        null,
      );
      assert.equal(
        selectOpenBadgeSecret({
          NODE_ENV: 'staging',
          INTERNSHIP_DB_PASSWORD: 'database-password-should-not-sign',
        }),
        null,
      );
      assert.equal(
        selectOpenBadgeSecret({
          NODE_ENV: 'production',
          INTERNSHIP_DB_PASSWORD: 'database-password-should-not-sign',
        }),
        null,
      );
      assert.equal(
        selectOpenBadgeSecret({
          NODE_ENV: 'production',
          INTERNSHIP_CERTIFICATE_QR_SECRET: '0123456789abcdef0123456789abcdef',
        }),
        '0123456789abcdef0123456789abcdef',
      );
      assert.equal(tryParseOpenBadgeAssertionRef('https://example.test/api/v1/internship/permits/1'), null);

      process.env.NODE_ENV = 'staging';
      delete process.env.INTERNSHIP_CERTIFICATE_QR_SECRET;
      delete process.env.INTERNSHIP_PERMIT_QR_SECRET;
      assert.equal(selectOpenBadgeSecret(), null);
      assert.equal(
        buildOpenBadgeAssertionUrl({ origin: 'https://example.test', certificateId }),
        '',
      );
    } finally {
      if (prevSecret != null) process.env.INTERNSHIP_CERTIFICATE_QR_SECRET = prevSecret;
      else delete process.env.INTERNSHIP_CERTIFICATE_QR_SECRET;
      if (prevPermit != null) process.env.INTERNSHIP_PERMIT_QR_SECRET = prevPermit;
      else delete process.env.INTERNSHIP_PERMIT_QR_SECRET;
      if (prevNodeEnv != null) process.env.NODE_ENV = prevNodeEnv;
      else delete process.env.NODE_ENV;
    }
  });
});

describe('resolvePublicOrigin', () => {
  it('non-local env ignores Host and requires INTERNSHIP_PUBLIC_BASE_URL', () => {
    const req = {
      protocol: 'https',
      headers: { host: 'evil.example', 'x-forwarded-host': 'evil.example' },
    };
    assert.equal(
      resolvePublicOrigin(req, {
        NODE_ENV: 'staging',
        INTERNSHIP_PUBLIC_BASE_URL: 'https://public.medu.ir',
      }),
      'https://public.medu.ir',
    );
    assert.equal(
      resolvePublicOrigin(req, {
        NODE_ENV: 'staging',
        INTERNSHIP_PUBLIC_BASE_URL: '',
      }),
      '',
    );
    // loopback env در غیرلوکال پذیرفته نیست (Host هم برنده نمی‌شود)
    assert.equal(
      resolvePublicOrigin(req, {
        NODE_ENV: 'production',
        INTERNSHIP_PUBLIC_BASE_URL: 'http://127.0.0.1:4012',
      }),
      '',
    );
  });

  it('local development may prefer non-loopback Host when env is loopback', () => {
    const req = {
      protocol: 'http',
      headers: { host: '192.168.1.10:4000' },
    };
    assert.equal(
      resolvePublicOrigin(req, {
        NODE_ENV: 'development',
        INTERNSHIP_PUBLIC_BASE_URL: 'http://127.0.0.1:4012',
      }),
      'http://192.168.1.10:4000',
    );
  });
});

describe('openBadgeCertificate', () => {
  it('confirms the holder in Persian', () => {
    assert.equal(openBadgeConfirmationFa('علی رضایی'), 'اصالت گواهینامه علی رضایی تأیید شد.');
    assert.equal(openBadgeConfirmationFa(''), 'اصالت این گواهینامه تأیید شد.');
  });

  it('prefers HTML when the browser asks for a page', () => {
    assert.equal(wantsOpenBadgeJson('text/html,application/xhtml+xml', ''), false);
    assert.equal(wantsOpenBadgeJson('application/ld+json', ''), true);
    assert.equal(wantsOpenBadgeJson('text/html', 'json'), true);
  });

  it('renders a public confirmation page without the national id', () => {
    const prevSecret = process.env.INTERNSHIP_CERTIFICATE_QR_SECRET;
    const prevNodeEnv = process.env.NODE_ENV;
    process.env.INTERNSHIP_CERTIFICATE_QR_SECRET = '0123456789abcdef0123456789abcdef';
    process.env.NODE_ENV = 'test';
    try {
      const facts = {
        certificateId: '11111111-1111-4111-8111-111111111111',
        certificateNumber: 'CERT-1404-AAAABBBB-1234',
        studentName: 'علی رضایی',
        school: 'هنرستان نمونه',
        province: 'تهران',
        region: 'منطقه ۲',
        issuedAt: '2026-06-01T00:00:00.000Z',
        recipientSecret: '0012345678',
      };
      const html = renderOpenBadgeVerificationHtml({
        origin: 'https://example.test',
        verified: true,
        facts,
      });
      assert.match(html, /اصالت گواهینامه علی رضایی تأیید شد/);
      assert.equal(html.includes('Open Badges'), false);
      assert.equal(html.includes('مشاهده نشان'), false);
      assert.equal(html.includes('0012345678'), false);
      const assertion = buildOpenBadgeAssertion('https://example.test', facts);
      assert.equal(assertion.type, 'Assertion');
      assert.equal((assertion.verification as { type: string }).type, 'hosted');
      assert.equal(JSON.stringify(assertion).includes('0012345678'), false);
      const recipient = assertion.recipient as { hashed: boolean; identity: string };
      assert.equal(recipient.hashed, true);
      assert.match(recipient.identity, /^sha256\$[a-f0-9]{64}$/);
      const other = buildOpenBadgeAssertion('https://example.test', {
        ...facts,
        recipientSecret: '0099999999',
      });
      assert.notEqual(
        (other.recipient as { identity: string }).identity,
        recipient.identity,
      );
    } finally {
      if (prevSecret != null) process.env.INTERNSHIP_CERTIFICATE_QR_SECRET = prevSecret;
      else delete process.env.INTERNSHIP_CERTIFICATE_QR_SECRET;
      if (prevNodeEnv != null) process.env.NODE_ENV = prevNodeEnv;
      else delete process.env.NODE_ENV;
    }
  });

  it('renders a public inquiry form without requiring login copy about Open Badges', () => {
    const html = renderOpenBadgeVerificationHtml({
      origin: 'https://example.test',
      verified: false,
      hideStatusMark: true,
      showInquiryForm: true,
      title: 'استعلام اصالت گواهینامه',
      message: 'ورود به سامانه لازم نیست.',
    });
    assert.match(html, /name="n"/);
    assert.match(html, /ورود به سامانه لازم نیست/);
    assert.equal(html.includes('Open Badges'), false);
    assert.equal(html.includes('مشاهده نشان'), false);
  });
});

describe('buildPublicCertificateInquiryUrl', () => {
  it('builds a public inquiry URL from origin and certificate number', () => {
    assert.equal(
      buildPublicCertificateInquiryUrl({
        origin: 'https://example.test',
        certificateNumber: 'cert-1404-aaaabbbb-1234',
      }),
      'https://example.test/api/v1/internship/open-badges/inquiry?n=CERT-1404-AAAABBBB-1234',
    );
    assert.equal(buildPublicCertificateInquiryUrl({}), PUBLIC_CERTIFICATE_INQUIRY_PATH);
  });
});
