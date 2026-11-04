import {
  buildFileUploadConfig,
  deleteFileFromServer,
  extractFavaDrivePathFromStorageKey,
  getFileServerBaseUrl,
  getFileUploadAppFolder,
  getFileUploadTarget,
  resolveUploadBucket,
  uploadFileToServer,
  type FileUploadTarget,
  type UploadFileToServerOptions,
  type UploadedFileValue,
} from '@integrated-systems/file-server-client';

export type { FileUploadTarget, UploadedFileValue };

/** پیش‌فرض کارورزی: درایو شخصی هنرجو/کاربر (مثل عکس prereg) — نه پوشه مشترک FILESmedu… */
const INTERNSHIP_DEFAULT_FILE_UPLOAD_TARGET: FileUploadTarget = 'personal';

function resolveInternshipUploadTarget(): FileUploadTarget {
  const raw = String(import.meta.env.VITE_FILE_UPLOAD_TARGET ?? '').trim();
  if (raw) return getFileUploadTarget();
  return INTERNSHIP_DEFAULT_FILE_UPLOAD_TARGET;
}

function internshipUploadConfig(personRandId?: string) {
  return { personRandId, uploadTarget: resolveInternshipUploadTarget() };
}

/** پیکربندی آپلود — پیش‌فرض personal؛ override با VITE_FILE_UPLOAD_TARGET */
export function getInternshipFileUploadConfig(personRandId?: string) {
  return buildFileUploadConfig(internshipUploadConfig(personRandId));
}

export function getInternshipFileUploadBaseUrl(): string {
  return getFileServerBaseUrl();
}

export function getInternshipFileUploadTarget(): FileUploadTarget {
  return resolveInternshipUploadTarget();
}

export function getInternshipFileUploadAppFolder(): string {
  return getFileUploadAppFolder();
}

export function resolveInternshipUploadBucket(personRandId?: string, bucketOverride?: string): string {
  return resolveUploadBucket({
    personRandId,
    override: bucketOverride,
    uploadTarget: resolveInternshipUploadTarget(),
  });
}

/** آپلود رضایت‌نامه / فایل — همان سرور fava پیش‌ثبت‌نام */
export async function uploadInternshipFileToFava(
  file: File,
  personRandId?: string,
  opts?: Pick<UploadFileToServerOptions, 'headers' | 'signal'>,
) {
  return uploadFileToServer({
    file,
    config: internshipUploadConfig(personRandId),
    ...opts,
  });
}

export async function deleteInternshipFileFromFava(
  storageKey: string,
  drivePath?: string,
  personRandId?: string,
) {
  const path =
    String(drivePath ?? '').trim() ||
    resolveInternshipUploadBucket(personRandId) ||
    extractFavaDrivePathFromStorageKey(storageKey) ||
    '';
  return deleteFileFromServer({
    storageKey,
    drivePath: path,
    config: internshipUploadConfig(personRandId),
  });
}
