import { normalizePersian } from "./persian";

export function isValidNationalCode(raw: string): boolean {
  const code = normalizePersian(raw);
  if (!/^\d{10}$/.test(code)) return false;
  if (/^(\d)\1{9}$/.test(code)) return false;
  const check = Number(code[9]);
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += Number(code[i]) * (10 - i);
  const r = sum % 11;
  return (r < 2 && check === r) || (r >= 2 && check === 11 - r);
}

export function buildNationalCode(nine: string): string {
  if (!/^\d{9}$/.test(nine)) throw new Error("nine digits required");
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += Number(nine[i]) * (10 - i);
  const r = sum % 11;
  const check = r < 2 ? r : 11 - r;
  return nine + String(check);
}

export function maskNationalCode(code: string): string {
  const v = normalizePersian(code);
  if (v.length < 6) return "**********";
  return `${v.slice(0, 3)}****${v.slice(-3)}`;
}

const STOP = new Set(["و", "در", "به", "از", "که", "این", "را", "با", "برای", "یا", "است", "یک", "آن", "شود", "می"]);

export function tokens(value: string): Set<string> {
  const set = new Set<string>();
  for (const part of normalizePersian(value).split(" ")) {
    if (part.length > 1 && !STOP.has(part)) set.add(part);
  }
  return set;
}

/** شباهت ژاکارد روی واژه‌ها. الگوریتم سند تعریف نشده؛ این پیاده‌سازی موقت است (G-13). */
export function jaccard(a: string, b: string): number {
  const A = tokens(a);
  const B = tokens(b);
  if (A.size === 0 || B.size === 0) return 0;
  let inter = 0;
  for (const t of A) if (B.has(t)) inter++;
  return inter / (A.size + B.size - inter);
}

export const SIMILARITY_BLOCK_THRESHOLD = 0.9;
export const DUPLICATE_SUBJECT_THRESHOLD = 0.8;

export interface SimilarCandidate {
  id: string;
  title: string;
  trackingCode?: string;
  score: number;
}

export function rankSimilar(
  text: string,
  items: { id: string; title: string; description?: string; trackingCode?: string }[],
  limit = 5,
): SimilarCandidate[] {
  return items
    .map((item) => ({
      id: item.id,
      title: item.title,
      trackingCode: item.trackingCode,
      score: jaccard(text, `${item.title} ${item.description ?? ""}`),
    }))
    .filter((x) => x.score >= 0.25)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

/** فیلتر واژگانی ساده و قابل‌تعویض. مدل هوشمند محتوا در سند تعریف نشده است. */
const BANNED = ["فحش", "کثافت", "لعنتی", "حرومزاده", "بی‌شرف", "بیشرف"];

export function findPii(value: string, applicantName?: string): string | null {
  const folded = normalizePersian(value);
  if (/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(value)) return "نشانی ایمیل در متن عمومی مجاز نیست";
  if (/09\d{9}/.test(folded.replace(/[\s-]/g, ""))) return "شماره تماس در متن عمومی مجاز نیست";
  const chunks = folded.match(/\d{10}/g) ?? [];
  if (chunks.some((chunk) => isValidNationalCode(chunk))) return "کد ملی در متن عمومی مجاز نیست";
  const name = applicantName ? normalizePersian(applicantName) : "";
  if (name.length >= 5 && normalizePersian(value).includes(name)) return "نام متقاضی در متن عمومی مجاز نیست";
  return null;
}

export function findBlockedContent(value: string): string | null {
  const norm = normalizePersian(value);
  for (const word of BANNED) {
    if (norm.includes(normalizePersian(word))) return "ثبت نظر به دلیل محتوای نامناسب ممکن نیست";
  }
  return null;
}
