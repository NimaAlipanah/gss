import { FileUploadError, type FileUploadTarget } from './types';
import { getFileUploadAppFolder, getFileUploadTarget } from './env';

export type { FileUploadTarget };

/**
 * تبدیل `rand_id` شخص (همان `persons_ucid` / `username` در SSO) به شناسهٔ users-drive در fava.
 * نمونه: `cll:k7w7d4kn.5ac` → `Uk7w7d4kn5ac`
 */
export function personRandIdToFavaPersonalDriveBucket(personRandId: string): string {
  const id = String(personRandId ?? '').trim();
  if (!id) {
    throw new FileUploadError('شناسه person (rand_id) برای درایو شخصی خالی است.', 'validation');
  }
  const colon = id.indexOf(':');
  const core = colon >= 0 ? id.slice(colon + 1) : id;
  const compact = core.replace(/\./g, '');
  if (!compact) {
    throw new FileUploadError('شناسه person برای ساخت باکت شخصی معتبر نیست.', 'validation');
  }
  return `U${compact}`;
}

export type ResolveUploadBucketOptions = {
  /** `entity.persons.rand_id` — در SSO همان `user.id` / `user.username` */
  personRandId?: string;
  /** فقط برای تست یا override دستی */
  override?: string;
  uploadTarget?: FileUploadTarget;
};

/**
 * تعیین باکت آپلود از env (بدون پرسیدن از کاربر).
 * - `app-folder`: پوشهٔ اپ از `VITE_FILE_UPLOAD_APP_FOLDER` (مثلاً FILESmeduF1F2F1)
 * - `personal`: درایو شخصی از rand_id کاربر لاگین‌شده
 */
export function resolveUploadBucket(options?: ResolveUploadBucketOptions): string {
  const override = String(options?.override ?? '').trim();
  if (override) return override;

  const target = options?.uploadTarget ?? getFileUploadTarget();
  if (target === 'personal') {
    const rid = String(options?.personRandId ?? '').trim();
    if (!rid) {
      throw new FileUploadError(
        'آپلود شخصی نیاز به شناسه person دارد (rand_id از SSO / base-entity). کاربر وارد نشده یا شناسه در دسترس نیست.',
        'validation',
      );
    }
    return personRandIdToFavaPersonalDriveBucket(rid);
  }
  return getFileUploadAppFolder();
}
