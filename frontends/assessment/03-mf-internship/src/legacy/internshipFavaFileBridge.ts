import { FileUploadError, resolveFileDisplayUrl } from '@integrated-systems/file-server-client';
import {
  deleteInternshipFileFromFava,
  getInternshipFileUploadBaseUrl,
  resolveInternshipUploadBucket,
  uploadInternshipFileToFava,
} from '../config/fileUpload';
import { resolveInternshipFavaUploadPersonRandId } from '../utils/internshipFavaUploadActor';

export type InternshipFavaFileBridge = {
  uploadFile: (
    file: File,
    personRandId?: string,
  ) => Promise<{ value: Awaited<ReturnType<typeof uploadInternshipFileToFava>>['value']; favaDrivePath: string }>;
  deleteFile: (storageKey: string, drivePath?: string, personRandId?: string) => Promise<unknown>;
  resolveDisplayUrl: (storedUrl: string) => string;
  FileUploadError: typeof FileUploadError;
};

declare global {
  interface Window {
    __INTERNSHIP_FAVA_FILE__?: InternshipFavaFileBridge;
  }
}

export function mountInternshipFavaFileBridge(): void {
  if (typeof window === 'undefined') return;

  window.__INTERNSHIP_FAVA_FILE__ = {
    uploadFile: async (file, personRandId) => {
      const actorId = resolveInternshipFavaUploadPersonRandId(personRandId);
      const favaDrivePath = resolveInternshipUploadBucket(actorId);
      const { value } = await uploadInternshipFileToFava(file, actorId);
      if (!String(value.url ?? '').trim()) {
        throw new Error('پاسخ آپلود فاقد آدرس فایل بود.');
      }
      return { value, favaDrivePath };
    },
    deleteFile: (storageKey, drivePath, personRandId) => {
      const actorId = resolveInternshipFavaUploadPersonRandId(personRandId);
      return deleteInternshipFileFromFava(storageKey, drivePath, actorId);
    },
    resolveDisplayUrl: (storedUrl) =>
      resolveFileDisplayUrl(String(storedUrl ?? '').trim(), getInternshipFileUploadBaseUrl()),
    FileUploadError,
  };
}
