import { FileUploadError } from './types';

/** پیشوند مسیر در `Result.filesList` — قبل از `users-drive/...` */
export const FAVA_FILES_LIST_PREFIX = 'f@#DRFB#/';

export const FILE_GET_API_PATH = '/core-api/v1/idm-panel/file-get';

const URL_KEY_PRIORITY = [
  'url',
  'fileUrl',
  'fileURL',
  'downloadUrl',
  'downloadURL',
  'path',
  'filePath',
  'link',
  'href',
  'src',
  'location',
  'fileLink',
] as const;

export type ParsedFavaUploadResult = {
  /** URL نمایش/دانلود — `file-get` */
  displayUrl: string;
  /** مقدار خام `filesList[0]` برای ذخیره در بک‌اند */
  storageKey: string;
  serverMessage?: string;
};

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/**
 * `f@#DRFB#/users-drive/bucket/file.jpg` → `users-drive/bucket/file.jpg`
 */
export function normalizeFavaStoragePath(filesListEntry: string): string {
  const raw = filesListEntry.trim();
  if (!raw) return raw;
  if (raw.startsWith(FAVA_FILES_LIST_PREFIX)) {
    return raw.slice(FAVA_FILES_LIST_PREFIX.length);
  }
  if (raw.startsWith('f@#DRFB#')) {
    return raw.replace(/^f@#DRFB#\/?/i, '');
  }
  return raw.replace(/^\/+/, '');
}

/** ساخت URL نمایش مطابق سامانه fava */
export function buildFavaFileGetUrl(baseUrl: string, filesListEntry: string): string {
  const storagePath = normalizeFavaStoragePath(filesListEntry);
  if (!storagePath) {
    throw new FileUploadError('مسیر فایل در پاسخ سرور خالی است.', 'parse');
  }
  const base = baseUrl.replace(/\/+$/, '');
  const path = storagePath.startsWith('/') ? storagePath : `/${storagePath}`;
  if (!base) {
    return `${FILE_GET_API_PATH}${path}`;
  }
  return `${base}${FILE_GET_API_PATH}${path}`;
}

function getFavaResult(payload: unknown): Record<string, unknown> | null {
  if (!isRecord(payload)) return null;
  const result = payload.Result;
  return isRecord(result) ? result : null;
}

function firstFilesListEntry(result: Record<string, unknown>): string | null {
  const list = result.filesList;
  if (!Array.isArray(list) || list.length === 0) return null;
  const first = list[0];
  return typeof first === 'string' && first.trim() ? first.trim() : null;
}

/**
 * پاسخ fava: `needToLogin` یا نبود `filesList` با `IsUserLogin !== true`.
 * توجه: `IsLogin: false` در پاسخ موفق هم دیده می‌شود — معیار نیست.
 */
export function isLoginRequiredResponse(payload: unknown): boolean {
  const result = getFavaResult(payload);
  if (!result) return false;
  if (result.needToLogin === true) return true;
  if (firstFilesListEntry(result)) return false;
  if (result.IsUserLogin === true) return false;
  return result.IsUserLogin === false;
}

export type LoginRequiredMessageOptions = {
  /** همان baseUrl آپلود (مثلاً https://bina.medu.ir یا خالی برای same-origin) */
  uploadBaseUrl?: string;
};

function defaultLoginRequiredMessage(uploadBaseUrl?: string): string {
  const base = String(uploadBaseUrl ?? '').trim().toLowerCase();
  if (!base || base.includes('bina.medu.ir')) {
    return (
      'سرور فایل نشست ورود شما را نپذیرفت (needToLogin). ' +
      'لاگین bina کافی نیست مگر سرویس فایل پشت nginx همان سشن SSO (_lsr) را بشناسد؛ ' +
      'با تیم زیرساخت هماهنگ کنید.'
    );
  }
  return 'برای آپلود فایل باید در سامانه fava.edus.ir وارد شده باشید.';
}

export function loginRequiredMessage(
  payload: unknown,
  options?: LoginRequiredMessageOptions,
): string {
  const result = getFavaResult(payload);
  if (result && isRecord(result.serverMessage) && typeof result.serverMessage.text === 'string') {
    const t = result.serverMessage.text.trim();
    if (t) return t;
  }
  if (isRecord(payload) && typeof payload.message === 'string' && payload.message.trim()) {
    return payload.message.trim();
  }
  return defaultLoginRequiredMessage(options?.uploadBaseUrl);
}

/** پارس قرارداد واقعی fava (`Result.filesList`) */
/** کلید `file.id` در delete-file — همان `Result.filesList[0]` با پیشوند fava */
export function ensureFavaFilesListStorageKey(storageKey: string): string {
  const s = String(storageKey ?? '').trim();
  if (!s) {
    throw new FileUploadError('کلید فایل برای حذف خالی است.', 'validation');
  }
  if (s.startsWith(FAVA_FILES_LIST_PREFIX)) return s;
  if (s.startsWith('f@#DRFB#')) return s;
  const withoutSlash = s.replace(/^\/+/, '');
  if (withoutSlash.startsWith('users-drive/')) {
    return `${FAVA_FILES_LIST_PREFIX}${withoutSlash}`;
  }
  return `${FAVA_FILES_LIST_PREFIX}${withoutSlash}`;
}

/** `users-drive/Uk7w7d4kn5ac/...` → `Uk7w7d4kn5ac` */
export function extractFavaDrivePathFromStorageKey(storageKey: string): string | null {
  const full = ensureFavaFilesListStorageKey(storageKey);
  const normalized = normalizeFavaStoragePath(full);
  const m = /^users-drive\/([^/]+)/i.exec(normalized);
  return m?.[1]?.trim() || null;
}

export type ParsedFavaDeleteResult = {
  done: boolean;
  serverMessage?: string;
};

export function parseFavaDeleteResponse(payload: unknown): ParsedFavaDeleteResult {
  const result = getFavaResult(payload);
  if (!result) {
    throw new FileUploadError('ساختار پاسخ حذف فایل شناخته نشد.', 'parse', { raw: payload });
  }
  const status = typeof result.status === 'string' ? result.status.trim().toLowerCase() : '';
  /** حذف تکراری — فایل قبلاً به سطل بازیافت رفته؛ برای UI همان «حذف شده» است. */
  const done = result.done === true || status === 'in-trash';
  let serverMessage: string | undefined;
  if (isRecord(result.serverMessage) && typeof result.serverMessage.text === 'string') {
    serverMessage = result.serverMessage.text.trim() || undefined;
  }
  return { done, serverMessage };
}

export function parseFavaUploadResponse(payload: unknown, baseUrl: string): ParsedFavaUploadResult {
  const result = getFavaResult(payload);
  if (!result) {
    throw new FileUploadError('ساختار پاسخ سرور فایل شناخته نشد.', 'parse', { raw: payload });
  }
  const storageKey = firstFilesListEntry(result);
  if (!storageKey) {
    const serverErr = getFavaUploadFailureMessage(payload);
    throw new FileUploadError(
      serverErr || 'فایلی در پاسخ آپلود برگردانده نشد.',
      'parse',
      { raw: payload },
    );
  }
  const displayUrl = buildFavaFileGetUrl(baseUrl, storageKey);
  let serverMessage: string | undefined;
  if (isRecord(result.serverMessage) && typeof result.serverMessage.text === 'string') {
    serverMessage = result.serverMessage.text.trim() || undefined;
  }
  return { displayUrl, storageKey, serverMessage };
}

/** پیام خطای fava وقتی HTTP 200 است ولی filesList خالی است */
export function getFavaUploadFailureMessage(payload: unknown): string | null {
  const result = getFavaResult(payload);
  if (!result || firstFilesListEntry(result)) return null;
  if (isRecord(result.serverMessage)) {
    const type = String(result.serverMessage.type ?? '').trim().toLowerCase();
    const text =
      typeof result.serverMessage.text === 'string' ? result.serverMessage.text.trim() : '';
    if (text && (type === 'error' || type === 'warning' || !type)) return text;
  }
  return null;
}

function pickDirectUrl(obj: Record<string, unknown>): string | null {
  for (const key of URL_KEY_PRIORITY) {
    const val = obj[key];
    if (typeof val === 'string' && val.trim()) return val.trim();
  }
  return null;
}

function walkForUrl(node: unknown, depth = 0): string | null {
  if (depth > 8) return null;
  if (typeof node === 'string') {
    const s = node.trim();
    if (/^https?:\/\//i.test(s)) return s;
    if (s.includes('users-drive/') || s.startsWith(FAVA_FILES_LIST_PREFIX)) {
      return s;
    }
    return null;
  }
  if (!isRecord(node)) {
    if (Array.isArray(node)) {
      for (const item of node) {
        const found = walkForUrl(item, depth + 1);
        if (found) return found;
      }
    }
    return null;
  }
  const direct = pickDirectUrl(node);
  if (direct) return direct;
  for (const val of Object.values(node)) {
    const found = walkForUrl(val, depth + 1);
    if (found) return found;
  }
  return null;
}

/**
 * استخراج URL نمایش از پاسخ JSON.
 * اولویت با `Result.filesList` (fava)، سپس URLهای عمومی.
 */
export function extractUploadedFileUrl(payload: unknown, baseUrl: string): string {
  const result = getFavaResult(payload);
  const entry = result ? firstFilesListEntry(result) : null;
  if (entry) {
    return buildFavaFileGetUrl(baseUrl, entry);
  }

  const found = walkForUrl(payload);
  if (!found) {
    throw new FileUploadError('آدرس فایل در پاسخ سرور یافت نشد.', 'parse', { raw: payload });
  }
  if (/^https?:\/\//i.test(found)) return found;
  if (found.includes('users-drive/') || found.startsWith(FAVA_FILES_LIST_PREFIX)) {
    return buildFavaFileGetUrl(baseUrl, found);
  }
  const base = baseUrl.replace(/\/+$/, '');
  const path = found.startsWith('/') ? found : `/${found}`;
  return `${base}${path}`;
}
