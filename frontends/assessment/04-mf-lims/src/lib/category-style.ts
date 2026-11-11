import type { LegalCategorySlug } from "@/types";

/** Category pills — translucent tint bg + saturated fg (no pastel-on-white). */
export const CATEGORY_PILL_CLASS: Record<LegalCategorySlug, string> = {
  employment:
    "bg-indigo-500/15 text-indigo-700 border-indigo-500/25 dark:bg-indigo-500/20 dark:text-indigo-300 dark:border-indigo-400/30",
  administrative:
    "bg-sky-500/15 text-sky-700 border-sky-500/25 dark:bg-sky-500/20 dark:text-sky-300 dark:border-sky-400/30",
  disciplinary:
    "bg-rose-500/15 text-rose-700 border-rose-500/25 dark:bg-rose-500/20 dark:text-rose-300 dark:border-rose-400/30",
  "real-estate":
    "bg-emerald-500/15 text-emerald-700 border-emerald-500/25 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-400/30",
  "private-schools":
    "bg-violet-500/15 text-violet-700 border-violet-500/25 dark:bg-violet-500/20 dark:text-violet-300 dark:border-violet-400/30",
  other:
    "bg-status-neutral-bg text-status-neutral-fg border-border",
};
