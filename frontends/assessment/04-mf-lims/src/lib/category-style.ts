import type { LegalCategorySlug } from "@/types";

export const CATEGORY_PILL_CLASS: Record<LegalCategorySlug, string> = {
  employment: "bg-indigo-50 text-indigo-700 border-indigo-100",
  administrative: "bg-sky-50 text-sky-700 border-sky-100",
  disciplinary: "bg-rose-50 text-rose-700 border-rose-100",
  "real-estate": "bg-emerald-50 text-emerald-700 border-emerald-100",
  "private-schools": "bg-violet-50 text-violet-700 border-violet-100",
  other: "bg-slate-100 text-slate-700 border-slate-200",
};
