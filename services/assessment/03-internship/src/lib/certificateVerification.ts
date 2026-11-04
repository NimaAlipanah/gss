import crypto from 'node:crypto';

export type InternshipCertificateQrPayload = {
  v: 1;
  certificateId: string;
  certificateNumber: string;
  studentUserId: string;
  schoolLocalId: string;
  sig: string;
};

export function normalizeCertificateNumber(input: unknown): string {
  return String(input ?? '')
    .replace(/[۰-۹]/g, (ch) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(ch)))
    .replace(/[٠-٩]/g, (ch) => String(ch.charCodeAt(0) - 0x0660))
    .trim()
    .toUpperCase()
    .replace(/[\u200c\u200f\u202a-\u202e]/g, '')
    .replace(/\s+/g, '');
}

export function normalizeSchoolLocalId(input: unknown): string {
  return String(input ?? '')
    .replace(/[۰-۹]/g, (ch) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(ch)))
    .replace(/[٠-٩]/g, (ch) => String(ch.charCodeAt(0) - 0x0660))
    .replace(/\D/g, '');
}

function signatureBase(
  certificateId: string,
  certificateNumber: string,
  studentUserId: string,
  schoolLocalId: string,
): string {
  return `${certificateId}|${certificateNumber}|${studentUserId}|${schoolLocalId}`;
}

/**
 * امضای QR ترکیبی قدیمی — همان سیاست secret نشان عمومی (بدون DB password / ثابت سورس).
 * بدون secret معتبر → رشته خالی (verify هم false).
 */
export function signCertificateComposite(
  certificateId: string,
  certificateNumber: string,
  studentUserId: string,
  schoolLocalId: string,
  env: NodeJS.ProcessEnv = process.env,
): string {
  const secret = selectOpenBadgeSecret(env);
  if (!secret) return '';
  return crypto
    .createHmac('sha256', secret)
    .update(signatureBase(certificateId, certificateNumber, studentUserId, schoolLocalId))
    .digest('hex')
    .slice(0, 24)
    .toUpperCase();
}

export function buildCertificateQrPayload(input: {
  certificateId: string;
  certificateNumber: string;
  studentUserId: string;
  schoolLocalId: string;
}): InternshipCertificateQrPayload {
  const certificateId = String(input.certificateId || '').trim();
  const certificateNumber = normalizeCertificateNumber(input.certificateNumber);
  const studentUserId = String(input.studentUserId || '').trim();
  const schoolLocalId = normalizeSchoolLocalId(input.schoolLocalId);
  return {
    v: 1,
    certificateId,
    certificateNumber,
    studentUserId,
    schoolLocalId,
    sig: signCertificateComposite(certificateId, certificateNumber, studentUserId, schoolLocalId),
  };
}

export function verifyCertificateQrPayload(payload: Partial<InternshipCertificateQrPayload>): boolean {
  const certificateId = String(payload.certificateId || '').trim();
  const certificateNumber = normalizeCertificateNumber(payload.certificateNumber);
  const studentUserId = String(payload.studentUserId || '').trim();
  const schoolLocalId = normalizeSchoolLocalId(payload.schoolLocalId);
  const sig = String(payload.sig || '').trim().toUpperCase();
  if (!certificateId || !certificateNumber || !studentUserId || !schoolLocalId || !sig) return false;
  const expected = signCertificateComposite(
    certificateId,
    certificateNumber,
    studentUserId,
    schoolLocalId,
  );
  if (!expected || expected.length !== sig.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig));
}

/** QR با کلیدهای فارسی برای چاپ گواهی */
export function encodeCertificateQrPayload(payload: InternshipCertificateQrPayload): string {
  return JSON.stringify({
    نسخه: payload.v,
    نوع: 'گواهی_کارورزی',
    شناسه: payload.certificateId,
    شماره: payload.certificateNumber,
    هنرجو: payload.studentUserId,
    کد_مدرسه: payload.schoolLocalId,
    امضا: payload.sig,
  });
}

const OPEN_BADGE_ASSERTION_RE =
  /\/open-badges\/(?:v|assertions)\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:\/([a-f0-9]{32,64}))?/i;

export type OpenBadgeAssertionRef = {
  certificateId: string;
  sig: string;
};

function timingSafeEqualHex(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(a, b);
}

const OPEN_BADGE_SECRET_MIN_LEN = 32;
/** فقط development/test با فلگ صریح — همچنان باید secret از env بیاید؛ رمز ثابت در سورس نداریم. */
const OPEN_BADGE_SECRET_LOCAL_MIN_LEN = 8;
let warnedMissingOpenBadgeSecret = false;

/**
 * لوکال سخت‌گیرانه: فقط NODE_ENV=development|test.
 * NODE_ENV خالی مثل staging/prod رفتار می‌کند (حداقل ۳۲ نویسه، بدون fallback).
 */
function isLocalDevOrTestEnv(env: NodeJS.ProcessEnv): boolean {
  const nodeEnv = String(env.NODE_ENV || '').trim().toLowerCase();
  return nodeEnv === 'development' || nodeEnv === 'test';
}

function allowsLocalOpenBadgeSoftSecret(env: NodeJS.ProcessEnv): boolean {
  if (!isLocalDevOrTestEnv(env)) return false;
  return String(env.INTERNSHIP_ALLOW_LOCAL_OPEN_BADGE_FALLBACK || '').trim() === '1';
}

function isLoopbackOrigin(origin: string): boolean {
  try {
    const host = new URL(origin).hostname.toLowerCase();
    return host === 'localhost' || host === '127.0.0.1' || host === '::1';
  } catch {
    return false;
  }
}

/**
 * رمز نشان عمومی (مسیر بدون لاگین).
 * staging/production و NODE_ENV خالی: فقط INTERNSHIP_CERTIFICATE_QR_SECRET یا
 * INTERNSHIP_PERMIT_QR_SECRET با حداقل ۳۲ نویسه — در غیر این صورت null (امضا نکن / 503).
 * رمز دیتابیس و ثابت سورس قبول نمی‌شوند.
 * کوتاه‌تر از ۳۲ فقط با NODE_ENV=development|test و INTERNSHIP_ALLOW_LOCAL_OPEN_BADGE_FALLBACK=1.
 */
export function selectOpenBadgeSecret(env: NodeJS.ProcessEnv = process.env): string | null {
  const dedicated = String(env.INTERNSHIP_CERTIFICATE_QR_SECRET || '').trim();
  const permit = String(env.INTERNSHIP_PERMIT_QR_SECRET || '').trim();
  const softLocal = allowsLocalOpenBadgeSoftSecret(env);
  const minLen = softLocal ? OPEN_BADGE_SECRET_LOCAL_MIN_LEN : OPEN_BADGE_SECRET_MIN_LEN;
  if (dedicated.length >= minLen) return dedicated;
  if (permit.length >= minLen) return permit;
  return null;
}

function openBadgeSecret(): string | null {
  const secret = selectOpenBadgeSecret();
  if (!secret && !warnedMissingOpenBadgeSecret) {
    warnedMissingOpenBadgeSecret = true;
    console.warn(
      '[internship] public certificate QR disabled: set INTERNSHIP_CERTIFICATE_QR_SECRET (at least 32 characters)',
    );
  }
  return secret;
}

/** فقط مبدأ http(s) بدون کاربر و بدون مسیر. */
export function safeHttpOrigin(raw: unknown): string {
  const text = String(raw ?? '').trim();
  if (!text) return '';
  try {
    const url = new URL(text.includes('://') ? text : `http://${text}`);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return '';
    if (url.username || url.password || !url.host) return '';
    return `${url.protocol}//${url.host}`;
  } catch {
    return '';
  }
}

/** طول امضا در URL/QR — کوتاه‌تر = ماژول درشت‌تر و اسکن‌پذیرتر روی کاغذ. */
const OPEN_BADGE_SIG_HEX_LEN = 32;

function openBadgeHmacHex(certificateId: string, secret: string): string {
  const id = String(certificateId || '').trim().toLowerCase();
  if (!secret || !id) return '';
  return crypto.createHmac('sha256', secret).update(`openbadge|v1|${id}`).digest('hex');
}

/** امضای پایدار نشان Open Badge — فقط به شناسه گواهی وابسته است. */
export function signOpenBadgeAssertion(certificateId: string): string {
  const secret = openBadgeSecret();
  const full = openBadgeHmacHex(certificateId, secret || '');
  return full ? full.slice(0, OPEN_BADGE_SIG_HEX_LEN) : '';
}

export function verifyOpenBadgeAssertionSig(certificateId: string, sig: string): boolean {
  const secret = openBadgeSecret();
  if (!secret) return false;
  const full = openBadgeHmacHex(certificateId, secret);
  const given = String(sig || '').trim().toLowerCase();
  if (!full || !given) return false;
  // امضای کوتاه فعلی (۳۲) یا کامل قدیمی (۶۴)
  if (given.length === OPEN_BADGE_SIG_HEX_LEN) {
    return timingSafeEqualHex(full.slice(0, OPEN_BADGE_SIG_HEX_LEN), given);
  }
  if (given.length === 64) {
    return timingSafeEqualHex(full, given);
  }
  return false;
}

export function resolvePublicOrigin(
  req?: {
    protocol?: string;
    get?: (name: string) => string | undefined;
    headers?: Record<string, unknown>;
  },
  env: NodeJS.ProcessEnv = process.env,
): string {
  const fromEnv = safeHttpOrigin(env.INTERNSHIP_PUBLIC_BASE_URL);
  const header = (name: string) => String(req?.headers?.[name] ?? req?.get?.(name) ?? '').split(',')[0].trim();
  const proto = header('x-forwarded-proto') || String(req?.protocol || '').trim() || 'http';
  const host = header('x-forwarded-host') || header('host');
  const fromReq = host ? safeHttpOrigin(`${proto}://${host}`) : '';

  // غیرلوکال (staging/prod و NODE_ENV خالی): فقط دامنهٔ عمومی از env — Host/XFH و loopback env رد.
  if (!isLocalDevOrTestEnv(env)) {
    if (fromEnv && !isLoopbackOrigin(fromEnv)) return fromEnv;
    return '';
  }

  // لوکال صریح: اگر env دامنهٔ عمومی باشد همان؛ وگرنه Host غیرلوکال برای اسکن موبایل؛ در نهایت loopback.
  if (fromEnv && !isLoopbackOrigin(fromEnv)) return fromEnv;
  if (fromReq && !isLoopbackOrigin(fromReq)) return fromReq;
  if (fromEnv) return fromEnv;
  return fromReq;
}

export function buildOpenBadgeAssertionUrl(input: { origin?: string; certificateId: string }): string {
  const certificateId = String(input.certificateId || '').trim().toLowerCase();
  const sig = signOpenBadgeAssertion(certificateId);
  if (!certificateId || !sig) return '';
  // path کوتاه‌تر از query بلند → QR خلوت‌تر و اسکن‌پذیرتر
  const path = `/api/v1/internship/open-badges/v/${certificateId}/${sig}`;
  const origin = safeHttpOrigin(input.origin);
  return origin ? `${origin}${path}` : path;
}

/** استعلام عمومی گواهی — بدون سشن LSR و بدون نقش سامانه‌ای. */
export const PUBLIC_CERTIFICATE_INQUIRY_PATH = '/api/v1/internship/open-badges/inquiry';

export function buildPublicCertificateInquiryUrl(input: {
  origin?: string;
  certificateNumber?: string;
} = {}): string {
  const n = normalizeCertificateNumber(input.certificateNumber);
  const path = n
    ? `${PUBLIC_CERTIFICATE_INQUIRY_PATH}?n=${encodeURIComponent(n)}`
    : PUBLIC_CERTIFICATE_INQUIRY_PATH;
  const origin = safeHttpOrigin(input.origin);
  return origin ? `${origin}${path}` : path;
}

function readSigFromText(text: string, pathSig?: string): string {
  const fromPath = String(pathSig || '').trim().toLowerCase();
  if (fromPath) return fromPath;
  const query = text.includes('?') ? text.slice(text.indexOf('?') + 1) : '';
  const params = new URLSearchParams(query);
  return String(params.get('sig') || '').trim().toLowerCase();
}

/** نشانی یا JSON نشان Open Badge را به شناسه گواهی و امضا تبدیل می‌کند. */
export function tryParseOpenBadgeAssertionRef(raw: unknown): OpenBadgeAssertionRef | null {
  const text = String(raw ?? '').trim();
  if (!text) return null;
  if (text.startsWith('{')) {
    try {
      const obj = JSON.parse(text) as Record<string, unknown>;
      const context = String(obj['@context'] ?? '');
      const type = String(obj.type ?? '');
      if (context.includes('openbadges') || type === 'Assertion') {
        return tryParseOpenBadgeAssertionRef(obj.id);
      }
    } catch {
      return null;
    }
  }
  const match = text.match(OPEN_BADGE_ASSERTION_RE);
  if (!match) return null;
  return {
    certificateId: match[1].toLowerCase(),
    sig: readSigFromText(text, match[2]),
  };
}

export function tryParseCertificateQrPayload(raw: unknown): InternshipCertificateQrPayload | null {
  if (raw == null) return null;
  const text = String(raw).trim();
  if (!text) return null;
  try {
    const obj = JSON.parse(text) as Record<string, unknown>;
    const type = String(obj.type ?? obj.نوع ?? '').trim();
    if (type === 'internship_certificate' || type === 'گواهی_کارورزی') {
      const certificateId = String(obj.certificateId ?? obj.id ?? obj.شناسه ?? '').trim();
      const certificateNumber = normalizeCertificateNumber(
        obj.certificateNumber ?? obj.number ?? obj.شماره,
      );
      const studentUserId = String(obj.studentUserId ?? obj.هنرجو ?? '').trim();
      const schoolLocalId = normalizeSchoolLocalId(obj.schoolLocalId ?? obj.کد_مدرسه);
      const sig = String(obj.sig ?? obj.امضا ?? '').trim().toUpperCase();
      if (!certificateId && !certificateNumber) return null;
      return {
        v: 1,
        certificateId,
        certificateNumber,
        studentUserId,
        schoolLocalId,
        sig,
      };
    }
    const v = Number(obj.v ?? obj.نسخه);
    if (v !== 1) return null;
    const certificateId = String(obj.certificateId ?? obj.شناسه ?? '').trim();
    const certificateNumber = normalizeCertificateNumber(obj.certificateNumber ?? obj.شماره);
    const studentUserId = String(obj.studentUserId ?? obj.هنرجو ?? '').trim();
    const schoolLocalId = normalizeSchoolLocalId(obj.schoolLocalId ?? obj.کد_مدرسه);
    const sig = String(obj.sig ?? obj.امضا ?? '').trim().toUpperCase();
    if (!certificateId || !certificateNumber) return null;
    return { v: 1, certificateId, certificateNumber, studentUserId, schoolLocalId, sig };
  } catch {
    return null;
  }
}
