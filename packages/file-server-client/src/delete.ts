import { buildFileUploadConfig } from './config';
import { DELETE_FILE_API_PATH } from './env';
import {
  ensureFavaFilesListStorageKey,
  isLoginRequiredResponse,
  loginRequiredMessage,
  parseFavaDeleteResponse,
} from './parse';
import type { DeleteFileFromServerOptions, DeleteFileFromServerResult } from './types';
import { FileUploadError } from './types';

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

export function buildFileDeleteUrl(baseUrl: string): string {
  const base = baseUrl.replace(/\/+$/, '');
  if (!base) return DELETE_FILE_API_PATH;
  return `${base}${DELETE_FILE_API_PATH}`;
}

/**
 * حذف فایل در fava (انتقال به سطل بازیافت) — همان `POST .../delete-file` در ta.edus.ir.
 * بدنه: `{ file: { id: storageKey }, path: driveBucket }`
 */
export async function deleteFileFromServer(
  options: DeleteFileFromServerOptions,
): Promise<DeleteFileFromServerResult> {
  const storageKey = String(options.storageKey ?? '').trim();
  if (!storageKey) {
    throw new FileUploadError('کلید فایل برای حذف مشخص نشده است.', 'validation');
  }

  const config = buildFileUploadConfig(options.config);
  const drivePath = String(options.drivePath ?? options.config?.bucket ?? config.bucket).trim();
  if (!drivePath) {
    throw new FileUploadError('مسیر درایو (path) برای حذف فایل مشخص نیست.', 'validation');
  }

  const url = buildFileDeleteUrl(config.baseUrl);
  const fileId = ensureFavaFilesListStorageKey(storageKey);
  const body = JSON.stringify({ file: { id: fileId }, path: drivePath });

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json; charset=UTF-8',
        ...options.headers,
      },
      body,
      signal: options.signal,
    });
  } catch (err) {
    throw new FileUploadError('ارتباط با سرور فایل برای حذف برقرار نشد.', 'network', {
      cause: err,
    });
  }

  let payload: unknown = null;
  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
  } else {
    const text = await response.text().catch(() => '');
    payload = text || null;
  }

  const loginMsgOpts = { uploadBaseUrl: config.baseUrl };

  if (!response.ok) {
    if (isLoginRequiredResponse(payload)) {
      throw new FileUploadError(loginRequiredMessage(payload, loginMsgOpts), 'login_required', {
        status: response.status,
        raw: payload,
      });
    }
    const msg =
      isRecord(payload) && typeof payload.message === 'string'
        ? payload.message
        : `حذف فایل ناموفق بود (HTTP ${response.status})`;
    throw new FileUploadError(msg, 'http', { status: response.status, raw: payload });
  }

  if (isLoginRequiredResponse(payload)) {
    throw new FileUploadError(loginRequiredMessage(payload, loginMsgOpts), 'login_required', {
      status: response.status,
      raw: payload,
    });
  }

  const parsed = parseFavaDeleteResponse(payload);
  if (!parsed.done) {
    const msg = parsed.serverMessage || 'حذف فایل در سرور فایل تأیید نشد.';
    throw new FileUploadError(msg, 'parse', { raw: payload });
  }

  return { raw: payload, serverMessage: parsed.serverMessage };
}
