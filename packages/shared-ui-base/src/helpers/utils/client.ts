import {
  DEFAULT_FORBIDDEN_MESSAGE_FA,
  isHttpServerErrorStatus,
  reportHttpForbidden,
  reportHttpServerError,
} from '../auth/httpAccessGate';

export type FetchJsonOptions = RequestInit & {
  /** برای bootstrap سشن یا probeهای دسترسی — full-page خطا فعال نشود */
  skipAccessGate?: boolean;
  /** GET با 403 پیش‌فرض gate نمی‌زند؛ برای navigation صریح true کن */
  accessGateOnGet403?: boolean;
};

export async function fetchJson<T>(url: string, options?: FetchJsonOptions): Promise<T> {
  const { skipAccessGate, accessGateOnGet403, ...requestOptions } = options ?? {};
  const method = (requestOptions.method ?? 'GET').toUpperCase();
  const requestInit: RequestInit = { cache: 'no-store', credentials: 'include', ...requestOptions };
  let res = await fetch(url, requestInit);
  if (res.status === 304 && method === 'GET') {
    res = await fetch(url, { ...requestInit, cache: 'reload' });
  }
  if (res.status === 403) {
    let message = DEFAULT_FORBIDDEN_MESSAGE_FA;
    try {
      const body = await res.clone().json();
      const parsed = (body as { message?: string }).message;
      if (parsed?.trim()) message = parsed.trim();
    } catch {
      // ignore parse errors — default message
    }
    const reportForbidden =
      !skipAccessGate && (method !== 'GET' || accessGateOnGet403 === true);
    if (reportForbidden) {
      reportHttpForbidden(message);
    }
    const err = new Error(message);
    (err as Error & { status: number }).status = 403;
    throw err;
  }
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({ message: res.statusText }));
    const msg = (errBody as { message?: string }).message || res.statusText;
    if (!skipAccessGate && method === 'GET' && isHttpServerErrorStatus(res.status)) {
      reportHttpServerError(res.status, msg);
    }
    const err = new Error(msg);
    (err as Error & { status: number }).status = res.status;
    throw err;
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}
