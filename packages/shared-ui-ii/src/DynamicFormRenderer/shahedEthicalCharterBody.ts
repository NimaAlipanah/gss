import type { ShahedCharterBand } from './formFieldExtensionRef';

/** تکرار قرارداد extensions.shahedEthicalCharter (هم‌تراز با MF / form-scoring) */
export type ShahedEthicalCharterExtensionShape = {
  schemaVersion?: number;
  textPrimary?: string;
  textMiddleFirst?: string;
  textMiddleSecond?: string;
  checkboxParentLabelFa?: string;
  checkboxStudentLabelFa?: string;
};

const FALLBACK: Record<ShahedCharterBand, string> = {
  PRIMARY:
    'متن منشور اخلاقی دوره ابتدایی در اینجا نمایش داده می‌شود. لطفاً در extensions فیلدهای textPrimary / textMiddleFirst / textMiddleSecond را پر کنید.',
  MIDDLE_FIRST:
    'متن منشور اخلاقی متوسطه اول. پیکربندی در extensions.shahedEthicalCharter (textMiddleFirst).',
  MIDDLE_SECOND:
    'متن منشور اخلاقی متوسطه دوم. پیکربندی در extensions.shahedEthicalCharter (textMiddleSecond).',
};

export function isShahedCharterPlaceholderBody(body: string, band: ShahedCharterBand): boolean {
  return String(body ?? '').trim() === FALLBACK[band].trim();
}

function asExt(raw: unknown): ShahedEthicalCharterExtensionShape {
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as ShahedEthicalCharterExtensionShape) : {};
}

export function resolveShahedCharterBodyFromExtension(
  extensionRaw: unknown,
  band: ShahedCharterBand,
): string {
  const o = asExt(extensionRaw);
  const t =
    band === 'PRIMARY'
      ? o.textPrimary
      : band === 'MIDDLE_FIRST'
        ? o.textMiddleFirst
        : o.textMiddleSecond;
  const s = typeof t === 'string' ? t.trim() : '';
  if (s.length > 0) return s;
  return FALLBACK[band];
}

export function defaultCharterCheckboxParentLabel(): string {
  return 'اینجانب به‌عنوان ولی، متن منشور اخلاقی و مقررات فوق را مطالعه کرده و با مفاد آن موافقم.';
}

export function defaultCharterCheckboxStudentLabel(): string {
  return 'دانش‌آموز (یا ولی در صورت عدم بلوغ) تأیید می‌کند متن فوق مطالعه شده است.';
}

export function bandTitleFa(b: ShahedCharterBand): string {
  if (b === 'PRIMARY') return 'دوره ابتدایی';
  if (b === 'MIDDLE_FIRST') return 'متوسطه اول';
  return 'متوسطه دوم';
}

/** از مقدار پایهٔ مقطع (۱–۱۲) — همان الگوی متداول ویزارد */
export function shahedCharterBandFromGradeValue(g: unknown): ShahedCharterBand {
  const n = typeof g === 'number' ? g : typeof g === 'string' ? parseInt(String(g).replace(/\D/g, ''), 10) : NaN;
  if (!Number.isFinite(n)) return 'PRIMARY';
  if (n <= 6) return 'PRIMARY';
  if (n <= 9) return 'MIDDLE_FIRST';
  return 'MIDDLE_SECOND';
}
