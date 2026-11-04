import { Router, type IRouter, type Request, type Response } from 'express';
import { query } from '../db/index.js';
import { asyncRoute } from '../middleware/auth.js';
import {
  normalizeCertificateNumber,
  resolvePublicOrigin,
  selectOpenBadgeSecret,
  tryParseCertificateQrPayload,
  tryParseOpenBadgeAssertionRef,
  verifyOpenBadgeAssertionSig,
} from '../lib/certificateVerification.js';
import {
  buildOpenBadgeAssertion,
  buildOpenBadgeClass,
  buildOpenBadgeIssuer,
  INTERNSHIP_BADGE_SLUG,
  internshipBadgeImageSvg,
  renderOpenBadgeVerificationHtml,
  wantsOpenBadgeJson,
} from '../lib/openBadgeCertificate.js';
import {
  createOpenBadgeRateLimiter,
  openBadgeClientKey,
  OPEN_BADGE_RATE_LIMITED_FA,
  OPEN_BADGE_RATE_LIMITED_HTML_MESSAGE,
  OPEN_BADGE_RATE_LIMITED_HTML_TITLE,
  type OpenBadgeRateLimitConfig,
  type OpenBadgeRateLimiter,
} from '../lib/openBadgeRateLimit.js';
import {
  findOpenBadgePublicCertificate,
  findOpenBadgePublicCertificateByNumber,
  type OpenBadgePublicCertificate,
} from '../lib/openBadgePublicLookup.js';

export type OpenBadgesRouterDeps = {
  findCertificate?: (certificateId: string) => Promise<OpenBadgePublicCertificate | null>;
  findCertificateByNumber?: (certificateNumber: string) => Promise<OpenBadgePublicCertificate | null>;
  /** وقتی false باشد لاگ DB زده نمی‌شود (تست HTTP). */
  writeVerificationLog?: boolean;
  /** سقف rate limit کل router عمومی؛ در تست می‌توان max را پایین آورد. */
  rateLimit?: OpenBadgeRateLimitConfig;
  /** تزریق limiter (تست). */
  rateLimiter?: OpenBadgeRateLimiter;
};

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function setPublicPageHeaders(res: Response): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'none'; style-src 'unsafe-inline'; img-src data:; script-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  );
}

function sendHtml(res: Response, status: number, html: string): void {
  res.status(status);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  setPublicPageHeaders(res);
  res.send(html);
}

function sendJsonLd(res: Response, status: number, body: unknown): void {
  res.status(status);
  res.setHeader('Content-Type', 'application/ld+json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  setPublicPageHeaders(res);
  res.json(body);
}

function firstQuery(value: unknown): string {
  if (Array.isArray(value)) return String(value[0] ?? '').trim();
  return String(value ?? '').trim();
}

function extractInquiryInput(raw: string): string {
  const text = String(raw || '').trim();
  if (!text) return '';
  try {
    const url = new URL(text, 'http://local.invalid');
    if (/\/open-badges\/inquiry/i.test(url.pathname)) {
      const nested = firstQuery(
        url.searchParams.get('n') || url.searchParams.get('q') || url.searchParams.get('certificateNumber'),
      );
      if (nested) return nested;
    }
  } catch {
    // not a URL
  }
  return text;
}

function publicFacts(row: OpenBadgePublicCertificate) {
  return {
    certificateId: row.certificateId,
    certificateNumber: row.certificateNumber,
    studentName: row.studentName,
    school: row.school,
    province: row.province,
    region: row.region,
    issuedAt: row.issuedAt,
    recipientSecret: row.recipientSecret,
  };
}

function inquiryLandingHtml(origin: string, inquiryValue = ''): string {
  return renderOpenBadgeVerificationHtml({
    origin,
    verified: false,
    hideStatusMark: true,
    showInquiryForm: true,
    inquiryValue,
    title: 'استعلام اصالت گواهینامه',
    message: 'شماره گواهینامه را وارد کنید؛ ورود به سامانه لازم نیست.',
  });
}

function sendRateLimited(req: Request, res: Response, origin: string): void {
  const asJson = wantsOpenBadgeJson(req.headers.accept, req.query.format);
  res.setHeader('Retry-After', '60');
  if (asJson) {
    sendJsonLd(res, 429, { ok: false, message: OPEN_BADGE_RATE_LIMITED_FA });
    return;
  }
  sendHtml(
    res,
    429,
    renderOpenBadgeVerificationHtml({
      origin,
      verified: false,
      title: OPEN_BADGE_RATE_LIMITED_HTML_TITLE,
      message: OPEN_BADGE_RATE_LIMITED_HTML_MESSAGE,
    }),
  );
}

export function createOpenBadgesRouter(deps: OpenBadgesRouterDeps = {}): IRouter {
  const router: IRouter = Router();
  const findCertificate = deps.findCertificate || findOpenBadgePublicCertificate;
  const findCertificateByNumber = deps.findCertificateByNumber || findOpenBadgePublicCertificateByNumber;
  const writeVerificationLog = deps.writeVerificationLog !== false;
  const rateLimiter =
    deps.rateLimiter ||
    createOpenBadgeRateLimiter({
      windowMs: deps.rateLimit?.windowMs,
      max: deps.rateLimit?.max,
      // تولید: auto (Redis اگر پیکربندی شده). تست‌ها store: 'memory' می‌گذارند.
      store: deps.rateLimit?.store ?? 'auto',
    });

  /** Rate limit روی کل router عمومی (issuer / badges / image / assertions /v / inquiry). */
  router.use(
    asyncRoute(async (req, res, next) => {
      const origin = resolvePublicOrigin(req);
      const limited = await rateLimiter.isLimited(openBadgeClientKey(req));
      if (limited) {
        sendRateLimited(req, res, origin);
        return;
      }
      next();
    }),
  );

  router.get('/issuer', (req, res) => {
    const origin = resolvePublicOrigin(req);
    sendJsonLd(res, 200, buildOpenBadgeIssuer(origin));
  });

  router.get(`/badges/${INTERNSHIP_BADGE_SLUG}/image`, (_req, res) => {
    res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(internshipBadgeImageSvg());
  });

  router.get(`/badges/${INTERNSHIP_BADGE_SLUG}`, (req, res) => {
    const origin = resolvePublicOrigin(req);
    sendJsonLd(res, 200, buildOpenBadgeClass(origin));
  });

  const handleInquiry = asyncRoute(async (req, res) => {
    const origin = resolvePublicOrigin(req);
    const raw = extractInquiryInput(
      firstQuery(req.query.n || req.query.q || req.query.certificateNumber || req.query.code),
    );
    if (!raw) {
      return sendHtml(res, 200, inquiryLandingHtml(origin));
    }

    const badgeRef = tryParseOpenBadgeAssertionRef(raw);
    if (badgeRef?.certificateId && badgeRef.sig) {
      return res.redirect(302, `/api/v1/internship/open-badges/v/${badgeRef.certificateId}/${badgeRef.sig}`);
    }

    const parsedQr = tryParseCertificateQrPayload(raw);
    const number = normalizeCertificateNumber(parsedQr?.certificateNumber || raw);
    if (!number.startsWith('CERT-')) {
      return sendHtml(
        res,
        200,
        renderOpenBadgeVerificationHtml({
          origin,
          verified: false,
          showInquiryForm: true,
          inquiryValue: raw,
          title: 'گواهینامه معتبر نیست',
          message: 'شماره گواهینامه درست نیست. شماره درج‌شده روی مدرک را دوباره وارد کنید.',
        }),
      );
    }

    const row = await findCertificateByNumber(number);
    const verified = Boolean(row && row.status === 'issued');
    if (row && writeVerificationLog) {
      await query(
        `INSERT INTO internship.certificate_verification_logs
           (verifier_user_id, verifier_role_scope, query_type, certificate_number, qr_payload,
            result_status, resolved_certificate_id, resolved_student_user_id, meta)
         VALUES ($1, $2, $3, $4, $5, $6, $7::uuid, $8, $9::jsonb)`,
        [
          'public',
          'anonymous',
          'public_inquiry',
          row.certificateNumber,
          number,
          verified ? 'VALID' : 'NOT_ISSUED',
          row.certificateId,
          '',
          JSON.stringify({ documentType: 'internship_certificate', channel: 'public_inquiry' }),
        ],
      ).catch((err) => {
        console.warn('[internship] public certificate inquiry log failed', err);
      });
    }

    return sendHtml(
      res,
      200,
      renderOpenBadgeVerificationHtml({
        origin,
        verified,
        showInquiryForm: !verified,
        inquiryValue: verified ? '' : number,
        facts: verified && row ? publicFacts(row) : null,
      }),
    );
  });

  router.get('/', handleInquiry);
  router.get('/inquiry', handleInquiry);

  const handleAssertion = asyncRoute(async (req, res) => {
    const origin = resolvePublicOrigin(req);
    const certificateId = String(req.params.certificateId || '').trim().toLowerCase();
    const sig = String(req.params.sig || req.query.sig || '').trim().toLowerCase();
    const asJson = wantsOpenBadgeJson(req.headers.accept, req.query.format);

    if (!selectOpenBadgeSecret()) {
      if (asJson) {
        return sendJsonLd(res, 503, { ok: false, message: 'استعلام عمومی در دسترس نیست.' });
      }
      return sendHtml(
        res,
        503,
        renderOpenBadgeVerificationHtml({
          origin,
          verified: false,
          title: 'استعلام در دسترس نیست',
          message: 'بررسی عمومی گواهینامه فعلاً پیکربندی نشده است.',
        }),
      );
    }

    const sigOk = UUID_RE.test(certificateId) && verifyOpenBadgeAssertionSig(certificateId, sig);
    const row = sigOk ? await findCertificate(certificateId) : null;
    const verified = Boolean(row && row.status === 'issued');

    if (row && writeVerificationLog) {
      await query(
        `INSERT INTO internship.certificate_verification_logs
           (verifier_user_id, verifier_role_scope, query_type, certificate_number, qr_payload,
            result_status, resolved_certificate_id, resolved_student_user_id, meta)
         VALUES ($1, $2, $3, $4, $5, $6, $7::uuid, $8, $9::jsonb)`,
        [
          'public',
          'anonymous',
          'public_scan',
          row.certificateNumber,
          certificateId,
          verified ? 'VALID' : 'NOT_ISSUED',
          row.certificateId,
          '',
          JSON.stringify({ documentType: 'internship_certificate', channel: 'open_badge' }),
        ],
      ).catch((err) => {
        console.warn('[internship] public certificate verify log failed', err);
      });
    }

    if (asJson) {
      if (!verified || !row) {
        return sendJsonLd(res, 404, {
          ok: false,
          verificationStatus: 'NOT_FOUND',
          message: 'گواهینامه معتبر نیست.',
        });
      }
      return sendJsonLd(
        res,
        200,
        buildOpenBadgeAssertion(origin, {
          certificateId: row.certificateId,
          certificateNumber: row.certificateNumber,
          studentName: row.studentName,
          school: row.school,
          province: row.province,
          region: row.region,
          issuedAt: row.issuedAt,
          recipientSecret: row.recipientSecret,
        }),
      );
    }

    return sendHtml(
      res,
      200,
      renderOpenBadgeVerificationHtml({
        origin,
        verified,
        facts: verified && row
          ? {
              certificateId: row.certificateId,
              certificateNumber: row.certificateNumber,
              studentName: row.studentName,
              school: row.school,
              province: row.province,
              region: row.region,
              issuedAt: row.issuedAt,
              recipientSecret: row.recipientSecret,
            }
          : null,
      }),
    );
  });

  /** URL کوتاه برای QR چاپ */
  router.get('/v/:certificateId/:sig', handleAssertion);
  /** سازگاری با لینک‌های قدیمی ?sig= */
  router.get('/assertions/:certificateId', handleAssertion);

  return router;
}

const router = createOpenBadgesRouter();
export default router;
