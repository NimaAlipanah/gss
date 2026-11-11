import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ClipboardList, FilePlus2, FileQuestion, Search, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

import { PublishedInquiryCard } from "@/components/portal/PublishedInquiryCard";
import { WorkflowStepper } from "@/components/portal/WorkflowStepper";
import { StatusBadge } from "@/components/primitives";
import { Input } from "@/components/ui/input";
import {
  MOTION_MS,
  TAP_SCALE,
  enterFadeUpVariants,
  enterTransition,
  staggerContainer,
  tapTransition,
} from "@/components/ui/motion-presets";
import { Pagination, paginate } from "@/components/ui/pagination";
import { SurfaceCard } from "@/components/ui/surface-card";
import { ViewSwitcher, type ListViewMode } from "@/components/ui/view-switcher";
import {
  matchesDashboardFilter,
  type DashboardFilter,
} from "@/lib/inquiry-workflow";
import { toPersianDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";
import { useLimsStore } from "@/store/lims-store";
import type { Inquiry, LegalCategorySlug } from "@/types";

const MY_TABS: { id: DashboardFilter; label: string }[] = [
  { id: "all", label: "همه" },
  { id: "in_progress", label: "در حال بررسی" },
  { id: "answered", label: "پاسخ داده‌شده" },
  { id: "rejected", label: "رد شده" },
];

type FilterSlug = LegalCategorySlug | "all";

const FILTERS: { slug: FilterSlug; label: string }[] = [
  { slug: "all", label: "همه" },
  { slug: "employment", label: "استخدامی" },
  { slug: "administrative", label: "اداری" },
  { slug: "disciplinary", label: "انضباطی" },
  { slug: "real-estate", label: "املاک" },
  { slug: "private-schools", label: "مدارس غیردولتی" },
];

/** بانک دانش فقط پاسخ‌های منتشرشده غیربایگانی */
export function isKnowledgeBaseInquiry(
  item: Pick<Inquiry, "status" | "is_archived">,
): boolean {
  return item.status === "PUBLISHED" && !item.is_archived;
}

export default function PortalKnowledgePage() {
  const reduceMotion = useReducedMotion();
  const inquiries = useLimsStore((s) => s.inquiries);
  const currentUser = useLimsStore((s) => s.currentUser);
  const getMyInquiries = useLimsStore((s) => s.getMyInquiries);
  const published = useMemo(
    () => inquiries.filter((item) => isKnowledgeBaseInquiry(item)),
    [inquiries],
  );
  const mine = useMemo(
    () => getMyInquiries(),
    [getMyInquiries, inquiries, currentUser],
  );

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<FilterSlug>("all");
  const [view, setView] = useState<ListViewMode>("grid");
  const [page, setPage] = useState(1);
  const [myFilter, setMyFilter] = useState<DashboardFilter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const myRows = useMemo(
    () => mine.filter((item) => matchesDashboardFilter(item, myFilter)),
    [mine, myFilter],
  );
  const selectedMine = useMemo(
    () => (selectedId ? mine.find((item) => item.id === selectedId) ?? null : null),
    [mine, selectedId],
  );
  const myCounts = {
    all: mine.length,
    in_progress: mine.filter((i) => matchesDashboardFilter(i, "in_progress")).length,
    answered: mine.filter((i) => matchesDashboardFilter(i, "answered")).length,
    rejected: mine.filter((i) => matchesDashboardFilter(i, "rejected")).length,
  };

  const categoryCounts = useMemo(() => {
    const counts: Record<FilterSlug, number> = {
      all: published.length,
      employment: 0,
      administrative: 0,
      disciplinary: 0,
      "real-estate": 0,
      "private-schools": 0,
      other: 0,
    };
    for (const item of published) {
      const slug = item.category_slug as FilterSlug;
      if (slug in counts && slug !== "all") counts[slug] += 1;
    }
    return counts;
  }, [published]);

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

  const pageSize = 4;
  const pageItems = useMemo(
    () => paginate(filtered, page, pageSize),
    [filtered, page, pageSize],
  );

  const clearSearch = () => {
    setQuery("");
    setCategory("all");
    setPage(1);
  };

  return (
    <div className="space-y-5">
      <motion.div
        variants={enterFadeUpVariants}
        initial={reduceMotion ? false : "hidden"}
        animate="show"
        transition={enterTransition}
      >
        <h1 className="text-xl font-bold text-foreground sm:text-2xl">پایگاه دانش و قوانین</h1>
        <p className="mt-1 text-sm text-muted">پاسخ‌های رسمی منتشرشده اداره کل حقوقی</p>
      </motion.div>

      {/*
        RTL: first = visual right.
        راست: ایجاد سند + جزئیات | وسط: بانک + استعلام‌ها | چپ: جستجوی پیشرفته
      */}
      <div className="grid items-stretch gap-4 lg:grid-cols-[minmax(240px,0.9fr)_minmax(0,1.7fr)_minmax(240px,0.95fr)]">
        {/* Visual RIGHT */}
        <div className="order-3 flex h-full min-h-0 flex-col gap-4 lg:order-none">
          <Link
            to="/portal/new"
            className="inline-flex h-11 w-full shrink-0 items-center justify-center gap-2 rounded-[var(--radius-control)] bg-[color:var(--color-action)] px-4 text-sm font-semibold text-[color:var(--color-brand-foreground)] shadow-sm hover:bg-[color:var(--color-brand-hover)]"
          >
            <FilePlus2 className="h-4 w-4" strokeWidth={1.75} />
            ایجاد سند جدید
          </Link>

          <SurfaceCard as="section" padded={false} className="flex min-h-0 flex-1 flex-col">
            <header className="shrink-0 border-b border-[color:var(--color-border)] px-4 py-3">
              <h2 className="text-sm font-semibold text-foreground">جزئیات و گردش کار</h2>
              <p className="mt-0.5 text-xs text-muted">
                {selectedMine
                  ? toPersianDigits(selectedMine.tracking_code)
                  : "تایم‌لاین فقط برای استعلام‌های شما"}
              </p>
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto p-3">
              {selectedMine ? (
                <div className="space-y-3">
                  <div>
                    <p className="text-sm font-medium text-foreground">{selectedMine.title}</p>
                    <div className="mt-2">
                      <StatusBadge
                        status={selectedMine.status}
                        isArchived={selectedMine.is_archived}
                        showCode
                      />
                    </div>
                  </div>
                  <WorkflowStepper inquiry={selectedMine} />
                  {selectedMine.rejection_reason ? (
                    <div className="rounded-[var(--radius-control)] border border-[color:var(--color-danger)]/25 bg-[color:var(--color-danger-bg)] p-3 text-sm text-[color:var(--color-danger-fg)]">
                      علت رد: {selectedMine.rejection_reason}
                    </div>
                  ) : null}
                  {selectedMine.return_note ? (
                    <div className="rounded-[var(--radius-control)] border border-[color:var(--color-warn)]/30 bg-[color:var(--color-warn-bg)] p-3 text-sm text-[color:var(--color-warn-fg)]">
                      یادداشت بازگشت: {selectedMine.return_note}
                    </div>
                  ) : null}
                </div>
              ) : (
                <p className="rounded-[var(--radius-control)] border border-dashed border-[color:var(--color-border)] px-4 py-8 text-center text-sm text-muted">
                  یکی از استعلام‌های خودتان را انتخاب کنید.
                </p>
              )}
            </div>
          </SurfaceCard>
        </div>

        {/* Visual CENTER — knowledge + my inquiries */}
        <div className="order-1 flex min-h-0 min-w-0 flex-col gap-4 lg:order-none">
          <SurfaceCard as="section" padded={false} className="flex min-h-0 flex-[1.2] flex-col">
            <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[color:var(--color-border)] px-4 py-3">
              <div>
                <h2 className="text-sm font-semibold text-foreground">
                  بانک دانش و پاسخ‌های رسمی
                </h2>
                <p className="text-xs text-muted">
                  {toPersianDigits(filtered.length)} نتیجه
                </p>
              </div>
              <ViewSwitcher
                value={view}
                onChange={(mode) => {
                  setView(mode);
                  setPage(1);
                }}
              />
            </header>

            <div className="flex min-h-0 flex-1 flex-col p-3">
              {filtered.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center rounded-[var(--radius-control)] border border-dashed border-[color:var(--color-border)] px-4 py-10 text-center">
                  <FileQuestion className="mx-auto h-9 w-9 text-muted" />
                  <p className="mt-3 text-sm text-muted">نتیجه‌ای یافت نشد.</p>
                  <Link
                    to="/portal/new"
                    className="mt-4 inline-flex h-9 items-center rounded-[var(--radius-control)] bg-[color:var(--color-action)] px-3 text-xs font-medium text-[color:var(--color-brand-foreground)]"
                  >
                    ثبت استعلام حقوقی جدید
                  </Link>
                </div>
              ) : (
                <>
                  <div className="min-h-0 flex-1">
                    <AnimatePresence mode="wait" initial={false}>
                      {view === "table" ? (
                        <motion.div
                          key="table"
                          initial={reduceMotion ? false : { opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={reduceMotion ? undefined : { opacity: 0, y: 2 }}
                          transition={enterTransition}
                          className="grid h-full min-h-0 grid-cols-2 grid-rows-2 gap-3"
                        >
                          {pageItems.map((inquiry) => (
                            <Link
                              key={inquiry.id}
                              to={`/portal/inquiry/${inquiry.id}`}
                              className="lims-surface flex min-h-0 min-w-0 flex-col overflow-hidden p-3 transition-[border-color,box-shadow] duration-[var(--motion-hover)] hover:border-[color:var(--color-brand)]/30 hover:shadow-[var(--elevation-card-shadow-hover)]"
                            >
                              <p className="truncate text-sm font-semibold text-[color:var(--color-brand)]">
                                {inquiry.title}
                              </p>
                              <p className="mt-1 line-clamp-2 flex-1 text-xs leading-5 text-muted">
                                {inquiry.question_text}
                              </p>
                              <div className="mt-2 flex flex-wrap gap-x-2 gap-y-1 border-t border-[color:var(--color-border)] pt-2 text-[11px] text-muted">
                                <span className="truncate">{inquiry.category_title}</span>
                                <span className="tabular-nums">
                                  {toPersianDigits(
                                    inquiry.published_at_jalali ??
                                      inquiry.updated_at_jalali ??
                                      inquiry.created_at_jalali,
                                  )}
                                </span>
                                <span className="tabular-nums">
                                  {toPersianDigits(inquiry.view_count)} بازدید
                                </span>
                              </div>
                            </Link>
                          ))}
                        </motion.div>
                      ) : view === "list" ? (
                        <motion.div
                          key="list"
                          initial={reduceMotion ? false : { opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={reduceMotion ? undefined : { opacity: 0, y: 2 }}
                          transition={enterTransition}
                          className="grid h-full min-h-0 grid-cols-1 grid-rows-4 gap-2"
                        >
                          {pageItems.map((inquiry) => (
                            <Link
                              key={inquiry.id}
                              to={`/portal/inquiry/${inquiry.id}`}
                              className="lims-surface flex min-h-0 min-w-0 flex-col justify-center overflow-hidden px-3 py-2 transition-[border-color,box-shadow] duration-[var(--motion-hover)] hover:border-[color:var(--color-brand)]/30 hover:shadow-[var(--elevation-card-shadow-hover)]"
                            >
                              <p className="truncate text-sm font-semibold text-[color:var(--color-brand)]">
                                {inquiry.title}
                              </p>
                              <p className="mt-0.5 line-clamp-1 text-xs text-muted">
                                {inquiry.question_text}
                              </p>
                            </Link>
                          ))}
                        </motion.div>
                      ) : (
                        <motion.div
                          key="grid"
                          initial={reduceMotion ? false : { opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={reduceMotion ? undefined : { opacity: 0, y: 2 }}
                          transition={enterTransition}
                          className="grid h-full min-h-0 grid-cols-2 grid-rows-2 gap-3 [grid-template-columns:minmax(0,1fr)_minmax(0,1fr)]"
                        >
                          {pageItems.map((inquiry) => (
                            <PublishedInquiryCard
                              key={inquiry.id}
                              inquiry={inquiry}
                              className="min-h-0 min-w-0 overflow-hidden"
                            />
                          ))}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                  <div className="mt-3 shrink-0">
                    <Pagination
                      page={page}
                      pageSize={pageSize}
                      total={filtered.length}
                      onPageChange={setPage}
                    />
                  </div>
                </>
              )}
            </div>
          </SurfaceCard>

          <SurfaceCard as="section" padded={false} className="flex min-h-0 flex-1 flex-col">
            <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[color:var(--color-border)] px-4 py-3">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-control)] bg-[color:var(--color-brand-soft)] text-[color:var(--color-brand)]">
                  <ClipboardList className="h-4 w-4" strokeWidth={1.75} />
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-foreground">
                    استعلام‌های من و گردش کار پرونده
                  </h2>
                  <p className="text-xs text-muted">
                    {toPersianDigits(mine.length)} مورد · انتخاب برای تایم‌لاین
                  </p>
                </div>
              </div>
              <Link
                to="/portal/dashboard"
                className="text-xs font-medium text-[color:var(--color-brand)] hover:underline"
              >
                مشاهده کامل
              </Link>
            </header>

            <div className="flex shrink-0 gap-1.5 overflow-x-auto px-3 pt-3 pb-1 scrollbar-thin">
              {MY_TABS.map((tab) => {
                const active = myFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setMyFilter(tab.id);
                      setSelectedId(null);
                    }}
                    className={cn(
                      "inline-flex items-center gap-2 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                      active
                        ? "lims-nav-active-pill border-transparent text-white"
                        : "border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-foreground hover:bg-[color:var(--color-brand-soft)]",
                    )}
                    style={{ transitionDuration: `${MOTION_MS.hover}ms` }}
                  >
                    {tab.label}
                    <span
                      className={cn(
                        "rounded-full px-1.5 py-0.5 tabular-nums",
                        active
                          ? "bg-[color:var(--color-foreground)]/15"
                          : "bg-[color:var(--color-background)] text-muted",
                      )}
                    >
                      {toPersianDigits(myCounts[tab.id])}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-3">
              {myRows.length === 0 ? (
                <div className="rounded-[var(--radius-control)] border border-dashed border-[color:var(--color-border)] px-4 py-8 text-center text-sm text-muted">
                  در این وضعیت استعلامی ندارید.
                </div>
              ) : (
                <div className="space-y-1.5">
                  {myRows.map((row) => {
                    const active = selectedId === row.id;
                    return (
                      <button
                        key={row.id}
                        type="button"
                        onClick={() => setSelectedId(row.id)}
                        className={cn(
                          "flex w-full flex-col gap-2 rounded-[var(--radius-control)] border px-3 py-2.5 text-right transition-colors sm:flex-row sm:items-center sm:justify-between",
                          active
                            ? "border-[color:var(--color-brand)] bg-[color:var(--color-brand-soft)]"
                            : "border-[color:var(--color-border)] bg-[color:var(--color-surface)] hover:bg-[color:var(--color-background)]",
                        )}
                        style={{ transitionDuration: `${MOTION_MS.hover}ms` }}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground">{row.title}</p>
                          <p className="mt-1 text-[11px] text-muted">
                            ثبت: {toPersianDigits(row.created_at_jalali)} · {row.category_title}
                          </p>
                        </div>
                        <StatusBadge
                          status={row.status}
                          isArchived={row.is_archived}
                          showCode={false}
                        />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </SurfaceCard>
        </div>

        {/* Visual LEFT — جستجوی پیشرفته */}
        <aside className="order-2 flex h-full min-h-0 flex-col lg:order-none">
          <SurfaceCard padded={false} className="flex h-full min-h-0 flex-col">
            <header className="shrink-0 border-b border-[color:var(--color-border)] px-4 py-3">
              <h2 className="text-sm font-semibold text-foreground">جستجوی پیشرفته</h2>
              <p className="mt-0.5 text-xs text-muted">فیلتر همین‌جا روی بانک دانش اعمال می‌شود</p>
            </header>
            <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
              <div className="relative">
                <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[color:var(--color-action)]" />
                <Input
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setPage(1);
                  }}
                  placeholder="عنوان، سوال یا پاسخ…"
                  className="h-11 rounded-[var(--radius-control)] border-[color:var(--color-border)] bg-[color:var(--color-background)] pr-10 text-sm"
                  aria-label="جستجوی پیشرفته پایگاه دانش"
                />
                {query ? (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      setPage(1);
                    }}
                    className="absolute left-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted hover:bg-[color:var(--color-surface-2)]"
                    aria-label="پاک کردن عبارت"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>

              <div>
                <p className="mb-2 text-[11px] font-medium text-muted">دسته‌بندی</p>
                <motion.div
                  className="flex flex-col gap-1.5"
                  variants={staggerContainer}
                  initial={reduceMotion ? false : "hidden"}
                  animate="show"
                >
                  {FILTERS.map((item) => {
                    const active = category === item.slug;
                    const count = categoryCounts[item.slug] ?? 0;
                    return (
                      <motion.button
                        key={item.slug}
                        type="button"
                        variants={enterFadeUpVariants}
                        whileTap={reduceMotion ? undefined : { scale: TAP_SCALE }}
                        transition={tapTransition}
                        onClick={() => {
                          setCategory(item.slug);
                          setPage(1);
                        }}
                        className={cn(
                          "flex w-full items-center justify-between rounded-[var(--radius-control)] border px-3 py-2 text-right text-xs font-medium transition-colors",
                          active
                            ? "border-[color:var(--color-brand)] bg-[color:var(--color-brand-soft)] text-[color:var(--color-brand)]"
                            : "border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-foreground hover:bg-[color:var(--color-background)]",
                        )}
                      >
                        <span>{item.label}</span>
                        <span className="tabular-nums text-muted">{toPersianDigits(count)}</span>
                      </motion.button>
                    );
                  })}
                </motion.div>
              </div>

              <div className="mt-auto space-y-2 border-t border-[color:var(--color-border)] pt-3">
                <p className="text-xs text-muted">
                  نمایش:{" "}
                  <span className="font-semibold text-foreground">
                    {toPersianDigits(filtered.length)}
                  </span>{" "}
                  از {toPersianDigits(published.length)}
                </p>
                <button
                  type="button"
                  onClick={clearSearch}
                  className="inline-flex h-9 w-full items-center justify-center rounded-[var(--radius-control)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-xs font-medium text-muted hover:bg-[color:var(--color-brand-soft)] hover:text-[color:var(--color-brand)]"
                  style={{ transitionDuration: `${MOTION_MS.hover}ms` }}
                >
                  پاک کردن فیلترها
                </button>
              </div>
            </div>
          </SurfaceCard>
        </aside>
      </div>
    </div>
  );
}
