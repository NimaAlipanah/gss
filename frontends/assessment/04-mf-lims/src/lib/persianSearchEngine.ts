import { normalizePersianText } from "@/lib/similarity";

const SUFFIXES = [
  "هایی",
  "های",
  "ان",
  "ات",
  "ین",
  "ون",
  "ها",
  "تر",
  "ترین",
  "ام",
  "ات",
  "اش",
  "مان",
  "تان",
  "شان",
  "ی",
];

const PREFIXES = ["می", "نمی", "بی", "هم"];

/** نرمال‌سازی + حذف اعراب برای جستجو. */
export function normalizeForSearch(value: string): string {
  return normalizePersianText(value)
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/\u200c/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** stemming سبک فارسی برای پسوند/پیشوند رایج. */
export function stemPersianToken(token: string): string {
  let t = normalizeForSearch(token);
  if (t.length < 3) return t;
  for (const pre of PREFIXES) {
    if (t.startsWith(pre) && t.length - pre.length >= 3) {
      t = t.slice(pre.length);
      break;
    }
  }
  for (const suf of SUFFIXES) {
    if (t.endsWith(suf) && t.length - suf.length >= 3) {
      t = t.slice(0, -suf.length);
      break;
    }
  }
  return t;
}

export function tokenizePersian(value: string): string[] {
  return normalizeForSearch(value)
    .split(/\s+/)
    .filter(Boolean)
    .map(stemPersianToken);
}

export interface SearchableDoc {
  id: string;
  title: string;
  tags?: string[];
  legalRefs?: string;
  description?: string;
  response?: string;
}

export interface ScoredSearchHit {
  id: string;
  score: number;
  title: string;
}

/**
 * امتیاز وزن‌دار: title×3 + tags/legal×2 + description/response×1
 */
export function scorePersianDocument(query: string, doc: SearchableDoc): number {
  const qTokens = tokenizePersian(query);
  if (qTokens.length === 0) return 0;

  const fields: { text: string; weight: number }[] = [
    { text: doc.title, weight: 3 },
    { text: [...(doc.tags ?? []), doc.legalRefs ?? ""].join(" "), weight: 2 },
    { text: [doc.description ?? "", doc.response ?? ""].join(" "), weight: 1 },
  ];

  let score = 0;
  for (const field of fields) {
    const hayTokens = new Set(tokenizePersian(field.text));
    if (hayTokens.size === 0) continue;
    let hits = 0;
    for (const qt of qTokens) {
      if (!qt) continue;
      for (const ht of hayTokens) {
        if (ht === qt || ht.includes(qt) || qt.includes(ht)) {
          hits += 1;
          break;
        }
      }
    }
    score += (hits / qTokens.length) * field.weight;
  }

  const fullNorm = normalizeForSearch(
    `${doc.title} ${(doc.tags ?? []).join(" ")} ${doc.legalRefs ?? ""} ${doc.description ?? ""} ${doc.response ?? ""}`,
  );
  const qNorm = normalizeForSearch(query);
  if (qNorm && fullNorm.includes(qNorm)) score += 1.5;

  return score;
}

export function searchPersianDocs(
  query: string,
  docs: SearchableDoc[],
  limit = 8,
): ScoredSearchHit[] {
  const q = query.trim();
  if (!q) return [];
  return docs
    .map((doc) => ({
      id: doc.id,
      title: doc.title,
      score: scorePersianDocument(q, doc),
    }))
    .filter((h) => h.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

/** هایلایت سادهٔ تطبیق در عنوان. */
export function highlightPersianMatch(text: string, query: string): string {
  const q = normalizeForSearch(query);
  if (!q) return text;
  const norm = normalizeForSearch(text);
  const idx = norm.indexOf(q);
  if (idx < 0) return text;
  // تقریبی روی متن اصلی با طول مشابه
  const start = Math.max(0, idx);
  const end = Math.min(text.length, start + query.trim().length);
  return `${text.slice(0, start)}«${text.slice(start, end)}»${text.slice(end)}`;
}
