/** Resolve consent file view URL from location registration form_data (fava / legacy). */
function str(v: unknown): string {
  return String(v ?? '').trim();
}

export function normalizeInternshipConsentViewUrl(raw: string): string {
  const u = str(raw);
  if (!u) return '';
  if (/^https?:\/\//i.test(u) || u.startsWith('data:') || u.startsWith('blob:')) return u;

  if (u.includes('/file-get/')) {
    if (u.startsWith('/')) return u;
    if (u.startsWith('core-api/')) return `/${u}`;
    return u;
  }

  if (u.includes('users-drive/') || u.startsWith('f@#')) {
    let path = u.replace(/^\/+/, '');
    if (path.startsWith('f@#')) {
      path = path.replace(/^f@#DRFB#\/?/i, '');
    }
    return `/core-api/v1/idm-panel/file-get/${path}`;
  }

  if (u.startsWith('core-api/')) return `/${u}`;
  return u.startsWith('/') ? u : `/${u}`;
}

export function resolveInternshipConsentFileUrl(formData: Record<string, unknown> | undefined): string {
  const fd = formData && typeof formData === 'object' ? formData : {};
  const url = str(fd.consentFileUrl);
  if (url) return normalizeInternshipConsentViewUrl(url);
  const drive = str(fd.consentFavaDrivePath);
  if (drive) return normalizeInternshipConsentViewUrl(drive);
  const key = str(fd.consentStorageKey);
  if (key) return normalizeInternshipConsentViewUrl(key);
  return '';
}

export function internshipConsentSummary(formData: Record<string, unknown> | undefined): {
  label: string;
  url: string;
} {
  const fd = formData && typeof formData === 'object' ? formData : {};
  const name = str(fd.consentLetterName);
  const url = resolveInternshipConsentFileUrl(fd);
  if (name) return { label: name, url };
  if (url) return { label: 'بارگذاری شده', url };
  return { label: 'بارگذاری نشده', url: '' };
}
