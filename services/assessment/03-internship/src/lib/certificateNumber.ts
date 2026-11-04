import { createHash } from 'node:crypto';
import { currentShamsiYear } from './shamsiCalendar.js';

const SEGMENT_LEN = 8;

function stableSegment(value: string, salt = ''): string {
  const raw = `${String(value || '').trim()}\0${salt}`;
  return createHash('sha256').update(raw, 'utf8').digest('hex').slice(0, SEGMENT_LEN).toUpperCase();
}

/**
 * کد گواهینامه: CERT-{سال شمسی}-{۸ هش پروفایل}-{۸ هش هنرجو}
 * شناسهٔ TDA مثل `tda:1nnbsokwsh.bf7` نباید خام در شماره بیاید (پسوند `.xxx` تصادم می‌سازد).
 */
export function buildInternshipCertificateNumber(
  profileId: string,
  studentUserId: string,
  attempt = 0,
): string {
  const year = currentShamsiYear();
  const disambiguator = attempt > 0 ? String(attempt) : '';
  return `CERT-${year}-${stableSegment(profileId)}-${stableSegment(studentUserId, disambiguator)}`;
}
