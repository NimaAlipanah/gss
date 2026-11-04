import { buildFavaFileGetUrl, FAVA_FILES_LIST_PREFIX } from './parse';
import type { UploadedFileValue } from './types';

export function isUploadedFileValue(v: unknown): v is UploadedFileValue {
  if (!v || typeof v !== 'object') return false;
  const o = v as UploadedFileValue;
  return typeof o.url === 'string' && o.url.trim().length > 0 && typeof o.name === 'string';
}

/** نرمال‌سازی مقدار قدیمی (فقط URL رشته) یا آبجکت جزئی */
export function normalizeUploadedFileValue(v: unknown, baseUrl?: string): UploadedFileValue | null {
  if (isUploadedFileValue(v)) {
    return {
      url: resolveFileDisplayUrl(v.url, baseUrl),
      storageKey: v.storageKey,
      name: v.name,
      size: v.size,
      mimeType: v.mimeType,
    };
  }
  if (typeof v === 'string' && v.trim()) {
    const url = resolveFileDisplayUrl(v.trim(), baseUrl);
    const name = url.split('/').pop() || 'file';
    const storageKey =
      v.includes('users-drive/') || v.startsWith(FAVA_FILES_LIST_PREFIX) ? v.trim() : undefined;
    return { url, name, storageKey };
  }
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    const storageKey =
      typeof o.storageKey === 'string' && o.storageKey.trim() ? o.storageKey.trim() : undefined;
    const urlRaw =
      typeof o.url === 'string'
        ? o.url
        : typeof o.fileUrl === 'string'
          ? o.fileUrl
          : typeof o.path === 'string'
            ? o.path
            : storageKey
              ? storageKey
              : null;
    if (urlRaw?.trim()) {
      return {
        url: resolveFileDisplayUrl(urlRaw.trim(), baseUrl),
        storageKey: storageKey ?? (urlRaw.includes('users-drive/') ? urlRaw.trim() : undefined),
        name: typeof o.name === 'string' ? o.name : urlRaw.split('/').pop() || 'file',
        size: typeof o.size === 'number' ? o.size : undefined,
        mimeType: typeof o.mimeType === 'string' ? o.mimeType : undefined,
      };
    }
  }
  return null;
}

export function normalizeUploadedFileList(value: unknown, baseUrl?: string): UploadedFileValue[] {
  if (Array.isArray(value)) {
    return value
      .map((item) => normalizeUploadedFileValue(item, baseUrl))
      .filter((x): x is UploadedFileValue => x != null);
  }
  const one = normalizeUploadedFileValue(value, baseUrl);
  return one ? [one] : [];
}

/** URL قابل نمایش در img/a */
export function resolveFileDisplayUrl(url: string, baseUrl?: string): string {
  const u = url.trim();
  if (!u) return u;
  if (/^https?:\/\//i.test(u) || u.startsWith('blob:') || u.startsWith('data:')) return u;
  const base = String(baseUrl ?? '').replace(/\/+$/, '');
  if (u.includes('users-drive/') || u.startsWith(FAVA_FILES_LIST_PREFIX)) {
    if (base) return buildFavaFileGetUrl(base, u);
    return u;
  }
  if (!base) return u;
  if (u.includes('/file-get/')) {
    return u.startsWith('/') ? `${base}${u}` : `${base}/${u}`;
  }
  return u.startsWith('/') ? `${base}${u}` : `${base}/${u}`;
}

export function isImageUploadedFile(file: UploadedFileValue): boolean {
  const mime = String(file.mimeType ?? '').toLowerCase();
  if (mime.startsWith('image/')) return true;
  return /\.(png|jpe?g|gif|webp|svg|bmp|ico)(\?|$)/i.test(file.url) || /\.(png|jpe?g|gif|webp)(\?|$)/i.test(file.name);
}
