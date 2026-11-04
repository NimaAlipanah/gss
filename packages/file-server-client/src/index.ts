export type {
  UploadedFileValue,
  FileUploadConfig,
  UploadFileToServerOptions,
  UploadFileToServerResult,
  DeleteFileFromServerOptions,
  DeleteFileFromServerResult,
} from './types';
export { FileUploadError } from './types';

export {
  DEFAULT_FILE_SERVER_BASE_URL,
  DEFAULT_FILE_UPLOAD_APP_FOLDER,
  FILE_UPLOAD_API_PATH,
  DELETE_FILE_API_PATH,
  getFileServerBaseUrl,
  getFileUploadTarget,
  getFileUploadAppFolder,
  /** @deprecated */
  getFileUploadBucket,
} from './env';
export { buildFileUploadConfig } from './config';
export type { FileUploadTarget } from './types';
export {
  personRandIdToFavaPersonalDriveBucket,
  resolveUploadBucket,
} from './bucket';
export type { ResolveUploadBucketOptions } from './bucket';

export {
  uploadFileToServer,
  buildFileUploadUrl,
} from './upload';

export { deleteFileFromServer, buildFileDeleteUrl } from './delete';

export {
  FAVA_FILES_LIST_PREFIX,
  FILE_GET_API_PATH,
  normalizeFavaStoragePath,
  buildFavaFileGetUrl,
  parseFavaUploadResponse,
  parseFavaDeleteResponse,
  ensureFavaFilesListStorageKey,
  extractFavaDrivePathFromStorageKey,
  isLoginRequiredResponse,
  loginRequiredMessage,
  extractUploadedFileUrl,
} from './parse';
export type { ParsedFavaUploadResult, ParsedFavaDeleteResult } from './parse';

export {
  shouldReadFileFieldAsText,
  effectiveMaxBytes,
  effectiveMaxFiles,
} from './policy';
export type { FileFieldLike } from './policy';

export {
  isUploadedFileValue,
  normalizeUploadedFileValue,
  normalizeUploadedFileList,
  resolveFileDisplayUrl,
  isImageUploadedFile,
} from './value';
