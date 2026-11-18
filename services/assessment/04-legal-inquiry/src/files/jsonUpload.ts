import { FILE_RULES } from "@lims/shared";
import { DomainError } from "../common/errors";
import type { Uploaded } from "./file.service";

/** یک فایل Base64 داخل JSON — جایگزین multipart از طریق Gateway. */
export type JsonBase64File = {
  fileName?: unknown;
  mimeType?: unknown;
  dataBase64?: unknown;
};

const DATA_URL_RE = /^data:[^;]+;base64,/i;

/** فیلدهای آپلود را از بدنهٔ DTO جدا می‌کند تا schema validation نشکنند. */
export function stripUploadFields<T extends Record<string, unknown>>(body: T): Omit<T, "files" | "fileName" | "mimeType" | "dataBase64" | "attachments"> {
  const {
    files: _files,
    fileName: _fileName,
    mimeType: _mimeType,
    dataBase64: _dataBase64,
    attachments: _attachments,
    ...rest
  } = body;
  return rest;
}

/**
 * از بدنهٔ JSON فایل می‌سازد.
 * شکل‌ها: `{ files: [...] }` یا `{ attachments: [...] }` یا یک آبجکت تک‌فایل در ریشه.
 */
export function parseJsonBase64Uploads(body: unknown): Uploaded[] {
  if (!body || typeof body !== "object") return [];
  const record = body as Record<string, unknown>;
  const list = coerceFileList(record);
  if (!list.length) return [];
  if (list.length > FILE_RULES.maxCount) {
    throw new DomainError(FILE_RULES.message, 400, "FILE");
  }
  return list.map((item, index) => toUploaded(item, index));
}

/** اگر multipart فایل داشت همان؛ وگرنه JSON Base64. */
export function resolveUploads(multipart: Uploaded[] | undefined, body: unknown): Uploaded[] {
  if (multipart?.length) return multipart;
  return parseJsonBase64Uploads(body);
}

function coerceFileList(record: Record<string, unknown>): JsonBase64File[] {
  if (Array.isArray(record.files)) return record.files as JsonBase64File[];
  if (Array.isArray(record.attachments)) return record.attachments as JsonBase64File[];
  if (typeof record.dataBase64 === "string" || typeof record.fileName === "string") {
    return [record as JsonBase64File];
  }
  return [];
}

function toUploaded(item: JsonBase64File, index: number): Uploaded {
  const fileName = String(item.fileName ?? "").trim();
  const mimeType = String(item.mimeType ?? "").trim() || "application/octet-stream";
  const raw = String(item.dataBase64 ?? "").trim();
  if (!fileName) {
    throw new DomainError(`نام فایل پیوست ${index + 1} الزامی است`, 400, "FILE");
  }
  if (!raw) {
    throw new DomainError(`محتوای فایل «${fileName}» خالی است`, 400, "FILE");
  }
  // سقف تقریبی رشتهٔ Base64 قبل از decode تا از OOM جلوگیری شود
  const maxB64Chars = Math.ceil((FILE_RULES.maxBytes * 4) / 3) + 128;
  if (raw.length > maxB64Chars) {
    throw new DomainError(FILE_RULES.message, 400, "FILE");
  }
  const clean = raw.replace(DATA_URL_RE, "").replace(/\s+/g, "");
  let buffer: Buffer;
  try {
    buffer = Buffer.from(clean, "base64");
  } catch {
    throw new DomainError(`محتوای Base64 فایل «${fileName}» نامعتبر است`, 400, "FILE");
  }
  if (!buffer.length) {
    throw new DomainError(`محتوای فایل «${fileName}» خالی است`, 400, "FILE");
  }
  if (buffer.length > FILE_RULES.maxBytes) {
    throw new DomainError(FILE_RULES.message, 400, "FILE");
  }
  return {
    buffer,
    originalname: fileName,
    size: buffer.length,
    mimetype: mimeType,
  };
}
