/** برچسب انسانی وضعیت برای کاربر نهایی — بدون کد داخلی S1/S3. */

export type ApplicantBucket = "action" | "open" | "answered" | "closed" | "other";

const ANSWERED = new Set(["APPROVED", "PUBLISHED"]);
const ACTION = new Set(["RETURNED"]);
const OPEN = new Set(["SUBMITTED", "IN_REVIEW", "PENDING_APPROVAL"]);
const CLOSED = new Set(["CLOSED", "REJECTED", "EXPIRED", "UNPUBLISHED"]);

export function applicantStatusLabel(status: string, fallback?: string | null): string {
  if (ANSWERED.has(status)) return "پاسخ آماده شد";
  if (ACTION.has(status)) return "نیاز به تکمیل مدرک";
  if (OPEN.has(status)) return "در حال بررسی";
  if (status === "CLOSED") return "بسته‌شده";
  if (status === "REJECTED") return "رد شده";
  if (status === "EXPIRED") return "منقضی";
  const clean = String(fallback ?? "").replace(/\bS\d+\b/g, "").trim();
  return clean || "در حال بررسی";
}

export function applicantBucket(status: string): ApplicantBucket {
  if (ACTION.has(status)) return "action";
  if (OPEN.has(status)) return "open";
  if (ANSWERED.has(status)) return "answered";
  if (CLOSED.has(status)) return "closed";
  return "other";
}

export function applicantActionLabel(status: string): string {
  const bucket = applicantBucket(status);
  if (bucket === "answered") return "مشاهده پاسخ";
  if (bucket === "action") return "تکمیل مدرک";
  return "مشاهده";
}

export function isNoiseTitle(title: string | null | undefined): boolean {
  const t = String(title ?? "").trim();
  if (!t) return true;
  if (/^(test|تست|asdf|xxx|foo|bar)\b/i.test(t)) return true;
  if (t.length < 3) return true;
  return false;
}
