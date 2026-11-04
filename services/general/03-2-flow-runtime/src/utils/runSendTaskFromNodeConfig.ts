/**
 * اجرای تسک ارسال (task.send) — فراخوانی واقعی HTTP بر اساس config نود.
 * - endpoint: مسیر نسبی (نسبت به baseUrl) یا مطلق (http...)
 * - جایگزینی :id در endpoint با subjectId نمونه
 * - body از context (formData یا مسیر دلخواه) یا config.body
 * - timeout و ذخیرهٔ پاسخ در lastSent
 */

const DEFAULT_TIMEOUT_MS = 15_000;
const MAX_RESPONSE_BODY_LOG = 2000;

export interface SendNodeConfig {
  endpoint?: string;
  method?: string;
  /** کلید مسیر در context برای body درخواست (مثلاً "formData"). اگر نباشد از body استفاده می‌شود. */
  bodyFromContext?: string;
  /** بدنهٔ ثابت برای درخواست (وقتی bodyFromContext نباشد یا به‌عنوان fallback) */
  body?: Record<string, unknown>;
  /** در صورت خطای HTTP هم advance شود (پیش‌فرض: false) */
  continueOnError?: boolean;
  /** timeout به میلی‌ثانیه */
  timeoutMs?: number;
  [key: string]: unknown;
}

export interface RunSendTaskFromNodeConfigInput {
  config: SendNodeConfig;
  /** context نمونه فلو (برای body از formData و غیره) */
  context: Record<string, unknown>;
  /** برای جایگزینی :id در endpoint */
  subjectId?: string;
  /** base URL وقتی endpoint نسبی است (مثلاً از env FLOW_RUNTIME_SEND_BASE_URL) */
  baseUrl?: string;
}

export interface RunSendTaskFromNodeConfigResult {
  success: boolean;
  error?: string;
  code?: string;
  outputVars?: Record<string, unknown>;
}

function resolveUrl(endpoint: string, baseUrl: string | undefined): string {
  const trimmed = endpoint.trim();
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  const base = (baseUrl || '').replace(/\/$/, '');
  const path = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return base ? `${base}${path}` : path;
}

function replacePathParams(url: string, subjectId: string | undefined): string {
  if (subjectId == null) return url;
  return url.replace(/:id\b/g, encodeURIComponent(String(subjectId)));
}

/** هدرهای task.send — شامل secret داخلی برای callback سرویس‌های محصول */
export function buildSendTaskHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  const secret = (process.env.FLOW_RUNTIME_INTERNAL_SECRET || '').trim();
  if (secret) {
    headers['x-internal-secret'] = secret;
  }
  return headers;
}

export async function runSendTaskFromNodeConfig(
  input: RunSendTaskFromNodeConfigInput
): Promise<RunSendTaskFromNodeConfigResult> {
  const { config, context, subjectId, baseUrl } = input;
  const endpoint = config.endpoint as string | undefined;
  const method = ((config.method as string) || 'POST').toUpperCase();
  const continueOnError = config.continueOnError === true;
  const timeoutMs = typeof config.timeoutMs === 'number' ? config.timeoutMs : DEFAULT_TIMEOUT_MS;

  const lastSent: Record<string, unknown> = {
    at: new Date().toISOString(),
  };
  if (config.endpoint != null) lastSent.endpoint = config.endpoint;
  if (config.method != null) lastSent.method = method;
  if (config.message != null) lastSent.message = config.message;
  if (config.assignedRole != null) lastSent.assignedRole = config.assignedRole;

  if (!endpoint || !endpoint.trim()) {
    return { success: true, outputVars: { lastSent } };
  }

  const resolvedUrl = replacePathParams(resolveUrl(endpoint, baseUrl), subjectId);
  if (!resolvedUrl.startsWith('http')) {
    // پایهٔ URL تنظیم نشده — فراخوانی انجام نمی‌شود، فقط lastSent ثبت و advance انجام می‌شود (سازگار با رفتار قبلی)
    return { success: true, outputVars: { lastSent } };
  }

  let body: string | undefined;
  const bodyFromContextKey = config.bodyFromContext as string | undefined;
  if (bodyFromContextKey && context[bodyFromContextKey] != null) {
    body = JSON.stringify(context[bodyFromContextKey]);
  } else if (config.body && typeof config.body === 'object') {
    body = JSON.stringify(config.body);
  } else if (context.formData != null) {
    body = JSON.stringify(context.formData);
  }

  const headers = buildSendTaskHeaders();

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(resolvedUrl, {
      method,
      headers,
      body: body,
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    const contentType = res.headers.get('content-type') || '';
    let responseBody: unknown = null;
    const text = await res.text();
    if (text) {
      try {
        responseBody = contentType.includes('application/json') ? JSON.parse(text) : text;
      } catch {
        responseBody = text.length <= MAX_RESPONSE_BODY_LOG ? text : text.slice(0, MAX_RESPONSE_BODY_LOG) + '…';
      }
    }
    lastSent.responseStatus = res.status;
    lastSent.responseBody = responseBody;

    if (!res.ok && !continueOnError) {
      return {
        success: false,
        error: `درخواست ناموفق: ${res.status} ${res.statusText}`,
        code: 'SEND_HTTP_ERROR',
        outputVars: { lastSent },
      };
    }
    return { success: true, outputVars: { lastSent } };
  } catch (err) {
    clearTimeout(timeoutId);
    const message = err instanceof Error ? err.message : String(err);
    lastSent.error = message;
    if (err instanceof Error && err.name === 'AbortError') {
      lastSent.error = 'زمان درخواست به پایان رسید (timeout)';
    }
    if (!continueOnError) {
      return {
        success: false,
        error: lastSent.error as string,
        code: 'SEND_HTTP_ERROR',
        outputVars: { lastSent },
      };
    }
    return { success: true, outputVars: { lastSent } };
  }
}
