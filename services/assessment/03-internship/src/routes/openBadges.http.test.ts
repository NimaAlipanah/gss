/**
 * HTTP صفحه عمومی Open Badge: بدون secret→503، sig بد→بدون داده، issued+sig خوب→verified.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import express from 'express';
import {
  buildOpenBadgeAssertionUrl,
  selectOpenBadgeSecret,
} from '../lib/certificateVerification.js';
import type { OpenBadgePublicCertificate } from '../lib/openBadgePublicLookup.js';
import { createOpenBadgesRouter } from './openBadges.js';

const CERT_ID = '11111111-1111-4111-8111-111111111111';
const TEST_SECRET = '0123456789abcdef0123456789abcdef';

const ISSUED: OpenBadgePublicCertificate = {
  certificateId: CERT_ID,
  certificateNumber: 'CERT-1404-AAAABBBB-1234',
  studentName: 'علی رضایی',
  school: 'هنرستان نمونه',
  province: 'تهران',
  region: 'منطقه ۲',
  issuedAt: '2026-06-01T00:00:00.000Z',
  status: 'issued',
  recipientSecret: 'stu-user-1',
};

function listen(app: express.Express): Promise<{ baseUrl: string; close: () => void }> {
  return new Promise((resolve, reject) => {
    const server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (!addr || typeof addr === 'string') {
        reject(new Error('no port'));
        return;
      }
      resolve({
        baseUrl: `http://127.0.0.1:${addr.port}`,
        close: () => server.close(),
      });
    });
  });
}

function withEnv(
  patch: Record<string, string | undefined>,
  fn: () => Promise<void>,
): Promise<void> {
  const prev: Record<string, string | undefined> = {};
  for (const key of Object.keys(patch)) {
    prev[key] = process.env[key];
    const next = patch[key];
    if (next === undefined) delete process.env[key];
    else process.env[key] = next;
  }
  return fn().finally(() => {
    for (const key of Object.keys(patch)) {
      if (prev[key] === undefined) delete process.env[key];
      else process.env[key] = prev[key];
    }
  });
}

test('open badge — NODE_ENV=staging without secret → no signed URL and assertion 503', async () => {
  await withEnv(
    {
      NODE_ENV: 'staging',
      INTERNSHIP_CERTIFICATE_QR_SECRET: undefined,
      INTERNSHIP_PERMIT_QR_SECRET: undefined,
    },
    async () => {
      assert.equal(selectOpenBadgeSecret(), null);
      assert.equal(
        buildOpenBadgeAssertionUrl({ origin: 'https://example.test', certificateId: CERT_ID }),
        '',
      );

      const app = express();
      app.use(
        '/open-badges',
        createOpenBadgesRouter({
          findCertificate: async () => ISSUED,
          writeVerificationLog: false,
          rateLimit: { store: 'memory', max: 1000 },
        }),
      );
      const { baseUrl, close } = await listen(app);
      try {
        const res = await fetch(`${baseUrl}/open-badges/assertions/${CERT_ID}?sig=deadbeef&format=json`);
        const body = (await res.json()) as { ok?: boolean; message?: string };
        assert.equal(res.status, 503);
        assert.equal(body.ok, false);
        assert.match(String(body.message || ''), /در دسترس نیست/);
      } finally {
        close();
      }
    },
  );
});

test('open badge — bad sig does not leak certificate data', async () => {
  await withEnv(
    {
      NODE_ENV: 'test',
      INTERNSHIP_CERTIFICATE_QR_SECRET: TEST_SECRET,
      INTERNSHIP_PERMIT_QR_SECRET: undefined,
      INTERNSHIP_ALLOW_LOCAL_OPEN_BADGE_FALLBACK: '1',
    },
    async () => {
      let lookupCalls = 0;
      const app = express();
      app.use(
        '/open-badges',
        createOpenBadgesRouter({
          findCertificate: async () => {
            lookupCalls += 1;
            return ISSUED;
          },
          writeVerificationLog: false,
          rateLimit: { store: 'memory', max: 1000 },
        }),
      );
      const { baseUrl, close } = await listen(app);
      try {
        const res = await fetch(
          `${baseUrl}/open-badges/assertions/${CERT_ID}?sig=00&format=json`,
        );
        const body = (await res.json()) as {
          ok?: boolean;
          verificationStatus?: string;
          recipient?: unknown;
        };
        assert.equal(res.status, 404);
        assert.equal(body.ok, false);
        assert.equal(body.verificationStatus, 'NOT_FOUND');
        assert.equal(body.recipient, undefined);
        assert.equal(lookupCalls, 0);
      } finally {
        close();
      }
    },
  );
});

test('open badge — issued certificate with good sig returns verified assertion', async () => {
  await withEnv(
    {
      NODE_ENV: 'test',
      INTERNSHIP_CERTIFICATE_QR_SECRET: TEST_SECRET,
      INTERNSHIP_PERMIT_QR_SECRET: undefined,
      INTERNSHIP_ALLOW_LOCAL_OPEN_BADGE_FALLBACK: '1',
    },
    async () => {
      const url = buildOpenBadgeAssertionUrl({
        origin: 'https://example.test',
        certificateId: CERT_ID,
      });
      assert.match(url, /\/open-badges\/v\/[0-9a-f-]+\/[a-f0-9]{32}/i);
      const sig = url.split('/').pop() || '';

      const app = express();
      app.use(
        '/open-badges',
        createOpenBadgesRouter({
          findCertificate: async (id) => (id === CERT_ID ? ISSUED : null),
          writeVerificationLog: false,
          rateLimit: { store: 'memory', max: 1000 },
        }),
      );
      const { baseUrl, close } = await listen(app);
      try {
        const res = await fetch(`${baseUrl}/open-badges/v/${CERT_ID}/${sig}?format=json`);
        const body = (await res.json()) as {
          type?: string;
          narrative?: string;
          recipient?: { hashed?: boolean; identity?: string };
        };
        assert.equal(res.status, 200);
        assert.equal(body.type, 'Assertion');
        assert.match(String(body.narrative || ''), /علی رضایی/);
        assert.equal(body.recipient?.hashed, true);
        assert.match(String(body.recipient?.identity || ''), /^sha256\$[a-f0-9]{64}$/);
        assert.equal(JSON.stringify(body).includes('stu-user-1'), false);
      } finally {
        close();
      }
    },
  );
});

test('open badge — /v/... returns 429 after RATE_LIMIT_MAX without leaking certificate data', async () => {
  const RATE_LIMIT_MAX = 5;
  await withEnv(
    {
      NODE_ENV: 'test',
      INTERNSHIP_CERTIFICATE_QR_SECRET: TEST_SECRET,
      INTERNSHIP_PERMIT_QR_SECRET: undefined,
      INTERNSHIP_ALLOW_LOCAL_OPEN_BADGE_FALLBACK: '1',
    },
    async () => {
      const url = buildOpenBadgeAssertionUrl({
        origin: 'https://example.test',
        certificateId: CERT_ID,
      });
      const sig = url.split('/').pop() || '';
      let lookupCalls = 0;

      const app = express();
      app.use(
        '/open-badges',
        createOpenBadgesRouter({
          findCertificate: async () => {
            lookupCalls += 1;
            return ISSUED;
          },
          writeVerificationLog: false,
          rateLimit: { store: 'memory', max: RATE_LIMIT_MAX, windowMs: 60_000 },
        }),
      );
      const { baseUrl, close } = await listen(app);
      try {
        for (let i = 0; i < RATE_LIMIT_MAX; i += 1) {
          const ok = await fetch(`${baseUrl}/open-badges/v/${CERT_ID}/${sig}?format=json`);
          assert.equal(ok.status, 200, `request ${i + 1} should pass`);
        }
        const blocked = await fetch(`${baseUrl}/open-badges/v/${CERT_ID}/${sig}?format=json`);
        const body = (await blocked.json()) as {
          ok?: boolean;
          message?: string;
          type?: string;
          narrative?: string;
          recipient?: unknown;
        };
        assert.equal(blocked.status, 429);
        assert.equal(body.ok, false);
        assert.match(String(body.message || ''), /بیش از حد/);
        assert.equal(body.type, undefined);
        assert.equal(body.narrative, undefined);
        assert.equal(body.recipient, undefined);
        assert.equal(JSON.stringify(body).includes('علی رضایی'), false);
        assert.equal(JSON.stringify(body).includes('stu-user-1'), false);
        assert.equal(lookupCalls, RATE_LIMIT_MAX);

        const issuerBlocked = await fetch(`${baseUrl}/open-badges/issuer`);
        assert.equal(issuerBlocked.status, 429);
      } finally {
        close();
      }
    },
  );
});

test('open badge — legacy /assertions/... shares the same rate limit bucket', async () => {
  const RATE_LIMIT_MAX = 3;
  await withEnv(
    {
      NODE_ENV: 'test',
      INTERNSHIP_CERTIFICATE_QR_SECRET: TEST_SECRET,
      INTERNSHIP_ALLOW_LOCAL_OPEN_BADGE_FALLBACK: '1',
    },
    async () => {
      const url = buildOpenBadgeAssertionUrl({
        origin: 'https://example.test',
        certificateId: CERT_ID,
      });
      const sig = url.split('/').pop() || '';

      const app = express();
      app.use(
        '/open-badges',
        createOpenBadgesRouter({
          findCertificate: async () => ISSUED,
          writeVerificationLog: false,
          rateLimit: { store: 'memory', max: RATE_LIMIT_MAX, windowMs: 60_000 },
        }),
      );
      const { baseUrl, close } = await listen(app);
      try {
        for (let i = 0; i < RATE_LIMIT_MAX; i += 1) {
          const ok = await fetch(
            `${baseUrl}/open-badges/assertions/${CERT_ID}?sig=${sig}&format=json`,
          );
          assert.equal(ok.status, 200);
        }
        const blocked = await fetch(`${baseUrl}/open-badges/v/${CERT_ID}/${sig}?format=json`);
        assert.equal(blocked.status, 429);
        const body = (await blocked.json()) as { ok?: boolean; recipient?: unknown };
        assert.equal(body.ok, false);
        assert.equal(body.recipient, undefined);
      } finally {
        close();
      }
    },
  );
});

test('public inquiry — form is available without a signed secret', async () => {
  await withEnv(
    {
      NODE_ENV: 'staging',
      INTERNSHIP_CERTIFICATE_QR_SECRET: undefined,
      INTERNSHIP_PERMIT_QR_SECRET: undefined,
    },
    async () => {
      const app = express();
      app.use(
        '/open-badges',
        createOpenBadgesRouter({
          findCertificate: async () => ISSUED,
          findCertificateByNumber: async (n) => (n === ISSUED.certificateNumber ? ISSUED : null),
          writeVerificationLog: false,
          rateLimit: { store: 'memory' },
        }),
      );
      const { baseUrl, close } = await listen(app);
      try {
        const form = await fetch(`${baseUrl}/open-badges/inquiry`);
        const formHtml = await form.text();
        assert.equal(form.status, 200);
        assert.match(formHtml, /استعلام اصالت گواهینامه/);
        assert.match(formHtml, /ورود به سامانه لازم نیست/);
        assert.equal(formHtml.includes('Open Badges'), false);
        assert.equal(formHtml.includes('مشاهده نشان'), false);

        const ok = await fetch(
          `${baseUrl}/open-badges/inquiry?n=${encodeURIComponent(ISSUED.certificateNumber)}`,
        );
        const okHtml = await ok.text();
        assert.equal(ok.status, 200);
        assert.match(okHtml, /اصالت گواهینامه علی رضایی تأیید شد/);
        assert.equal(okHtml.includes('Open Badges'), false);

        const missing = await fetch(`${baseUrl}/open-badges/inquiry?n=CERT-0000-XXXXXXXX-YYYYYYYY`);
        const missingHtml = await missing.text();
        assert.equal(missing.status, 200);
        assert.match(missingHtml, /گواهینامه معتبر نیست/);
        assert.equal(missingHtml.includes('علی رضایی'), false);
      } finally {
        close();
      }
    },
  );
});
