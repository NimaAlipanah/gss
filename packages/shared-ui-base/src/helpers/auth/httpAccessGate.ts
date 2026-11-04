export const DEFAULT_FORBIDDEN_MESSAGE_FA = 'شما به این بخش دسترسی ندارید.';
export const DEFAULT_NOT_FOUND_MESSAGE_FA = 'صفحهٔ مورد نظر یافت نشد.';
export const DEFAULT_INTERNAL_SERVER_ERROR_MESSAGE_FA =
  'مشکلی در پردازش درخواست پیش آمده است. لطفاً چند لحظه بعد دوباره تلاش کنید.';
export const DEFAULT_BAD_GATEWAY_MESSAGE_FA =
  'ارتباط با سرویس پشتیبان برقرار نشد. لطفاً چند لحظه بعد دوباره تلاش کنید.';
export const DEFAULT_SERVICE_UNAVAILABLE_MESSAGE_FA =
  'سامانه موقتاً در دسترس نیست یا در حال به‌روزرسانی است. لطفاً بعداً مراجعه کنید.';
export const DEFAULT_GATEWAY_TIMEOUT_MESSAGE_FA =
  'ارتباط با سرور بیش از حد طول کشید. لطفاً اتصال اینترنت خود را بررسی کرده و دوباره تلاش کنید.';

export const FORBIDDEN_PATH = '/403';
export const NOT_FOUND_PATH = '/404';
export const INTERNAL_SERVER_ERROR_PATH = '/500';
export const BAD_GATEWAY_PATH = '/502';
export const SERVICE_UNAVAILABLE_PATH = '/503';
export const GATEWAY_TIMEOUT_PATH = '/504';

export const STANDALONE_ERROR_PATHS = [
  FORBIDDEN_PATH,
  NOT_FOUND_PATH,
  INTERNAL_SERVER_ERROR_PATH,
  BAD_GATEWAY_PATH,
  SERVICE_UNAVAILABLE_PATH,
  GATEWAY_TIMEOUT_PATH,
] as const;

export type HttpServerErrorStatus = 500 | 502 | 503 | 504;

export type HttpForbiddenReporter = (message: string) => void;
export type HttpServerErrorReporter = (input: { status: HttpServerErrorStatus; message: string }) => void;

const SERVER_ERROR_DEFAULTS: Record<HttpServerErrorStatus, string> = {
  500: DEFAULT_INTERNAL_SERVER_ERROR_MESSAGE_FA,
  502: DEFAULT_BAD_GATEWAY_MESSAGE_FA,
  503: DEFAULT_SERVICE_UNAVAILABLE_MESSAGE_FA,
  504: DEFAULT_GATEWAY_TIMEOUT_MESSAGE_FA,
};

const SERVER_ERROR_PATHS: Record<HttpServerErrorStatus, string> = {
  500: INTERNAL_SERVER_ERROR_PATH,
  502: BAD_GATEWAY_PATH,
  503: SERVICE_UNAVAILABLE_PATH,
  504: GATEWAY_TIMEOUT_PATH,
};

let activeForbiddenReporter: HttpForbiddenReporter | null = null;
let activeForbiddenClear: (() => void) | null = null;
let activeServerErrorReporter: HttpServerErrorReporter | null = null;
let forbiddenReportingSuppressedDepth = 0;

export function registerHttpForbiddenReporter(reporter: HttpForbiddenReporter | null): void {
  activeForbiddenReporter = reporter;
}

/** پاک کردن full-page 403 (مثلاً بعد از refresh سشن موفق) */
export function registerHttpForbiddenClear(clear: (() => void) | null): void {
  activeForbiddenClear = clear;
}

export function clearHttpForbiddenReport(): void {
  activeForbiddenClear?.();
}

export function isHttpForbiddenReportingSuppressed(): boolean {
  return forbiddenReportingSuppressedDepth > 0;
}

/** bootstrap سشن / سوییچ نقش — 403 موقت probe نباید gate را latch کند */
export async function runWithHttpForbiddenReportingSuppressed<T>(fn: () => Promise<T>): Promise<T> {
  forbiddenReportingSuppressedDepth += 1;
  try {
    return await fn();
  } finally {
    forbiddenReportingSuppressedDepth -= 1;
  }
}

export function registerHttpServerErrorReporter(reporter: HttpServerErrorReporter | null): void {
  activeServerErrorReporter = reporter;
}

export function reportHttpForbidden(message?: string): void {
  if (forbiddenReportingSuppressedDepth > 0) return;
  activeForbiddenReporter?.(message?.trim() || DEFAULT_FORBIDDEN_MESSAGE_FA);
}

export function reportHttpServerError(status: HttpServerErrorStatus, message?: string): void {
  activeServerErrorReporter?.({
    status,
    message: message?.trim() || SERVER_ERROR_DEFAULTS[status],
  });
}

export function isHttpServerErrorStatus(status: number): status is HttpServerErrorStatus {
  return status === 500 || status === 502 || status === 503 || status === 504;
}

export function serverErrorPathForStatus(status: HttpServerErrorStatus): string {
  return SERVER_ERROR_PATHS[status];
}

export function defaultMessageForServerError(status: HttpServerErrorStatus): string {
  return SERVER_ERROR_DEFAULTS[status];
}

export function isHttpForbiddenError(error: unknown): error is Error & { status: number } {
  return error instanceof Error && (error as Error & { status?: number }).status === 403;
}

export function isHttpServerError(error: unknown): error is Error & { status: HttpServerErrorStatus } {
  return (
    error instanceof Error &&
    isHttpServerErrorStatus((error as Error & { status?: number }).status ?? 0)
  );
}

export function isStandaloneErrorPath(pathname: string): boolean {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  return (STANDALONE_ERROR_PATHS as readonly string[]).includes(normalized);
}
