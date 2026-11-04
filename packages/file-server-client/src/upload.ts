import { buildFileUploadConfig } from './config';
import {
  parseFavaUploadResponse,
  isLoginRequiredResponse,
  loginRequiredMessage,
  getFavaUploadFailureMessage,
} from './parse';
import type {
  FileUploadConfig,
  UploadFileToServerOptions,
  UploadFileToServerResult,
  UploadedFileValue,
} from './types';
import { FileUploadError } from './types';

export function buildFileUploadUrl(config: FileUploadConfig): string {
  const base = config.baseUrl.replace(/\/+$/, '');
  const prefix = (config.uploadPathPrefix ?? '/core-api/v1/idm-panel/files-upload').replace(/\/+$/, '');
  const bucket = encodeURIComponent(config.bucket);
  if (!base) {
    const path = `${prefix}/${bucket}`;
    return config.baseOnPersonal === true ? `${path}?baseOnPersonal=true` : path;
  }
  const url = new URL(`${base}${prefix}/${bucket}`);
  if (config.baseOnPersonal === true) {
    url.searchParams.set('baseOnPersonal', 'true');
  }
  return url.toString();
}

export async function uploadFileToServer(
  options: UploadFileToServerOptions,
): Promise<UploadFileToServerResult> {
  const { file, headers, signal } = options;
  if (!(file instanceof File) || file.size <= 0) {
    throw new FileUploadError('فایل معتبر انتخاب نشده است.', 'validation');
  }

  const config = buildFileUploadConfig(options.config);
  const url = buildFileUploadUrl(config);
  const body = new FormData();
  body.append('file', file, file.name);

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      body,
      credentials: 'include',
      headers: { ...headers },
      signal,
    });
  } catch (err) {
    throw new FileUploadError('ارتباط با سرور فایل برقرار نشد.', 'network', { cause: err });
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
        : `آپلود ناموفق بود (HTTP ${response.status})`;
    throw new FileUploadError(msg, 'http', { status: response.status, raw: payload });
  }

  if (isLoginRequiredResponse(payload)) {
    throw new FileUploadError(loginRequiredMessage(payload, loginMsgOpts), 'login_required', {
      status: response.status,
      raw: payload,
    });
  }

  const favaFailure = getFavaUploadFailureMessage(payload);
  if (favaFailure) {
    throw new FileUploadError(favaFailure, 'http', { status: response.status, raw: payload });
  }

  const parsed = parseFavaUploadResponse(payload, config.baseUrl);
  const value: UploadedFileValue = {
    url: parsed.displayUrl,
    storageKey: parsed.storageKey,
    name: file.name,
    size: file.size,
    mimeType: file.type || undefined,
  };

  return { value, raw: payload };
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
