/**
 * گزینه‌های از پیش‌تعریف‌شده برای فیلد accept پیوست امتیاز شاهد (HQ).
 * ترتیب نمایش: تصاویر، سپس فایل‌ها.
 */

export type ShahedAttachmentFormatCategory = 'image' | 'file';

export type ShahedAttachmentFormatOption = {
  id: string;
  label: string;
  category: ShahedAttachmentFormatCategory;
  /** بخش‌های accept که با انتخاب این گزینه در رشته ذخیره می‌شوند */
  acceptTokens: readonly string[];
};

/** گزینه‌های قابل انتخاب در UI HQ — ابتدا تصویر، سپس فایل */
export const SHAHED_ATTACHMENT_FORMAT_CATALOG: readonly ShahedAttachmentFormatOption[] = [
  {
    id: 'image_png',
    label: 'تصویر-png',
    category: 'image',
    acceptTokens: ['.png', 'image/png'],
  },
  {
    id: 'image_jpeg',
    label: 'تصویر-jpeg',
    category: 'image',
    acceptTokens: ['.jpg', '.jpeg', 'image/jpeg'],
  },
  {
    id: 'image_webp',
    label: 'تصویر-webp',
    category: 'image',
    acceptTokens: ['.webp', 'image/webp'],
  },
  {
    id: 'image_heic',
    label: 'تصویر-heic',
    category: 'image',
    acceptTokens: ['.heic', '.heif', 'image/heic', 'image/heif'],
  },
  {
    id: 'image_any',
    label: 'تصویر-همه',
    category: 'image',
    acceptTokens: ['image/*'],
  },
  {
    id: 'file_pdf',
    label: 'فایل-pdf',
    category: 'file',
    acceptTokens: ['.pdf', 'application/pdf'],
  },
] as const;

export const SHAHED_ATTACHMENT_FORMAT_GROUP_LABEL: Record<ShahedAttachmentFormatCategory, string> = {
  image: 'تصاویر',
  file: 'فایل‌ها',
};

function tokenizeAccept(accept: string): Set<string> {
  return new Set(
    String(accept ?? '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
  );
}

function optionFullyPresent(tokens: Set<string>, option: ShahedAttachmentFormatOption): boolean {
  return option.acceptTokens.every((t) => tokens.has(t.toLowerCase()));
}

/** تطبیق با import/پیش‌فرض قدیمی که همهٔ توکن‌های یک گزینه را ندارد */
function optionMatchesLoose(tokens: Set<string>, option: ShahedAttachmentFormatOption): boolean {
  if (optionFullyPresent(tokens, option)) return true;
  return option.acceptTokens.some((t) => tokens.has(t.toLowerCase()));
}

export function findShahedAttachmentFormatOption(id: string): ShahedAttachmentFormatOption | undefined {
  return SHAHED_ATTACHMENT_FORMAT_CATALOG.find((o) => o.id === id);
}

/** تطبیق رشتهٔ accept با گزینه‌های کاتالوگ؛ توکن‌های ناشناخته جدا برمی‌گردد */
export function resolveShahedAttachmentFormatSelection(accept: string): {
  selected: ShahedAttachmentFormatOption[];
  extraTokens: string[];
} {
  const tokens = tokenizeAccept(accept);
  const selected: ShahedAttachmentFormatOption[] = [];
  const consumed = new Set<string>();

  for (const opt of SHAHED_ATTACHMENT_FORMAT_CATALOG) {
    if (!optionMatchesLoose(tokens, opt)) continue;
    selected.push(opt);
    for (const t of opt.acceptTokens) {
      const key = t.toLowerCase();
      if (tokens.has(key)) consumed.add(key);
    }
  }

  const extraTokens = [...tokens].filter((t) => !consumed.has(t));
  return { selected, extraTokens };
}

/** ساخت رشته accept از گزینه‌های انتخاب‌شده (ترتیب: کاتالوگ، سپس توکن‌های اضافی) */
export function buildAttachmentAcceptFromSelection(
  selected: readonly ShahedAttachmentFormatOption[],
  extraTokens: readonly string[] = [],
): string {
  const selectedIds = new Set(selected.map((o) => o.id));
  const ordered: string[] = [];

  for (const opt of SHAHED_ATTACHMENT_FORMAT_CATALOG) {
    if (!selectedIds.has(opt.id)) continue;
    for (const t of opt.acceptTokens) {
      if (!ordered.includes(t)) ordered.push(t);
    }
  }

  for (const raw of extraTokens) {
    const t = String(raw ?? '').trim();
    if (!t) continue;
    const key = t.toLowerCase();
    if (!ordered.some((x) => x.toLowerCase() === key)) ordered.push(t);
  }

  return ordered.join(',');
}
