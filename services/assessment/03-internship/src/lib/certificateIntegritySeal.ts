/**
 * مهر یکپارچگی گواهی کارورزی — الگوی کارنامه (HMAC روی snapshot).
 * کد عمومی روی برگه چاپ می‌شود؛ دستکاری DOM بدون رمز سرور بی‌اثر است.
 */
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { selectOpenBadgeSecret } from './certificateVerification.js';

export type CertificateSealCanonical = {
  v: 1;
  certificateId: string;
  certificateNumber: string;
  studentUserId: string;
  studentName: string;
  nationalId: string;
  school: string;
  schoolLocalId: string;
  province: string;
  region: string;
  courseTitle: string;
  finalScore: number | null;
  passStatus: string;
  issuedAt: string;
};

export type CertificateIntegrityPublic = {
  publicCode: string;
  contentHash: string;
  issuedAt: string;
};

const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

/**
 * مهر CRT فقط با همان secret نشان عمومی (selectOpenBadgeSecret).
 * رمز ثابت در سورس نداریم — بدون env معتبر، null (confirm-print → 503).
 * CRT روی کاغذ ضد دستکاری DOM است؛ استعلام عمومی شخص ثالث همان Open Badge /inquiry است.
 */
export function certificateSealSecret(env: NodeJS.ProcessEnv = process.env): string | null {
  return selectOpenBadgeSecret(env);
}

export function stableJson(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map((item) => stableJson(item)).join(',')}]`;
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableJson(obj[k])}`).join(',')}}`;
}

export function contentHashOf(canonical: CertificateSealCanonical): string {
  return createHash('sha256').update(stableJson(canonical), 'utf8').digest('hex');
}

export function hmacHex(secret: string, message: string): string {
  return createHmac('sha256', secret).update(message, 'utf8').digest('hex');
}

function encodeCrockford(bytes: Buffer): string {
  let bits = 0;
  let acc = 0;
  let out = '';
  for (const byte of bytes) {
    acc = (acc << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      out += CROCKFORD[(acc >> bits) & 31];
    }
  }
  if (bits > 0) out += CROCKFORD[(acc << (5 - bits)) & 31];
  return out;
}

export function publicCodeFromHmac(hmac: string, attempt = 0): string {
  const bytes = Buffer.from(hmac, 'hex');
  const start = Math.min(Math.max(0, attempt) * 3, Math.max(0, bytes.length - 6));
  const raw = encodeCrockford(bytes.subarray(start, start + 6)).slice(0, 8);
  return `CRT-${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
}

export function compactPublicCode(raw: string): string {
  const cleaned = str(raw)
    .toUpperCase()
    .replace(/[۰-۹]/g, (ch) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(ch)))
    .replace(/[٠-٩]/g, (ch) => String(ch.charCodeAt(0) - 0x0660))
    .replace(/O/g, '0')
    .replace(/I/g, '1')
    .replace(/L/g, '1')
    .replace(/[^0-9A-Z]/g, '');
  const body = cleaned.startsWith('CRT') ? cleaned.slice(3) : cleaned;
  if (body.length !== 8) return '';
  return `CRT-${body.slice(0, 4)}-${body.slice(4, 8)}`;
}

export function hmacMatches(left: string, right: string): boolean {
  const a = Buffer.from(String(left || '').toLowerCase(), 'hex');
  const b = Buffer.from(String(right || '').toLowerCase(), 'hex');
  if (a.length === 0 || a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function buildCertificateSealCanonical(input: {
  certificateId: string;
  certificateNumber: string;
  studentUserId: string;
  studentName: string;
  nationalId: string;
  school: string;
  schoolLocalId: string;
  province: string;
  region: string;
  courseTitle: string;
  finalScore: number | null;
  passStatus: string | null;
  issuedAt: string;
}): CertificateSealCanonical {
  const score =
    input.finalScore == null || !Number.isFinite(Number(input.finalScore))
      ? null
      : Number(input.finalScore);
  return {
    v: 1,
    certificateId: str(input.certificateId).toLowerCase(),
    certificateNumber: str(input.certificateNumber).toUpperCase(),
    studentUserId: str(input.studentUserId),
    studentName: str(input.studentName),
    nationalId: str(input.nationalId).replace(/\D/g, ''),
    school: str(input.school),
    schoolLocalId: str(input.schoolLocalId).replace(/\D/g, ''),
    province: str(input.province),
    region: str(input.region),
    courseTitle: str(input.courseTitle),
    finalScore: score,
    passStatus: str(input.passStatus).toLowerCase(),
    issuedAt: str(input.issuedAt),
  };
}

export function signCertificateCanonical(
  canonical: CertificateSealCanonical,
  secret = certificateSealSecret(),
): { contentHash: string; hmac: string; publicCode: string } | null {
  if (!secret) return null;
  const contentHash = contentHashOf(canonical);
  const hmac = hmacHex(
    secret,
    `certseal|v1|${contentHash}|${canonical.certificateId}|${canonical.certificateNumber}|${canonical.studentUserId}`,
  );
  return {
    contentHash,
    hmac,
    publicCode: publicCodeFromHmac(hmac),
  };
}

export function buildCertificateIntegrityPublic(
  canonical: CertificateSealCanonical,
  secret = certificateSealSecret(),
): CertificateIntegrityPublic | null {
  const signed = signCertificateCanonical(canonical, secret);
  if (!signed) return null;
  return {
    publicCode: signed.publicCode,
    contentHash: signed.contentHash,
    issuedAt: new Date().toISOString(),
  };
}

export function verifyCertificateSealPublicCode(input: {
  canonical: CertificateSealCanonical;
  publicCode: string;
  secret?: string | null;
}): boolean {
  const secret = input.secret === undefined ? certificateSealSecret() : input.secret;
  if (!secret) return false;
  const signed = signCertificateCanonical(input.canonical, secret);
  if (!signed) return false;
  const code = compactPublicCode(input.publicCode);
  if (!code) return false;
  const aliases = [0, 1, 2, 3].map((i) => publicCodeFromHmac(signed.hmac, i));
  return aliases.includes(code);
}
