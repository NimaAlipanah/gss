import { useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, Search } from "lucide-react";

import { PublishedInquiryCard } from "@/components/portal/PublishedInquiryCard";
import {
  AdvancedDateFilter,
  type AdvancedDateFilterValue,
} from "@/components/ui/advanced-date-filter";
import { Input } from "@/components/ui/input";
import { enterTransition, MOTION_MS } from "@/components/ui/motion-presets";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination, paginate } from "@/components/ui/pagination";
import { ShamsiMiniCalendar } from "@/components/ui/shamsi-mini-calendar";
import { SurfaceCard } from "@/components/ui/surface-card";
import { ViewSwitcher, type ListViewMode } from "@/components/ui/view-switcher";
import { toPersianDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";
import { useLimsStore } from "@/store/lims-store";

const PAGE_SIZE = 20;
const CHEVRON_MS = 180;

type FaqItem = {
  id: string;
  question: string;
  meta?: string;
  answer: ReactNode;
};

type FaqCategory = {
  id: string;
  label: string;
  items: FaqItem[];
};

export default function PortalSearchPage() {
  const inquiries = useLimsStore((s) => s.inquiries);
  const published = useMemo(
    () => inquiries.filter((i) => i.status === "PUBLISHED" && !i.is_archived),
    [inquiries],
  );

  const [query, setQuery] = useState("");
  const [view, setView] = useState<ListViewMode>("list");
  const [page, setPage] = useState(1);
  const [browseMode, setBrowseMode] = useState<"results" | "faq">("faq");
  const [activeCat, setActiveCat] = useState("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [range, setRange] = useState<AdvancedDateFilterValue>({
    dateFrom: "",
    dateTo: "",
    timeFrom: "",
    timeTo: "",
  });

  const filtered = useMemo(() => {
    const q = query.trim();
    return published.filter((item) => {
      if (range.dateFrom && item.created_at_jalali < range.dateFrom) return false;
      if (range.dateTo && item.created_at_jalali > `${range.dateTo} ۹۹:۹۹`) return false;
      if (!q) return true;
      const hay = `${item.title} ${item.question_text} ${item.answers.at(-1)?.response_text ?? ""} ${item.applicant_name} ${item.applicant_hrm.national_id}`;
      return hay.includes(q);
    });
  }, [published, query, range]);

  const faqCategories: FaqCategory[] = useMemo(() => {
    const bySlug = new Map<string, FaqCategory>();
    published.forEach((item) => {
      const id = item.category_slug;
      if (!bySlug.has(id)) {
        bySlug.set(id, { id, label: item.category_title, items: [] });
      }
      bySlug.get(id)!.items.push({
        id: item.id,
        question: item.title,
        meta: `${item.applicant_name} · ${toPersianDigits(item.created_at_jalali)}`,
        answer: (
          <div className="space-y-2">
            <p>{item.answers.at(-1)?.response_text ?? item.question_text}</p>
            <Link
              to={`/portal/inquiry/${item.id}`}
              className="text-xs font-medium text-[color:var(--color-brand)] hover:underline"
            >
              مشاهده کامل در پایگاه دانش
            </Link>
          </div>
        ),
      });
    });
    return [
      {
        id: "all",
        label: "همه",
        items: published.map((item) => ({
          id: item.id,
          question: item.title,
          meta: `${item.category_title} · ${toPersianDigits(item.created_at_jalali)}`,
          answer: (
            <div className="space-y-2">
              <p>{item.answers.at(-1)?.response_text ?? item.question_text}</p>
              <Link
                to={`/portal/inquiry/${item.id}`}
                className="text-xs font-medium text-[color:var(--color-brand)] hover:underline"
              >
                مشاهده کامل
              </Link>
            </div>
          ),
        })),
      },
      ...bySlug.values(),
    ];
  }, [published]);

  const activeFaq = faqCategories.find((c) => c.id === activeCat) ?? faqCategories[0];
  const pageRows = paginate(filtered, page, PAGE_SIZE);

  return (
    <div className="space-y-3">
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_220px] lg:items-start">
        <div className="space-y-3">
          <PageHeader
            className="mb-0"
            title="جستجوی پایگاه دانش حقوقی"
            description="مرور دسته‌ای FAQ یا جستجوی پیشرفته با نمایش جدولی / فهرستی / پنجره‌ای"
          />

          {/* Segmented: FAQ | نتایج */}
          <div className="inline-flex rounded-[var(--radius-control)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-0.5 shadow-[var(--elevation-card-shadow)]">
            {(
              [
                { id: "faq" as const, label: "مرور FAQ تب‌دار" },
                { id: "results" as const, label: "نتایج جستجو" },
              ] as const
            ).map((tab) => {
              const selected = browseMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setBrowseMode(tab.id)}
                  className={cn(
                    "rounded-[calc(var(--radius-control)-2px)] px-3 py-1.5 text-xs font-medium transition-colors",
                    selected
                      ? "bg-[color:var(--color-brand)] text-white"
                      : "text-[color:var(--color-muted)] hover:text-[color:var(--color-foreground)]",
                  )}
                  style={{ transitionDuration: `${MOTION_MS.hover}ms` }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {browseMode === "faq" ? (
            <div className="space-y-2.5">
              {/* Category pills — سبک U1، class محلی */}
              <div className="flex gap-1.5 overflow-x-auto pb-0.5 scrollbar-thin">
                {faqCategories.map((cat) => {
                  const selected = cat.id === activeFaq?.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setActiveCat(cat.id);
                        setOpenId(null);
                      }}
                      className={cn(
                        "inline-flex shrink-0 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                        selected
                          ? "border-[color:var(--color-brand)] bg-[color:var(--color-brand)] text-white"
                          : "border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-[color:var(--color-foreground)] hover:bg-[color:var(--color-brand-soft)]",
                      )}
                      style={{ transitionDuration: `${MOTION_MS.hover}ms` }}
                    >
                      {cat.label}
                      <span
                        className={cn(
                          "mr-1.5 tabular-nums opacity-80",
                          selected ? "text-white/80" : "text-[color:var(--color-muted)]",
                        )}
                      >
                        {toPersianDigits(cat.items.length)}
                      </span>
                    </button>
                  );
                })}
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={activeFaq?.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                  transition={enterTransition}
                  className="space-y-1.5"
                >
                  {(activeFaq?.items ?? []).length === 0 ? (
                    <div className="rounded-[var(--radius-control)] border border-dashed border-[color:var(--color-border)] px-4 py-8 text-center text-sm text-[color:var(--color-muted)]">
                      موردی در این دسته نیست.
                    </div>
                  ) : (
                    (activeFaq?.items ?? []).map((item) => {
                      const open = openId === item.id;
                      return (
                        <div
                          key={item.id}
                          className="overflow-hidden rounded-[var(--radius-control)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)]"
                        >
                          <button
                            type="button"
                            className="flex w-full items-start justify-between gap-2 px-3 py-2.5 text-right"
                            onClick={() => setOpenId(open ? null : item.id)}
                          >
                            <span className="min-w-0">
                              <span className="block text-sm font-semibold leading-5 text-[color:var(--color-foreground)]">
                                {item.question}
                              </span>
                              {item.meta ? (
                                <span className="mt-0.5 block text-[10px] text-[color:var(--color-muted)]">
                                  {item.meta}
                                </span>
                              ) : null}
                            </span>
                            <motion.span
                              animate={{ rotate: open ? 180 : 0 }}
                              transition={{ duration: CHEVRON_MS / 1000, ease: "easeOut" }}
                              className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[color:var(--color-background)]"
                            >
                              <ChevronDown className="h-3.5 w-3.5 text-[color:var(--color-muted)]" />
                            </motion.span>
                          </button>
                          <AnimatePresence initial={false}>
                            {open ? (
                              <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: "auto", opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                transition={enterTransition}
                                className="overflow-hidden"
                              >
                                <div className="border-t border-[color:var(--color-border)] px-3 py-2.5 text-sm leading-7 text-[color:var(--color-muted)]">
                                  {item.answer}
                                </div>
                              </motion.div>
                            ) : null}
                          </AnimatePresence>
                        </div>
                      );
                    })
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="relative">
                <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[color:var(--color-muted)]" />
                <Input
                  className="h-10 rounded-[var(--radius-control)] pr-10"
                  placeholder="جستجو در عنوان، متن، نام متقاضی یا کد ملی..."
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(1);
                  }}
                />
              </div>

              <AdvancedDateFilter
                value={range}
                onChange={(next) => {
                  setRange(next);
                  setPage(1);
                }}
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-[color:var(--color-muted)]">
                  {toPersianDigits(filtered.length)} نتیجه یافت شد
                </p>
                <ViewSwitcher value={view} onChange={setView} />
              </div>

              {pageRows.length === 0 ? (
                <div className="rounded-[var(--radius-control)] border border-dashed border-[color:var(--color-border)] px-4 py-10 text-center text-sm text-[color:var(--color-muted)]">
                  موردی مطابق فیلترها یافت نشد.
                </div>
              ) : view === "table" ? (
                <div className="overflow-x-auto rounded-[var(--radius-control)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)]">
                  <table className="min-w-full text-sm">
                    <thead className="bg-[color:var(--color-background)] text-xs text-[color:var(--color-muted)]">
                      <tr>
                        <th className="px-3 py-2.5 text-right font-medium">عنوان</th>
                        <th className="px-3 py-2.5 text-right font-medium">متقاضی</th>
                        <th className="px-3 py-2.5 text-right font-medium">کد ملی</th>
                        <th className="px-3 py-2.5 text-right font-medium">دسته</th>
                        <th className="px-3 py-2.5 text-right font-medium">تاریخ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pageRows.map((row) => (
                        <tr
                          key={row.id}
                          className="border-t border-[color:var(--color-border)] hover:bg-[color:var(--color-brand-soft)]/40"
                        >
                          <td className="px-3 py-2.5">
                            <Link
                              to={`/portal/inquiry/${row.id}`}
                              className="font-medium text-[color:var(--color-brand)]"
                            >
                              {row.title}
                            </Link>
                          </td>
                          <td className="px-3 py-2.5">{row.applicant_name}</td>
                          <td className="px-3 py-2.5">
                            {toPersianDigits(row.applicant_hrm.national_id)}
                          </td>
                          <td className="px-3 py-2.5">{row.category_title}</td>
                          <td className="whitespace-nowrap px-3 py-2.5">
                            {toPersianDigits(row.created_at_jalali)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : view === "grid" ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {pageRows.map((row) => (
                    <PublishedInquiryCard key={row.id} inquiry={row} />
                  ))}
                </div>
              ) : (
                <div className="space-y-2">
                  {pageRows.map((row) => (
                    <article
                      key={row.id}
                      className="rounded-[var(--radius-control)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-3"
                    >
                      <Link
                        to={`/portal/inquiry/${row.id}`}
                        className="text-sm font-semibold text-[color:var(--color-brand)]"
                      >
                        {row.title}
                      </Link>
                      <p className="mt-1 line-clamp-2 text-sm leading-7 text-[color:var(--color-muted)]">
                        {row.question_text}
                      </p>
                      <p className="mt-2 text-[11px] text-[color:var(--color-muted)]">
                        {row.applicant_name} · کد ملی{" "}
                        {toPersianDigits(row.applicant_hrm.national_id)} · {row.category_title} ·{" "}
                        {toPersianDigits(row.created_at_jalali)}
                      </p>
                    </article>
                  ))}
                </div>
              )}

              <Pagination
                page={page}
                pageSize={PAGE_SIZE}
                total={filtered.length}
                onPageChange={setPage}
              />
            </div>
          )}
        </div>

        {/* سایدبار تقویم — visually attached */}
        <aside className="lg:sticky lg:top-24">
          <SurfaceCard padded={false} className="overflow-hidden">
            <div className="border-b border-[color:var(--color-border)] px-3 py-2">
              <p className="text-xs font-semibold text-[color:var(--color-foreground)]">
                تقویم هجری شمسی
              </p>
              <p className="text-[10px] leading-4 text-[color:var(--color-muted)]">
                مرجع زمانی سریع؛ فیلتر تاریخ نتایج از نوار زیر جستجو اعمال می‌شود.
              </p>
            </div>
            <div className="p-2">
              <ShamsiMiniCalendar compact className="border-0 shadow-none" />
            </div>
          </SurfaceCard>
        </aside>
      </div>
    </div>
  );
}
