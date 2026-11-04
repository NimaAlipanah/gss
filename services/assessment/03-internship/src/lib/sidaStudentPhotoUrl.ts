const SIDA_STUDENT_IMAGE_BASE = (
  process.env.SIDA_STUDENT_IMAGE_BASE_URL || 'https://sida.medu.ir/ImageStudent/no/no'
).replace(/\/+$/, '');

/**
 * سیدا گاهی برای «بدون عکس» تصویر پیش‌فرض خیلی کوچک با HTTP 200 برمی‌گرداند.
 * زیر این حد را عکس واقعی نمی‌دانیم → گواهی تمپلت خالی نشان می‌دهد.
 */
export const SIDA_MIN_REAL_PHOTO_BYTES = 2_500;

/** کد ملی برای نام فایل عکس سیدا — به‌صورت عدد بدون صفر ابتدایی */
export function formatNationalCodeForSidaPhoto(nationalCode: string): string {
  const digits = String(nationalCode ?? '').replace(/\D/g, '');
  if (!digits) return '';
  const normalized = String(Number(digits));
  if (!normalized || normalized === '0') return '';
  return normalized;
}

/** آیا بافر شبیه عکس واقعی دانش‌آموز است (نه placeholder خالی سیدا) */
export function isLikelyRealSidaStudentPhoto(
  body: ArrayBuffer | Buffer | Uint8Array,
  contentType?: string | null,
): boolean {
  const ct = String(contentType ?? '').split(';')[0]?.trim().toLowerCase() || '';
  if (ct && !ct.startsWith('image/')) return false;
  const len =
    typeof (body as Buffer).byteLength === 'number'
      ? (body as Buffer).byteLength
      : (body as ArrayBuffer).byteLength;
  return len >= SIDA_MIN_REAL_PHOTO_BYTES;
}

/** عکس دانش‌آموز در سامانه سیدا — schoolId/local_id مدرسه + کد ملی */
export function buildSidaStudentPhotoUrl(
  schoolLocalId: string | number | null | undefined,
  nationalCode: string,
): string | null {
  const school = String(schoolLocalId ?? '').trim();
  const rawDigits = String(nationalCode ?? '').replace(/\D/g, '');
  const nat = formatNationalCodeForSidaPhoto(nationalCode);
  if (!school || !/^\d+$/.test(school) || !nat || rawDigits.length > 10) return null;
  return `${SIDA_STUDENT_IMAGE_BASE}/${school}/${nat}.jpg`;
}

/** URL same-origin برای پروکسی عکس سیدا (مرورگر مستقیم به CDN دسترسی ندارد) */
export function buildInternshipStudentPortraitProxyUrl(
  schoolLocalId: string | number | null | undefined,
  nationalCode: string,
): string | null {
  if (!buildSidaStudentPhotoUrl(schoolLocalId, nationalCode)) return null;
  const school = String(schoolLocalId ?? '').trim();
  const sp = new URLSearchParams();
  sp.set('schoolLocalId', school);
  sp.set('nationalCode', nationalCode);
  return `/api/v1/internship/student-portraits/sida?${sp.toString()}`;
}

/** مسیر نسبی برای internshipApiFetch در فرانت */
export function buildInternshipStudentPortraitProxyPath(
  schoolLocalId: string | number | null | undefined,
  nationalCode: string,
): string | null {
  if (!buildSidaStudentPhotoUrl(schoolLocalId, nationalCode)) return null;
  const school = String(schoolLocalId ?? '').trim();
  const sp = new URLSearchParams();
  sp.set('schoolLocalId', school);
  sp.set('nationalCode', nationalCode);
  return `/student-portraits/sida?${sp.toString()}`;
}

/**
 * استعلام وجود عکس واقعی در سیدا — 404 یا placeholder کوچک = ندارد.
 * برای print-data تا بدون عکس، تمپلت خالی گواهی نشان داده شود.
 */
export async function probeSidaStudentPhotoExists(
  schoolLocalId: string | number | null | undefined,
  nationalCode: string,
): Promise<boolean> {
  const upstream = buildSidaStudentPhotoUrl(schoolLocalId, nationalCode);
  if (!upstream) return false;
  try {
    const res = await fetch(upstream, {
      signal: AbortSignal.timeout(12_000),
      headers: { Accept: 'image/*' },
    });
    if (!res.ok) return false;
    const contentType = res.headers.get('content-type');
    const body = Buffer.from(await res.arrayBuffer());
    return isLikelyRealSidaStudentPhoto(body, contentType);
  } catch {
    return false;
  }
}

export type SidaPhotoFetchOutcome =
  | { status: 'ok'; dataUrl: string }
  | { status: 'missing' }
  | { status: 'unreachable' };

/** عکس واقعی، placeholder، یا قطع بودن مسیر سیدا را از هم جدا می‌کند. */
export async function fetchSidaStudentPhotoOutcome(
  schoolLocalId: string | number | null | undefined,
  nationalCode: string,
): Promise<SidaPhotoFetchOutcome> {
  const upstream = buildSidaStudentPhotoUrl(schoolLocalId, nationalCode);
  if (!upstream) return { status: 'missing' };
  try {
    const res = await fetch(upstream, {
      signal: AbortSignal.timeout(20_000),
      headers: { Accept: 'image/*' },
    });
    if (!res.ok) return { status: 'missing' };
    const contentType =
      (res.headers.get('content-type') || 'image/jpeg').split(';')[0]?.trim() || 'image/jpeg';
    const body = Buffer.from(await res.arrayBuffer());
    if (!isLikelyRealSidaStudentPhoto(body, contentType)) return { status: 'missing' };
    return { status: 'ok', dataUrl: `data:${contentType};base64,${body.toString('base64')}` };
  } catch {
    return { status: 'unreachable' };
  }
}

/** دریافت عکس از سیدا و تبدیل به data URL — برای چاپ گواهی */
export async function fetchSidaStudentPhotoDataUrl(
  schoolLocalId: string | number | null | undefined,
  nationalCode: string,
): Promise<string | null> {
  const outcome = await fetchSidaStudentPhotoOutcome(schoolLocalId, nationalCode);
  return outcome.status === 'ok' ? outcome.dataUrl : null;
}
