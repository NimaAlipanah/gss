import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { FileQuestion, Search, Sparkles, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

import { CategoryPill } from "@/components/portal/CategoryPill";
import { PublishedInquiryCard } from "@/components/portal/PublishedInquiryCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  TAP_SCALE,
  enterFadeUpVariants,
  enterTransition,
  hoverTransition,
  staggerContainer,
  tapTransition,
} from "@/components/ui/motion-presets";
import { Pagination, paginate } from "@/components/ui/pagination";
import { ViewSwitcher, type ListViewMode } from "@/components/ui/view-switcher";
import { toPersianDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";
import { useLimsStore } from "@/store/lims-store";
import type { LegalCategorySlug } from "@/types";

type FilterSlug = LegalCategorySlug | "all";

const FILTERS: { slug: FilterSlug; label: string }[] = [
  { slug: "all", label: "همه" },
  { slug: "employment", label: "استخدامی" },
  { slug: "administrative", label: "اداری" },
  { slug: "disciplinary", label: "انضباطی" },
  { slug: "real-estate", label: "املاک" },
  { slug: "private-schools", label: "مدارس غیردولتی" },
];

/** Neutral inactive pill — overrides pastel tones via className (component untouched). */
const PILL_NEUTRAL =
  "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100 hover:opacity-100";

export default function PortalKnowledgePage() {
  const reduceMotion = useReducedMotion();
  const inquiries = useLimsStore((s) => s.inquiries);
  const published = useMemo(
    () => inquiries.filter((item) => item.status === "PUBLISHED" && !item.is_archived),
    [inquiries],
  );

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<FilterSlug>("all");
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [view, setView] = useState<ListViewMode>("grid");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = query.trim();
    return published.filter((item) => {
      const categoryOk = category === "all" || item.category_slug === category;
      if (!categoryOk) return false;
      if (!q) return true;
      const haystack = `${item.title} ${item.question_text} ${item.answers.at(-1)?.response_text ?? ""}`;
      return haystack.includes(q) || haystack.toLowerCase().includes(q.toLowerCase());
    });
  }, [published, query, category]);

  const suggestions = useMemo(() => {
    const q = query.trim();
    if (q.length < 2) return [];
    return published
      .filter((item) => item.title.includes(q) || item.question_text.includes(q))
      .slice(0, 6);
  }, [published, query]);

  const showSuggestions = suggestionsOpen && suggestions.length > 0;

  return (
    <div className="space-y-5">
      {/* Hero search — isolated stacking so suggest never covers pills */}
      <motion.section
        variants={enterFadeUpVariants}
        initial={reduceMotion ? false : "hidden"}
        animate="show"
        transition={enterTransition}
        className="relative z-20 overflow-visible rounded-[var(--radius-card)] border border-border bg-gradient-to-l from-brand-soft/80 via-surface to-slate-50 p-5 shadow-[var(--elevation-card-shadow)] sm:p-8"
      >
        <div className="mb-5 flex items-start gap-3">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius-control)] bg-brand text-white">
            <Sparkles className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-xl font-bold text-foreground sm:text-2xl">پایگاه دانش و قوانین</h1>
            <p className="mt-1 max-w-2xl text-sm leading-7 text-muted">
              جستجو در پاسخ‌های رسمی منتشرشده اداره کل حقوقی وزارت آموزش و پرورش
            </p>
          </div>
        </div>

        <div className="relative mx-auto max-w-3xl">
          <div className="relative">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" />
            <Input
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setSuggestionsOpen(true);
              }}
              onFocus={() => setSuggestionsOpen(true)}
              onBlur={() => window.setTimeout(() => setSuggestionsOpen(false), 150)}
              placeholder="جستجو در عنوان، متن سوال یا پاسخ رسمی..."
              className="h-12 rounded-[var(--radius-card)] border-slate-200 pr-11 text-base shadow-[var(--elevation-card-shadow)]"
              aria-label="جستجوی پایگاه دانش"
              aria-autocomplete="list"
              aria-expanded={showSuggestions}
            />
          </div>

          <AnimatePresence>
            {showSuggestions ? (
              <motion.div
                key="suggest"
                initial={reduceMotion ? false : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: 2 }}
                transition={enterTransition}
                className="absolute inset-x-0 top-[calc(100%+0.5rem)] z-30 overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface shadow-[var(--elevation-card-shadow-hover)]"
              >
                <ul className="divide-y divide-border" role="listbox">
                  {suggestions.map((item) => (
                    <li key={item.id} role="option">
                      <Link
                        to={`/portal/inquiry/${item.id}`}
                        className="block px-4 py-3 text-sm transition-colors duration-[var(--motion-hover)] hover:bg-slate-50"
                      >
                        <p className="font-medium text-foreground">{item.title}</p>
                        <p className="mt-0.5 text-xs text-muted">{item.category_title}</p>
                      </Link>
                    </li>
                  ))}
                </ul>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>
      </motion.section>

      {/* Category pills — below hero, lower stacking context */}
      <motion.div
        className="relative z-0 flex gap-2 overflow-x-auto pb-1 scrollbar-thin"
        variants={staggerContainer}
        initial={reduceMotion ? false : "hidden"}
        animate="show"
      >
        {FILTERS.map((item) => {
          const active = category === item.slug;
          return (
            <motion.div
              key={item.slug}
              variants={enterFadeUpVariants}
              whileTap={reduceMotion ? undefined : { scale: TAP_SCALE }}
              transition={tapTransition}
            >
              <CategoryPill
                slug={item.slug}
                label={item.label}
                active={active}
                onClick={() => setCategory(item.slug)}
                className={active ? undefined : PILL_NEUTRAL}
              />
            </motion.div>
          );
        })}
      </motion.div>

      {/* Toolbar */}
      <motion.div
        className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border border-border bg-surface px-3 py-2.5 text-sm shadow-[var(--elevation-card-shadow)]"
        variants={enterFadeUpVariants}
        initial={reduceMotion ? false : "hidden"}
        animate="show"
        transition={enterTransition}
      >
        <p className="text-muted">
          <span className="font-semibold text-foreground">{toPersianDigits(filtered.length)}</span>{" "}
          نتیجه در بانک دانش
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {query ? (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setQuery("")}
              className="h-8 gap-1"
            >
              <X className="h-3.5 w-3.5" />
              پاک کردن جستجو
            </Button>
          ) : null}
          <Link
            to="/portal/search"
            className="inline-flex h-8 items-center rounded-[var(--radius-control)] border border-brand/30 bg-surface px-3 text-xs font-medium text-brand transition-colors duration-[var(--motion-hover)] hover:bg-blue-50"
          >
            جستجوی پیشرفته
          </Link>
          <ViewSwitcher
            value={view}
            onChange={(mode) => {
              setView(mode);
              setPage(1);
            }}
          />
        </div>
      </motion.div>

      {filtered.length === 0 ? (
        <div className="rounded-[var(--radius-card)] border border-dashed border-border bg-surface px-6 py-14 text-center">
          <FileQuestion className="mx-auto h-10 w-10 text-muted" />
          <h2 className="mt-4 text-lg font-semibold text-foreground">نتیجه‌ای یافت نشد</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-7 text-muted">
            عبارت یا دسته‌بندی انتخاب‌شده با هیچ پاسخ منتشرشده‌ای مطابقت ندارد.
          </p>
          <Link
            to="/portal/new"
            className="mt-5 inline-flex h-10 items-center justify-center gap-2 rounded-[var(--radius-control)] bg-brand px-4 text-sm font-medium text-white shadow-sm hover:bg-brand-hover"
          >
            پاسخ خود را نیافتید؟ ثبت استعلام حقوقی جدید
          </Link>
        </div>
      ) : (
        <>
          <AnimatePresence mode="wait" initial={false}>
            {view === "table" ? (
              <motion.div
                key="table"
                initial={reduceMotion ? false : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: 2 }}
                transition={enterTransition}
                className="overflow-x-auto rounded-[var(--radius-card)] border border-border bg-surface"
              >
                <table className="min-w-full text-sm">
                  <thead className="bg-slate-50 text-[11px] text-muted">
                    <tr>
                      <th className="px-2.5 py-2 text-right font-medium">عنوان</th>
                      <th className="px-2.5 py-2 text-right font-medium">متقاضی</th>
                      <th className="px-2.5 py-2 text-right font-medium">دسته</th>
                      <th className="px-2.5 py-2 text-right font-medium">تاریخ</th>
                      <th className="px-2.5 py-2 text-right font-medium">بازدید</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginate(filtered, page, 20).map((inquiry) => (
                      <motion.tr
                        key={inquiry.id}
                        whileHover={
                          reduceMotion ? undefined : { backgroundColor: "rgba(241,245,249,0.9)" }
                        }
                        transition={hoverTransition}
                        className="border-t border-border"
                      >
                        <td className="px-2.5 py-2">
                          <Link
                            to={`/portal/inquiry/${inquiry.id}`}
                            className="font-medium text-brand hover:underline"
                          >
                            {inquiry.title}
                          </Link>
                        </td>
                        <td className="px-2.5 py-2 text-xs">{inquiry.applicant_name}</td>
                        <td className="px-2.5 py-2 text-xs">{inquiry.category_title}</td>
                        <td className="px-2.5 py-2 whitespace-nowrap text-xs text-muted">
                          {toPersianDigits(
                            inquiry.published_at_jalali ?? inquiry.updated_at_jalali ?? inquiry.created_at_jalali,
                          )}
                        </td>
                        <td className="px-2.5 py-2 tabular-nums text-xs text-muted">
                          {toPersianDigits(inquiry.view_count)}
                        </td>
                      </motion.tr>
                    ))}
                  </tbody>
                </table>
              </motion.div>
            ) : view === "list" ? (
              <motion.div
                key="list"
                initial={reduceMotion ? false : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: 2 }}
                transition={enterTransition}
                className="space-y-2"
              >
                {paginate(filtered, page, 20).map((inquiry) => (
                  <motion.article
                    key={inquiry.id}
                    whileHover={reduceMotion ? undefined : { y: -1 }}
                    transition={hoverTransition}
                    className={cn(
                      "rounded-[var(--radius-card)] border border-border bg-surface px-3.5 py-3",
                      "shadow-[var(--elevation-card-shadow)] transition-[box-shadow,border-color] duration-[var(--motion-hover)]",
                      "[@media(hover:hover)_and_(pointer:fine)]:hover:border-brand/30 [@media(hover:hover)_and_(pointer:fine)]:hover:shadow-[var(--elevation-card-shadow-hover)]",
                    )}
                  >
                    <Link
                      to={`/portal/inquiry/${inquiry.id}`}
                      className="text-sm font-semibold text-brand hover:underline"
                    >
                      {inquiry.title}
                    </Link>
                    <p className="mt-1 line-clamp-2 text-sm leading-6 text-muted">
                      {inquiry.question_text}
                    </p>
                    <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
                      <span>{inquiry.category_title}</span>
                      <span>
                        {toPersianDigits(
                          inquiry.published_at_jalali ??
                            inquiry.updated_at_jalali ??
                            inquiry.created_at_jalali,
                        )}
                      </span>
                      <span>{toPersianDigits(inquiry.view_count)} بازدید</span>
                    </p>
                  </motion.article>
                ))}
              </motion.div>
            ) : (
              <motion.div
                key="grid"
                initial={reduceMotion ? false : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: 2 }}
                transition={enterTransition}
                className={cn(
                  "grid gap-3 sm:grid-cols-2",
                  /* denser card chrome without editing PublishedInquiryCard */
                  "[&_a]:p-3.5 [&_a>h3]:mt-2 [&_a>h3]:text-[13px] [&_a>h3]:leading-5 [&_a>p]:mt-1.5 [&_a>p]:text-[13px] [&_a>p]:leading-5 [&_a>div]:mt-3 [&_a>div]:pt-2",
                )}
              >
                {paginate(filtered, page, 20).map((inquiry) => (
                  <motion.div
                    key={inquiry.id}
                    whileHover={reduceMotion ? undefined : { y: -1 }}
                    transition={hoverTransition}
                    className="h-full"
                  >
                    <PublishedInquiryCard inquiry={inquiry} />
                  </motion.div>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
          <Pagination page={page} pageSize={20} total={filtered.length} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}
