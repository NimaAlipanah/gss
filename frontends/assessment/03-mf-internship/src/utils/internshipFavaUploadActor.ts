/**
 * شناسهٔ person برای آپلود fava — هم‌تراز ترمیم و پیش‌ثبت‌نام.
 * در impersonation هم session.user همان هنرجوی هدف است (نه اپراتور HQ).
 */
export type InternshipFavaUploadActorResolver = () => string | undefined;

let resolver: InternshipFavaUploadActorResolver | null = null;

export function setInternshipFavaUploadActorResolver(next: InternshipFavaUploadActorResolver | null): void {
  resolver = next;
}

export function resolveInternshipFavaUploadPersonRandId(fallback?: string): string | undefined {
  const fromResolver = resolver?.();
  const resolved = String(fromResolver ?? '').trim();
  if (resolved) return resolved;
  const fb = String(fallback ?? '').trim();
  return fb || undefined;
}
