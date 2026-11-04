function str(v: unknown): string {
  return String(v ?? '').trim();
}

function birthMetaRecord(v: unknown): Record<string, unknown> | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  return v as Record<string, unknown>;
}

/** محل صدور شناسنامه — فقط IssuePlace از birth_meta persons_homo */
export function resolveIssuePlaceFromBirthMeta(birthMeta: unknown): string {
  const meta = birthMetaRecord(birthMeta);
  if (!meta) return '';
  return str(meta.IssuePlace ?? meta.issuePlace);
}

export function pickFirstNonEmpty(...values: unknown[]): string {
  for (const v of values) {
    const s = str(v);
    if (s && s !== '—' && s !== '-') return s;
  }
  return '';
}
