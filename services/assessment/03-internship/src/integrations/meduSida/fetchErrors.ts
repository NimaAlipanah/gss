/** پیام یکسان خطای ارتباط با سیدا — بدون اشاره به «ظرفیت». */
export const SIDA_SCHOOL_SERVICE_CONNECTION_ERROR_FA = 'خطا در ارتباط با سرویس مدرسه';

/** تبدیل خطای fetch/undici به پیام یکسان برای UI (بدون اشاره به ظرفیت). */
export function meduSidaFetchError(
  e: unknown,
  fallback = SIDA_SCHOOL_SERVICE_CONNECTION_ERROR_FA,
): Error {
  if ((e as Error).name === 'AbortError') {
    return new Error(SIDA_SCHOOL_SERVICE_CONNECTION_ERROR_FA);
  }
  const cause = (e as Error & { cause?: { code?: string; reason?: string } }).cause;
  if (cause?.code === 'ERR_TLS_CERT_ALTNAME_INVALID') {
    return new Error(SIDA_SCHOOL_SERVICE_CONNECTION_ERROR_FA);
  }
  const msg = (e as Error).message || '';
  if (msg === 'fetch failed' && cause) {
    return new Error(meduSidaFetchError(cause, fallback).message);
  }
  if (msg === SIDA_SCHOOL_SERVICE_CONNECTION_ERROR_FA) {
    return new Error(msg);
  }
  return new Error(fallback);
}
