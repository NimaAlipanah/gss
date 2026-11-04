import type { Request, Response } from 'express';

const GATEWAY_PORT = Number(process.env.GATEWAY_PORT) || 4000;
/** آدرس داخلی Gateway برای درخواست‌های batch؛ ترجیحاً localhost تا کوکی/سشن یکسان باشد. */
const GATEWAY_INTERNAL = process.env.GATEWAY_INTERNAL_URL || `http://localhost:${GATEWAY_PORT}`;

export interface BatchRequestItem {
  id: string;
  method: string;
  path: string;
  query?: Record<string, string>;
  body?: unknown;
}

export interface BatchRequestBody {
  requests: BatchRequestItem[];
}

/**
 * با یک درخواست به Gateway چند API از سرویس‌های مختلف فراخوانی می‌شود و نتیجه‌ها با هم ترکیب برمی‌گردد.
 * هر آیتم: id (برای شناسایی در پاسخ)، method، path (مثلاً /api/v1/exam-centers/...)، اختیاری query و body.
 * درخواست‌های داخلی با همان کوکی/سشن کاربر ارسال می‌شوند.
 */
export async function batchHandler(req: Request, res: Response): Promise<void> {
  const body = req.body as BatchRequestBody | undefined;
  console.log('body', body);
  const items = Array.isArray(body?.requests) ? body.requests : [];

  if (items.length === 0) {
    res.status(400).json({
      ok: false,
      error: 'Bad Request',
      message: 'بدن درخواست باید آرایه‌ای از requests با فیلدهای id, method, path داشته باشد.',
    });
    return;
  }

  const cookie = req.headers.cookie;
  const results: Record<string, { status: number; ok: boolean; data?: unknown; error?: string }> = {};

  for (const item of items) {
    const id = item.id ?? item.path;
    const path = String(item.path || '').startsWith('/') ? item.path : `/${item.path}`;
    const method = (String(item.method || 'GET').toUpperCase()) as string;
    const query = item.query && typeof item.query === 'object' ? item.query : {};
    const queryString = Object.keys(query).length
      ? '?' + new URLSearchParams(query).toString()
      : '';
    const url = `${GATEWAY_INTERNAL.replace(/\/+$/, '')}${path}${queryString}`;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (cookie) headers['Cookie'] = cookie;

    let fetchBody: string | undefined;
    if (method !== 'GET' && item.body !== undefined) {
      fetchBody = typeof item.body === 'string' ? item.body : JSON.stringify(item.body);
    }

    try {
      const out = await fetch(url, {
        method,
        headers,
        body: fetchBody,
      });
      const contentType = out.headers.get('content-type') || '';
      let data: unknown;
      const text = await out.text();
      if (contentType.includes('application/json') && text) {
        try {
          data = JSON.parse(text);
        } catch {
          data = { raw: text };
        }
      } else {
        data = text ? { raw: text } : undefined;
      }
      results[id] = {
        status: out.status,
        ok: out.ok,
        data,
        ...(out.ok ? {} : { error: (data as { message?: string })?.message ?? out.statusText }),
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      results[id] = {
        status: 502,
        ok: false,
        error: message,
      };
    }
  }

  res.json({ ok: true, results });
}
