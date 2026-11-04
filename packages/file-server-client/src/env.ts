import type { FileUploadTarget } from './types';

/**
 * پیش‌فرض production: همان origin (مسیر نسبی /core-api/...).
 * در dev با `VITE_FILE_SERVER_USE_DEV_PROXY=true` به پروکسی vite می‌رود.
 * برای آپلود مستقیم به fava در dev: `VITE_FILE_SERVER_BASE_URL=https://fava.edus.ir`
 */
export const DEFAULT_FILE_SERVER_BASE_URL = '';
/** پوشهٔ مشترک اپلیکیشن روی fava */
export const DEFAULT_FILE_UPLOAD_APP_FOLDER = 'FILESmeduF1F2F1';
export const FILE_UPLOAD_API_PATH = '/core-api/v1/idm-panel/files-upload';
export const DELETE_FILE_API_PATH = '/core-api/v1/idm-panel/delete-file';

type ViteEnv = {
  VITE_FILE_SERVER_BASE_URL?: string;
  /**
   * فقط dev: درخواست‌های فایل به همان origin (مثلاً localhost + proxy vite) تا CORS و کوکی درست شود.
   * مقدار: `true` | `1`
   */
  VITE_FILE_SERVER_USE_DEV_PROXY?: string;
  /** @deprecated از VITE_FILE_UPLOAD_APP_FOLDER استفاده کنید */
  VITE_FILE_UPLOAD_BUCKET?: string;
  VITE_FILE_UPLOAD_APP_FOLDER?: string;
  /** `app-folder` | `personal` */
  VITE_FILE_UPLOAD_TARGET?: string;
  DEV?: boolean;
  PROD?: boolean;
};

function readViteEnv(): ViteEnv | undefined {
  try {
    return (import.meta as ImportMeta & { env?: ViteEnv }).env;
  } catch {
    return undefined;
  }
}

function trimUrl(url: string): string {
  return url.replace(/\/+$/, '');
}

function useDevProxyBaseUrl(env: ViteEnv | undefined): boolean {
  if (!env?.DEV) return false;
  const raw = String(env.VITE_FILE_SERVER_USE_DEV_PROXY ?? '')
    .trim()
    .toLowerCase();
  return raw === 'true' || raw === '1' || raw === 'yes';
}

export function getFileServerBaseUrl(override?: string): string {
  const fromArg = String(override ?? '').trim();
  if (fromArg === '.' || fromArg === 'same-origin') return '';
  if (fromArg) return trimUrl(fromArg);
  const env = readViteEnv();
  if (useDevProxyBaseUrl(env)) return '';
  const fromEnv = String(env?.VITE_FILE_SERVER_BASE_URL ?? '').trim();
  if (fromEnv === '.' || fromEnv === 'same-origin') return '';
  if (fromEnv) return trimUrl(fromEnv);
  return DEFAULT_FILE_SERVER_BASE_URL;
}

export function getFileUploadTarget(override?: FileUploadTarget): FileUploadTarget {
  if (override) return override;
  const env = readViteEnv();
  const raw = String(env?.VITE_FILE_UPLOAD_TARGET ?? 'app-folder')
    .trim()
    .toLowerCase();
  if (raw === 'personal' || raw === 'user' || raw === 'drive' || raw === 'users-drive') {
    return 'personal';
  }
  return 'app-folder';
}

export function getFileUploadAppFolder(override?: string): string {
  const fromArg = String(override ?? '').trim();
  if (fromArg) return fromArg;
  const env = readViteEnv();
  const fromEnv = String(
    env?.VITE_FILE_UPLOAD_APP_FOLDER ?? env?.VITE_FILE_UPLOAD_BUCKET ?? '',
  ).trim();
  if (fromEnv) return fromEnv;
  return DEFAULT_FILE_UPLOAD_APP_FOLDER;
}

/** @deprecated از resolveUploadBucket استفاده کنید */
export function getFileUploadBucket(override?: string): string {
  return getFileUploadAppFolder(override);
}
