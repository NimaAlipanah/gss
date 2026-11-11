import type { Inquiry } from "@/types";

/** Normalize Persian text for soft similarity matching. */
export function normalizePersianText(value: string): string {
  return value
    .trim()
    .replace(/\u200c/g, " ")
    .replace(/[ي]/g, "ی")
    .replace(/[ك]/g, "ک")
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 1776))
    .replace(/[^\u0600-\u06FFa-zA-Z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .toLowerCase();
}

function bigrams(text: string): Set<string> {
  const normalized = normalizePersianText(text);
  const grams = new Set<string>();
  if (normalized.length < 2) {
    if (normalized) grams.add(normalized);
    return grams;
  }
  for (let i = 0; i < normalized.length - 1; i += 1) {
    grams.add(normalized.slice(i, i + 2));
  }
  return grams;
}

/** Dice coefficient over character bigrams — returns 0..1 */
export function textSimilarity(a: string, b: string): number {
  const A = bigrams(a);
  const B = bigrams(b);
  if (A.size === 0 && B.size === 0) return 1;
  if (A.size === 0 || B.size === 0) return 0;
  let intersection = 0;
  A.forEach((gram) => {
    if (B.has(gram)) intersection += 1;
  });
  return (2 * intersection) / (A.size + B.size);
}

export interface SimilarityMatch {
  inquiry: Inquiry;
  score: number;
}

export function findSimilarPublishedInquiries(
  title: string,
  description: string,
  inquiries: Inquiry[],
  threshold = 0.9,
): SimilarityMatch | null {
  const query = `${title} ${description}`;
  let best: SimilarityMatch | null = null;

  for (const inquiry of inquiries) {
    if (inquiry.status !== "PUBLISHED" || inquiry.is_archived) continue;
    const candidate = `${inquiry.title} ${inquiry.question_text}`;
    const titleScore = textSimilarity(title, inquiry.title);
    const fullScore = textSimilarity(query, candidate);
    const score = Math.max(titleScore, fullScore * 0.95 + titleScore * 0.05);
    if (score >= threshold && (!best || score > best.score)) {
      best = { inquiry, score };
    }
  }

  return best;
}

/** تکراری: همان کدملی + دسته طی ۷ روز اخیر (بر اساس total_days_elapsed در store دمو). */
export function findDuplicateNationalIdCategory(
  nationalId: string,
  categoryId: string,
  inquiries: Inquiry[],
  withinDays = 7,
): Inquiry | null {
  const nid = nationalId.trim();
  if (!nid || !categoryId) return null;

  for (const inquiry of inquiries) {
    if (inquiry.is_archived) continue;
    if (inquiry.category_id !== categoryId) continue;
    if (inquiry.applicant_hrm.national_id !== nid) continue;
    if (inquiry.total_days_elapsed > withinDays) continue;
    return inquiry;
  }
  return null;
}

export const SIMILARITY_HARD_BLOCK_MESSAGE =
  "به دلیل تشابه بالای ۹۰٪ با استعلام موجود در بانک دانش، ثبت مستقیم مسدود است.";
