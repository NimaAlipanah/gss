import { resolveFileDisplayUrl, type UploadedFileValue } from '@integrated-systems/file-server-client';
import { getInternshipFileUploadBaseUrl } from '../config/fileUpload';

/** متای فایل رضایت‌نامه پس از آپلود fava */
export type InternshipConsentFileMeta = {
  url: string;
  storageKey?: string;
  name?: string;
  size?: number;
  mimeType?: string;
  favaDrivePath?: string;
  sizeLabel?: string;
};

export function internshipConsentFilePresent(v: unknown): v is InternshipConsentFileMeta {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return false;
  const url = String((v as InternshipConsentFileMeta).url ?? '').trim();
  return url.length > 0;
}

export function getInternshipUploadedFileDisplayUrl(storedUrl: string | null | undefined): string | null {
  const u = String(storedUrl ?? '').trim();
  if (!u) return null;
  return resolveFileDisplayUrl(u, getInternshipFileUploadBaseUrl());
}

export function consentMetaFromFavaUpload(
  uploaded: UploadedFileValue,
  sourceFile: File,
  favaDrivePath?: string,
): InternshipConsentFileMeta {
  const kb = Math.max(1, Math.round(sourceFile.size / 1024));
  return {
    url: String(uploaded.url ?? '').trim(),
    storageKey: uploaded.storageKey,
    name: sourceFile.name,
    size: sourceFile.size,
    mimeType: uploaded.mimeType || sourceFile.type || '',
    ...(favaDrivePath ? { favaDrivePath } : {}),
    sizeLabel: `${kb}KB`,
  };
}

export function validateInternshipConsentFileBeforeUpload(
  file: File,
  maxBytes: number,
): string | null {
  const allowed = ['application/pdf', 'image/jpeg', 'image/png'];
  const extension = String(file.name || '').split('.').pop()?.toLowerCase() ?? '';
  const allowedExtensions = ['pdf', 'jpg', 'jpeg', 'png'];
  if (!allowed.includes(file.type) && !allowedExtensions.includes(extension)) {
    return 'فرمت فایل باید PDF، JPG یا PNG باشد';
  }
  if (file.size > maxBytes) {
    const kb = Math.max(1, Math.round(maxBytes / 1024));
    return `حجم فایل رضایت‌نامه باید حداکثر ${kb} کیلوبایت باشد`;
  }
  return null;
}
