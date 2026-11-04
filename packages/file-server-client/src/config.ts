import { resolveUploadBucket } from './bucket';
import {
  FILE_UPLOAD_API_PATH,
  getFileServerBaseUrl,
  getFileUploadTarget,
} from './env';
import type { FileUploadConfig } from './types';

export function buildFileUploadConfig(
  overrides?: Partial<FileUploadConfig> & { personRandId?: string },
): FileUploadConfig {
  const uploadTarget = overrides?.uploadTarget ?? getFileUploadTarget();
  const bucket =
    String(overrides?.bucket ?? '').trim() ||
    resolveUploadBucket({
      personRandId: overrides?.personRandId,
      uploadTarget,
    });

  return {
    baseUrl: getFileServerBaseUrl(overrides?.baseUrl),
    bucket,
    uploadTarget,
    uploadPathPrefix: overrides?.uploadPathPrefix ?? FILE_UPLOAD_API_PATH,
    baseOnPersonal: overrides?.baseOnPersonal ?? uploadTarget === 'personal',
  };
}
