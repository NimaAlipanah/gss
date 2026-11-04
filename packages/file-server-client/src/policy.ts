/** حداقل قرارداد فیلد file در فرم‌ها */
export type FileFieldLike = {
  accept?: string;
  multiple?: boolean;
  maxSize?: number;
  maxFiles?: number;
  fileConstraints?: {
    maxBytes?: number;
    maxFiles?: number;
    accept?: string[];
  };
  meta?: Record<string, unknown>;
};

/** فیلدهای JSON import (مثل IAM) — محتوا به‌صورت متن خوانده می‌شود، نه آپلود باینری */
export function shouldReadFileFieldAsText(field: FileFieldLike): boolean {
  const meta = field.meta;
  if (meta?.readAsText === true) return true;
  if (meta?.uploadToFileServer === false) return true;

  const accept = String(field.accept ?? '').toLowerCase().trim();
  if (!accept) return false;

  const tokens = accept.split(',').map((t) => t.trim()).filter(Boolean);
  if (tokens.length === 0) return false;

  const jsonOnly = tokens.every(
    (t) =>
      t === '.json' ||
      t === 'application/json' ||
      t === 'text/json' ||
      t.endsWith('/json'),
  );
  const hasBinary =
    /image\//.test(accept) ||
    /video\//.test(accept) ||
    /audio\//.test(accept) ||
    /\.pdf/.test(accept) ||
    /\.doc/.test(accept) ||
    /\.png/.test(accept) ||
    /\.jpe?g/.test(accept);

  return jsonOnly && !hasBinary;
}

export function effectiveMaxBytes(field: FileFieldLike): number | undefined {
  const fc = field.fileConstraints?.maxBytes;
  if (typeof fc === 'number' && Number.isFinite(fc) && fc > 0) return Math.round(fc);
  const raw = field.maxSize;
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw <= 0) return undefined;
  // اعداد بزرگ (مثل 5242880) به‌عنوان بایت؛ کوچک‌تر (مثل 5) به‌عنوان مگابایت
  if (raw >= 64 * 1024) return Math.round(raw);
  return Math.round(raw * 1024 * 1024);
}

export function effectiveMaxFiles(field: FileFieldLike): number {
  const mf = field.fileConstraints?.maxFiles ?? field.maxFiles;
  if (typeof mf === 'number' && Number.isFinite(mf) && mf > 0) return Math.floor(mf);
  return field.multiple ? 20 : 1;
}

