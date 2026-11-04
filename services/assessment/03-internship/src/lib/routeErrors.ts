import { randomBytes } from 'crypto';
import type { Request, Response } from 'express';

export type RouteErrorKind =
  | 'business'
  | 'http'
  | 'db_conflict'
  | 'db_unavailable'
  | 'database'
  | 'upstream'
  | 'internal';

export type ClassifiedRouteError = {
  status: number;
  kind: RouteErrorKind;
  /** پیام قابل نمایش به کاربر — بدون جزئیات SQL/stack */
  publicMessage: string;
};

const PERSIAN_TEXT = /[\u0600-\u06FF]/;

/** unique_violation / deadlock / serialization / lock_not_available — با تلاش مجدد حل می‌شود */
const PG_RETRYABLE_CODES = new Set(['23505', '40P01', '40001', '55P03']);

/** کلاس‌های SQLSTATE اتصال/منابع/قطع سرور */
const PG_UNAVAILABLE_CLASSES = ['08', '53', '57'];

const NETWORK_ERROR_CODES = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'ETIMEDOUT',
  'ENOTFOUND',
  'EAI_AGAIN',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'EPIPE',
  'UND_ERR_CONNECT_TIMEOUT',
  'UND_ERR_HEADERS_TIMEOUT',
  'UND_ERR_BODY_TIMEOUT',
  'UND_ERR_SOCKET',
]);

const MESSAGE_DB_CONFLICT = 'ثبت هم‌زمان روی همین رکورد رخ داد. لطفاً چند لحظه بعد دوباره تلاش کنید.';
const MESSAGE_UNAVAILABLE =
  'سرویس کارورزی موقتاً در دسترس نیست. لطفاً چند لحظه بعد دوباره تلاش کنید.';
const MESSAGE_UPSTREAM =
  'یکی از سرویس‌های وابسته (HRM / اطلاعات پایه / گردش‌کار) پاسخ نداد. لطفاً چند لحظه بعد دوباره تلاش کنید.';
const MESSAGE_DATABASE = 'خطای پایگاه داده در سرویس کارورزی رخ داد.';
const MESSAGE_INTERNAL = 'خطای داخلی در سرویس کارورزی رخ داد.';

type PgLikeError = {
  code: string;
  detail?: string;
  table?: string;
  column?: string;
  constraint?: string;
  schema?: string;
  where?: string;
  routine?: string;
};

function asRecord(err: unknown): Record<string, unknown> | null {
  return err && typeof err === 'object' ? (err as Record<string, unknown>) : null;
}

export function isPostgresError(err: unknown): err is PgLikeError {
  const rec = asRecord(err);
  if (!rec) return false;
  const code = rec.code;
  return (
    typeof code === 'string' &&
    /^[0-9A-Z]{5}$/.test(code) &&
    ('severity' in rec || 'routine' in rec)
  );
}

function networkCodeOf(err: unknown, depth = 0): string {
  const rec = asRecord(err);
  if (!rec || depth > 3) return '';
  const code = typeof rec.code === 'string' ? rec.code : '';
  if (NETWORK_ERROR_CODES.has(code)) return code;
  return networkCodeOf(rec.cause, depth + 1);
}

function isUpstreamError(err: unknown): boolean {
  if (networkCodeOf(err)) return true;
  const rec = asRecord(err);
  const name = typeof rec?.name === 'string' ? rec.name : '';
  return name === 'AbortError' || name === 'TimeoutError';
}

function explicitHttpStatus(err: unknown): number | null {
  const rec = asRecord(err);
  if (!rec) return null;
  const raw = rec.status ?? rec.statusCode;
  const status = typeof raw === 'number' ? raw : Number(raw);
  return Number.isInteger(status) && status >= 400 && status <= 599 ? status : null;
}

/**
 * پیام‌های اعتبارسنجی بیزینسی این سرویس با `throw new Error('<متن فارسی>')` پرتاب می‌شوند؛
 * خطاهای کتابخانه/زمان اجرا (TypeError, pg, fetch) انگلیسی‌اند و نباید به کاربر برسند.
 */
export function isBusinessRuleError(err: unknown): err is Error {
  if (!(err instanceof Error)) return false;
  if (
    err instanceof TypeError ||
    err instanceof RangeError ||
    err instanceof ReferenceError ||
    err instanceof SyntaxError
  ) {
    return false;
  }
  if (isPostgresError(err) || isUpstreamError(err)) return false;
  return PERSIAN_TEXT.test(err.message);
}

export function classifyRouteError(err: unknown): ClassifiedRouteError {
  const status = explicitHttpStatus(err);
  if (status !== null && !isPostgresError(err)) {
    const message = err instanceof Error ? err.message.trim() : '';
    if (status < 500 && message) {
      return { status, kind: 'http', publicMessage: message };
    }
    return {
      status,
      kind: 'http',
      publicMessage: status === 503 ? MESSAGE_UNAVAILABLE : MESSAGE_INTERNAL,
    };
  }

  if (isPostgresError(err)) {
    if (PG_RETRYABLE_CODES.has(err.code)) {
      return { status: 409, kind: 'db_conflict', publicMessage: MESSAGE_DB_CONFLICT };
    }
    if (PG_UNAVAILABLE_CLASSES.some((cls) => err.code.startsWith(cls))) {
      return { status: 503, kind: 'db_unavailable', publicMessage: MESSAGE_UNAVAILABLE };
    }
    return { status: 500, kind: 'database', publicMessage: MESSAGE_DATABASE };
  }

  if (isUpstreamError(err)) {
    return { status: 503, kind: 'upstream', publicMessage: MESSAGE_UPSTREAM };
  }

  if (isBusinessRuleError(err)) {
    return { status: 409, kind: 'business', publicMessage: err.message.trim() };
  }

  return { status: 500, kind: 'internal', publicMessage: MESSAGE_INTERNAL };
}

function headerValue(req: Request, name: string): string {
  const raw = req.headers[name];
  return String(Array.isArray(raw) ? raw[0] : raw ?? '').trim();
}

export function newErrorId(): string {
  return randomBytes(4).toString('hex');
}

function errorLogFields(err: unknown): Record<string, unknown> {
  const rec = asRecord(err) || {};
  const out: Record<string, unknown> = {
    errorName: err instanceof Error ? err.name : typeof err,
    errorMessage: err instanceof Error ? err.message : String(err),
  };
  if (isPostgresError(err)) {
    out.pg = {
      code: err.code,
      detail: err.detail,
      schema: err.schema,
      table: err.table,
      column: err.column,
      constraint: err.constraint,
      where: err.where,
      routine: err.routine,
    };
  }
  const netCode = networkCodeOf(err);
  if (netCode) out.networkCode = netCode;
  if (typeof rec.code === 'string' && !out.pg && !netCode) out.code = rec.code;
  return out;
}

/**
 * لاگ ساختاریافته + پاسخ یکسان برای هر خطای route.
 * هر پاسخ `errorId` دارد که در لاگ با `[internship-error]` قابل grep است.
 */
export function respondWithRouteError(
  req: Request,
  res: Response,
  err: unknown,
  context?: Record<string, unknown>,
): Response | void {
  const classified = classifyRouteError(err);
  const errorId = newErrorId();
  const user = (req as Request & { user?: { id?: string; activeRole?: string | null } }).user;
  const logLine = {
    errorId,
    at: new Date().toISOString(),
    method: req.method,
    path: req.originalUrl || req.url,
    status: classified.status,
    kind: classified.kind,
    userId: user?.id || headerValue(req, 'x-user-id') || null,
    activeRole: user?.activeRole || headerValue(req, 'x-active-role') || null,
    orgPath: headerValue(req, 'x-organ-path') || null,
    ...(context ? { context } : {}),
    ...errorLogFields(err),
  };

  if (classified.kind === 'business' || (classified.kind === 'http' && classified.status < 500)) {
    console.warn(`[internship-error] ${JSON.stringify(logLine)}`);
  } else {
    console.error(`[internship-error] ${JSON.stringify(logLine)}`);
    console.error(err);
  }

  if (res.headersSent) return;
  const showId = classified.status >= 500 || classified.kind === 'db_conflict';
  res.setHeader('X-Error-Id', errorId);
  return res.status(classified.status).json({
    ok: false,
    message: showId
      ? `${classified.publicMessage} (کد پیگیری: ${errorId})`
      : classified.publicMessage,
    errorId,
    errorKind: classified.kind,
  });
}
