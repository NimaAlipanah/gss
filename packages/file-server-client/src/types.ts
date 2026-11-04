/** مقدار ذخیره‌شده در formData پس از آپلود موفق به سرور فایل */
export interface UploadedFileValue {
  /** URL نمایش (`file-get`) — برای img / لینک */
  url: string;
  /** نام اصلی فایل روی کلاینت */
  name: string;
  /**
   * کلید ذخیره‌سازی fava همان `Result.filesList[0]`
   * مثال: `f@#DRFB#/users-drive/Uk7w7d4kn5ac/mph0zii6-7a1.jpg`
   */
  storageKey?: string;
  size?: number;
  mimeType?: string;
}

/** محل ذخیرهٔ فایل روی fava */
export type FileUploadTarget = 'app-folder' | 'personal';

export interface FileUploadConfig {
  baseUrl: string;
  /** شناسه باکت در URL آپلود (پوشهٔ اپ یا درایو شخصی) */
  bucket: string;
  uploadTarget?: FileUploadTarget;
  /** مسیر API نسبت به baseUrl */
  uploadPathPrefix?: string;
  /** `personal` → true؛ `app-folder` → false */
  baseOnPersonal?: boolean;
}

export interface UploadFileToServerOptions {
  file: File;
  config?: Partial<FileUploadConfig> & { personRandId?: string };
  /** هدرهای اضافه (مثلاً Authorization) */
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

export interface UploadFileToServerResult {
  value: UploadedFileValue;
  /** پاسخ خام سرور برای دیباگ */
  raw: unknown;
}

export interface DeleteFileFromServerOptions {
  /** همان `storageKey` / `Result.filesList[0]` */
  storageKey: string;
  /** مقدار `path` در delete-file — باکت درایو شخصی یا پوشهٔ اپ (همان باکت آپلود) */
  drivePath?: string;
  config?: Partial<FileUploadConfig> & { personRandId?: string };
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

export interface DeleteFileFromServerResult {
  raw: unknown;
  serverMessage?: string;
}

export class FileUploadError extends Error {
  readonly code: 'login_required' | 'network' | 'parse' | 'http' | 'validation';
  readonly status?: number;
  readonly raw?: unknown;

  constructor(
    message: string,
    code: FileUploadError['code'],
    opts?: { status?: number; raw?: unknown; cause?: unknown },
  ) {
    super(message);
    this.name = 'FileUploadError';
    this.code = code;
    this.status = opts?.status;
    this.raw = opts?.raw;
    if (opts?.cause) (this as Error & { cause?: unknown }).cause = opts.cause;
  }
}
