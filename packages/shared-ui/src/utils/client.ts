import {
  DEFAULT_FORBIDDEN_MESSAGE_FA,
  reportHttpForbidden,
  type FetchJsonOptions,
} from '@integrated-systems/shared-ui-base';

export type { FetchJsonOptions };

export async function fetchJson<T>(url: string, options?: FetchJsonOptions): Promise<T> {
  const { skipAccessGate, ...requestOptions } = options ?? {};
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
    if (!skipAccessGate) {
      reportHttpForbidden(message);
    }
    const err = new Error(message);
    (err as Error & { status: number }).status = 403;
    throw err;
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: res.statusText }));
    const msg = (err as { message?: string }).message || res.statusText;
    throw new Error(msg);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}
