const FILE_GET_PATH = '/core-api/v1/idm-panel/file-get/';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function normalizeFavaStoragePath(filesListEntry: string): string {
  const raw = filesListEntry.trim();
  if (!raw) return raw;
  if (raw.startsWith('f@#DRFB#/')) return raw.slice('f@#DRFB#/'.length);
  if (raw.startsWith('f@#DRFB#')) return raw.replace(/^f@#DRFB#\/?/i, '');
  return raw.replace(/^\/+/, '');
}

/** مسیر same-origin برای file-get — مرورگر از nginx/vite پروکسی می‌خواند */
export function toSameOriginFileGetUrl(storedUrl: string | null | undefined): string | null {
  const raw = str(storedUrl);
  if (!raw) return null;

  const markerIdx = raw.indexOf(FILE_GET_PATH);
  if (markerIdx >= 0) return raw.slice(markerIdx);

  if (raw.startsWith('f@#') || raw.includes('users-drive/')) {
    const storagePath = normalizeFavaStoragePath(raw);
    if (!storagePath) return null;
    const cleanPath = storagePath.replace(/^\/+/, '');
    return `${FILE_GET_PATH}${cleanPath}`;
  }

  return null;
}

export function resolveInternshipPortraitDisplayUrl(storedUrl: string | null | undefined): string | null {
  const raw = str(storedUrl);
  if (!raw) return null;

  if (raw.startsWith('data:image/')) return raw;

  const sameOrigin = toSameOriginFileGetUrl(raw);
  if (sameOrigin) return sameOrigin;

  if (/^https?:\/\//i.test(raw)) {
    const markerIdx = raw.indexOf(FILE_GET_PATH);
    if (markerIdx >= 0) return raw.slice(markerIdx);
    return raw;
  }

  return null;
}
