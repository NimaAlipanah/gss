import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Eye,
  Filter,
  Inbox,
  MessageSquare,
  Search,
  UserPlus,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

import { SectionCard, SLABadge, StatusBadge } from "@/components/primitives";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import {
  AdvancedDateFilter,
  type AdvancedDateFilterValue,
} from "@/components/ui/advanced-date-filter";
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
import { toast } from "@/components/ui/toast";
import { ViewSwitcher, type ListViewMode } from "@/components/ui/view-switcher";
import {
  EMPTY_EXPERT_FILTERS,
  EXPERT_TAB_LABELS,
  filterExpertComments,
  filterExpertInquiries,
  type ExpertFilters,
  type ExpertInboxTab,
} from "@/lib/expert-queue";
import { toPersianDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";
import { useLimsStore } from "@/store/lims-store";
import type { Inquiry, InquirySource, LegalCategorySlug } from "@/types";

const TABS: ExpertInboxTab[] = ["inbox", "unassigned", "drafts", "outbox", "comments"];
const PAGE_SIZE = 20;

function parseExpertTab(value: string | null): ExpertInboxTab {
  return TABS.includes(value as ExpertInboxTab) ? (value as ExpertInboxTab) : "inbox";
}

export default function ExpertInboxPage() {
  const reduceMotion = useReducedMotion();
  const [searchParams, setSearchParams] = useSearchParams();
  const user = useLimsStore((s) => s.currentUser);
  const inquiries = useLimsStore((s) => s.inquiries);
  const comments = useLimsStore((s) => s.comments);
  const categories = useLimsStore((s) => s.categories);
  const claimInquiry = useLimsStore((s) => s.claimInquiry);
  const moderateComment = useLimsStore((s) => s.moderateComment);
  const getBadgeCounters = useLimsStore((s) => s.getBadgeCounters);
  const badges = getBadgeCounters();

  const [tab, setTabState] = useState<ExpertInboxTab>(() => parseExpertTab(searchParams.get("tab")));

  const setTab = (next: ExpertInboxTab) => {
    setTabState(next);
    setSearchParams(
      (prev) => {
        const params = new URLSearchParams(prev);
        if (next === "inbox") params.delete("tab");
        else params.set("tab", next);
        return params;
      },
      { replace: true },
    );
  };

  useEffect(() => {
    setTabState(parseExpertTab(searchParams.get("tab")));
  }, [searchParams]);
  const [filters, setFilters] = useState<ExpertFilters>(EMPTY_EXPERT_FILTERS);
  const [range, setRange] = useState<AdvancedDateFilterValue>({
    dateFrom: "",
    dateTo: "",
    timeFrom: "",
    timeTo: "",
  });
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [view, setView] = useState<ListViewMode>("table");
  const [page, setPage] = useState(1);
  const [claimTarget, setClaimTarget] = useState<Inquiry | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    commentId: string;
    action: "APPROVE" | "REJECT" | "ESCALATE";
  } | null>(null);

  const mergedFilters: ExpertFilters = {
    ...filters,
    dateFrom: range.dateFrom || filters.dateFrom,
    dateTo: range.dateTo || filters.dateTo,
  };

  const tabCounts = useMemo(
    () => ({
      inbox: filterExpertInquiries(inquiries, "inbox", user.id, EMPTY_EXPERT_FILTERS).length,
      unassigned: filterExpertInquiries(inquiries, "unassigned", user.id, EMPTY_EXPERT_FILTERS)
        .length,
      drafts: filterExpertInquiries(inquiries, "drafts", user.id, EMPTY_EXPERT_FILTERS).length,
      outbox: filterExpertInquiries(inquiries, "outbox", user.id, EMPTY_EXPERT_FILTERS).length,
      comments: filterExpertComments(comments).length,
    }),
    [inquiries, comments, user.id],
  );

  const rows = useMemo(
    () =>
      tab === "comments" ? [] : filterExpertInquiries(inquiries, tab, user.id, mergedFilters),
    [tab, inquiries, user.id, mergedFilters],
  );

  const pageRows = paginate(rows, page, PAGE_SIZE);
  const pendingComments = useMemo(() => filterExpertComments(comments), [comments]);
  const rootCategories = categories.filter((c) => !c.parent_id);

  return (
    <div className="space-y-5">
      <motion.div
        className="flex flex-wrap items-end justify-between gap-3"
        variants={enterFadeUpVariants}
        initial={reduceMotion ? false : "hidden"}
        animate="show"
        transition={enterTransition}
      >
        <div>
          <h1 className="text-xl font-bold sm:text-2xl">کارتابل کارشناس حقوقی</h1>
          <p className="mt-1 text-sm text-muted">
            وارده، صف عمومی، پیش‌نویس‌ها، صادره و نظرات — پیش‌نویس‌ها فقط در تب اختصاصی
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <Badge tone="draft">وارده: {toPersianDigits(badges.assignedInbox)}</Badge>
          <Badge tone="warning">بدون مسئول: {toPersianDigits(badges.unassigned)}</Badge>
          <Badge tone="draft">صادره: {toPersianDigits(badges.outbound)}</Badge>
          <Badge tone="danger">خطای پرگار: {toPersianDigits(badges.peykarErrors)}</Badge>
        </div>
      </motion.div>

      {/* Tabs — brand active pill */}
      <div
        className="flex gap-1 overflow-x-auto rounded-[var(--radius-card)] border border-border bg-surface p-1 shadow-[var(--elevation-card-shadow)] scrollbar-thin"
        role="tablist"
        aria-label="تب‌های کارتابل کارشناس"
      >
        {TABS.map((item) => {
          const active = tab === item;
          return (
            <button
              key={item}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setTab(item);
                setPage(1);
              }}
              className={cn(
                "relative inline-flex shrink-0 items-center gap-2 rounded-[var(--radius-control)] px-3 py-2 text-xs font-medium transition-colors duration-[var(--motion-hover)] sm:text-sm",
                active ? "text-white" : "text-foreground hover:bg-slate-50",
              )}
            >
              {active ? (
                <motion.span
                  layoutId={reduceMotion ? undefined : "expert-tab-pill"}
                  className="absolute inset-0 rounded-[var(--radius-control)] bg-brand"
                  transition={enterTransition}
                />
              ) : null}
              <span className="relative z-10">{EXPERT_TAB_LABELS[item]}</span>
              <span
                className={cn(
                  "relative z-10 rounded-full px-1.5 py-0.5 text-[10px]",
                  active ? "bg-white/20" : "bg-slate-100",
                )}
              >
                {toPersianDigits(tabCounts[item])}
              </span>
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {tab !== "comments" ? (
          <motion.div
            key="filters"
            initial={reduceMotion ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: 2 }}
            transition={enterTransition}
          >
            <SectionCard title="فیلتر و جستجو" icon={Filter} description="کد رهگیری، دسته، منبع و بازه زمانی">
              <div className="grid items-end gap-2 md:grid-cols-2 xl:grid-cols-4">
                <label className="space-y-1 text-xs">
                  <span className="text-muted">کد رهگیری</span>
                  <div className="relative">
                    <Search className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
                    <Input
                      className="h-9 rounded-[var(--radius-control)] pr-8 text-sm"
                      value={filters.trackingCode}
                      onChange={(e) => {
                        setFilters((f) => ({ ...f, trackingCode: e.target.value }));
                        setPage(1);
                      }}
                      placeholder="جستجوی کد"
                    />
                  </div>
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-muted">دسته‌بندی</span>
                  <select
                    className="h-9 w-full rounded-[var(--radius-control)] border border-border bg-surface px-3 text-sm"
                    value={filters.categorySlug}
                    onChange={(e) => {
                      setFilters((f) => ({
                        ...f,
                        categorySlug: e.target.value as LegalCategorySlug | "all",
                      }));
                      setPage(1);
                    }}
                  >
                    <option value="all">همه</option>
                    {rootCategories.map((cat) => (
                      <option key={cat.id} value={cat.slug}>
                        {cat.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-muted">منبع</span>
                  <select
                    className="h-9 w-full rounded-[var(--radius-control)] border border-border bg-surface px-3 text-sm"
                    value={filters.source}
                    onChange={(e) => {
                      setFilters((f) => ({ ...f, source: e.target.value as InquirySource | "all" }));
                      setPage(1);
                    }}
                  >
                    <option value="all">همه</option>
                    <option value="PORTAL">پورتال مای</option>
                    <option value="PEYKAR">پرگار</option>
                    <option value="INTERNAL">داخلی</option>
                  </select>
                </label>
                <div className="flex items-end justify-end">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    className="h-9 w-full xl:w-auto"
                    onClick={() => {
                      setFilters(EMPTY_EXPERT_FILTERS);
                      setRange({ dateFrom: "", dateTo: "", timeFrom: "", timeTo: "" });
                      setPage(1);
                    }}
                  >
                    پاک کردن فیلترها
                  </Button>
                </div>
              </div>
              <div className="mt-2">
                <AdvancedDateFilter
                  value={range}
                  onChange={(next) => {
                    setRange(next);
                    setPage(1);
                  }}
                  className="rounded-[var(--radius-control)]"
                />
              </div>
            </SectionCard>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {actionMessage ? (
        <div className="rounded-[var(--radius-card)] border border-sky-200 bg-sky-50 px-3 py-2 text-sm text-status-draft-fg">
          {actionMessage}
        </div>
      ) : null}

      <AnimatePresence mode="wait" initial={false}>
        {tab === "comments" ? (
          <motion.div
            key="comments"
            initial={reduceMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: 4 }}
            transition={enterTransition}
          >
            <SectionCard title="نظرات در انتظار بررسی کارشناس" icon={MessageSquare}>
              <div className="space-y-3">
                {pendingComments.length === 0 ? (
                  <EmptyState text="نظر در انتظار کارشناسی وجود ندارد." />
                ) : (
                  <motion.div
                    className="space-y-3"
                    variants={staggerContainer}
                    initial={reduceMotion ? false : "hidden"}
                    animate="show"
                  >
                    {pendingComments.map((comment) => {
                      const inquiry = inquiries.find((i) => i.id === comment.inquiry_id);
                      return (
                        <motion.article
                          key={comment.id}
                          variants={enterFadeUpVariants}
                          whileHover={reduceMotion ? undefined : { y: -1 }}
                          transition={hoverTransition}
                          className={cn(
                            "rounded-[var(--radius-card)] border border-border bg-surface p-4",
                            "shadow-[var(--elevation-card-shadow)] transition-[box-shadow,border-color] duration-[var(--motion-hover)]",
                            "[@media(hover:hover)_and_(pointer:fine)]:hover:border-brand/25 [@media(hover:hover)_and_(pointer:fine)]:hover:shadow-[var(--elevation-card-shadow-hover)]",
                          )}
                        >
                          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                            <p className="text-sm font-semibold text-brand">
                              {toPersianDigits(inquiry?.tracking_code ?? comment.inquiry_id)}
                            </p>
                            <Badge tone="warning">{comment.type}</Badge>
                          </div>
                          <p className="text-sm leading-7">{comment.text}</p>
                          <textarea
                            className="mt-3 min-h-[72px] w-full rounded-[var(--radius-control)] border border-border px-3 py-2 text-sm"
                            placeholder="پاسخ تکمیلی کارشناس (اختیاری)"
                            value={replyDrafts[comment.id] ?? ""}
                            onChange={(e) =>
                              setReplyDrafts((prev) => ({ ...prev, [comment.id]: e.target.value }))
                            }
                          />
                          <div className="mt-3 flex flex-wrap gap-2">
                            <motion.div
                              whileTap={reduceMotion ? undefined : { scale: TAP_SCALE }}
                              transition={tapTransition}
                            >
                              <Button
                                size="sm"
                                variant="success"
                                onClick={() =>
                                  setConfirmAction({ commentId: comment.id, action: "APPROVE" })
                                }
                              >
                                تأیید مستقیم
                              </Button>
                            </motion.div>
                            <motion.div
                              whileTap={reduceMotion ? undefined : { scale: TAP_SCALE }}
                              transition={tapTransition}
                            >
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  setConfirmAction({ commentId: comment.id, action: "ESCALATE" })
                                }
                              >
                                ارجاع به مدیرکل
                              </Button>
                            </motion.div>
                            <motion.div
                              whileTap={reduceMotion ? undefined : { scale: TAP_SCALE }}
                              transition={tapTransition}
                            >
                              <Button
                                size="sm"
                                variant="danger"
                                onClick={() =>
                                  setConfirmAction({ commentId: comment.id, action: "REJECT" })
                                }
                              >
                                رد نظر
                              </Button>
                            </motion.div>
                          </div>
                        </motion.article>
                      );
                    })}
                  </motion.div>
                )}
              </div>
            </SectionCard>
          </motion.div>
        ) : (
          <motion.div
            key={`queue-${tab}`}
            initial={reduceMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: 4 }}
            transition={enterTransition}
          >
            <SectionCard
              title={EXPERT_TAB_LABELS[tab]}
              icon={Inbox}
              description={`${toPersianDigits(rows.length)} مورد`}
              actions={<ViewSwitcher value={view} onChange={setView} />}
            >
              {rows.length === 0 ? (
                <EmptyState text="موردی با فیلترهای فعلی یافت نشد." />
              ) : view === "grid" ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {pageRows.map((row) => (
                    <InquiryCard
                      key={row.id}
                      row={row}
                      tab={tab}
                      onClaim={() => setClaimTarget(row)}
                      reduceMotion={!!reduceMotion}
                    />
                  ))}
                </div>
              ) : view === "list" ? (
                <div className="space-y-2">
                  {pageRows.map((row) => (
                    <InquiryListRow
                      key={row.id}
                      row={row}
                      tab={tab}
                      onClaim={() => setClaimTarget(row)}
                      reduceMotion={!!reduceMotion}
                    />
                  ))}
                </div>
              ) : (
                <div className="overflow-x-auto rounded-[var(--radius-card)] border border-border">
                  <table className="min-w-full text-sm">
                    <thead className="sticky top-0 z-10 bg-slate-50/95 text-[11px] text-muted backdrop-blur">
                      <tr>
                        <th className="px-2.5 py-2 text-right font-medium">کد</th>
                        <th className="px-2.5 py-2 text-right font-medium">عنوان</th>
                        <th className="px-2.5 py-2 text-right font-medium">متقاضی / کد ملی</th>
                        <th className="px-2.5 py-2 text-right font-medium">منبع</th>
                        <th className="px-2.5 py-2 text-right font-medium">دسته‌بندی</th>
                        <th className="px-2.5 py-2 text-right font-medium">تاریخ</th>
                        <th className="px-2.5 py-2 text-right font-medium">وضعیت</th>
                        {tab === "outbox" ? (
                          <th className="px-2.5 py-2 text-right font-medium">SLA مدیرکل</th>
                        ) : null}
                        <th className="px-2.5 py-2 text-right font-medium">عملیات</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pageRows.map((row) => (
                        <motion.tr
                          key={row.id}
                          whileHover={
                            reduceMotion ? undefined : { backgroundColor: "rgba(241,245,249,0.85)" }
                          }
                          transition={hoverTransition}
                          className="border-t border-border align-middle"
                        >
                          <td className="px-2.5 py-2 whitespace-nowrap font-semibold text-brand">
                            {toPersianDigits(row.tracking_code)}
                          </td>
                          <td className="px-2.5 py-2 min-w-[11rem]">
                            <p className="line-clamp-2 font-medium leading-5">{row.title}</p>
                          </td>
                          <td className="px-2.5 py-2 text-xs text-muted">
                            <p>{row.applicant_name}</p>
                            <p>{toPersianDigits(row.applicant_hrm.national_id)}</p>
                          </td>
                          <td className="px-2.5 py-2">
                            <Badge tone={row.source === "PEYKAR" ? "warning" : "draft"}>
                              {row.source}
                            </Badge>
                          </td>
                          <td className="px-2.5 py-2 text-xs">{row.category_title}</td>
                          <td className="px-2.5 py-2 whitespace-nowrap text-xs text-muted">
                            {toPersianDigits(row.created_at_jalali)}
                          </td>
                          <td className="px-2.5 py-2">
                            <StatusBadge status={row.status} showCode />
                          </td>
                          {tab === "outbox" ? (
                            <td className="min-w-[190px] px-2.5 py-2">
                              <SLABadge
                                slaElapsedHours={row.sla_elapsed_hours}
                                totalDaysElapsed={row.total_days_elapsed}
                                mode="manager"
                              />
                            </td>
                          ) : null}
                          <td className="px-2.5 py-2">
                            <RowActions
                              tab={tab}
                              row={row}
                              onClaim={() => setClaimTarget(row)}
                              reduceMotion={!!reduceMotion}
                            />
                          </td>
                        </motion.tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <div className="mt-4">
                <Pagination
                  page={page}
                  pageSize={PAGE_SIZE}
                  total={rows.length}
                  onPageChange={setPage}
                />
              </div>
            </SectionCard>
          </motion.div>
        )}
      </AnimatePresence>

      <ConfirmModal
        open={Boolean(claimTarget)}
        title="برداشتن پرونده"
        description={`آیا از تخصیص پرونده ${claimTarget?.tracking_code ?? ""} به کارتابل خود اطمینان دارید؟`}
        confirmLabel="تأیید برداشت"
        onClose={() => setClaimTarget(null)}
        onConfirm={() => {
          if (!claimTarget) return;
          claimInquiry(claimTarget.id, user.id, user.full_name);
          const msg = `پرونده ${claimTarget.tracking_code} برداشته شد.`;
          setActionMessage(msg);
          toast(msg);
          setTab("drafts");
        }}
      />

      <ConfirmModal
        open={Boolean(confirmAction)}
        title="تأیید اقدام روی نظر"
        description="این اقدام وضعیت نظر کاربر را تغییر می‌دهد."
        confirmLabel="تأیید"
        danger={confirmAction?.action === "REJECT"}
        onClose={() => setConfirmAction(null)}
        onConfirm={() => {
          if (!confirmAction) return false;
          const result = moderateComment(confirmAction.commentId, confirmAction.action, {
            expert_reply: replyDrafts[confirmAction.commentId],
            rejection_reason:
              confirmAction.action === "REJECT"
                ? replyDrafts[confirmAction.commentId]?.trim() ||
                  "نظر با سیاست‌های محتوایی سامانه مغایرت دارد."
                : undefined,
          });
          setActionMessage(result.message);
          toast(result.message);
          return result.ok;
        }}
      />
    </div>
  );
}

function RowActions({
  tab,
  row,
  onClaim,
  reduceMotion,
}: {
  tab: ExpertInboxTab;
  row: Inquiry;
  onClaim: () => void;
  reduceMotion: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {tab === "unassigned" ? (
        <motion.div
          whileTap={reduceMotion ? undefined : { scale: TAP_SCALE }}
          transition={tapTransition}
        >
          <Button size="sm" onClick={onClaim}>
            <UserPlus className="h-3.5 w-3.5" />
            برداشتن پرونده
          </Button>
        </motion.div>
      ) : null}
      <motion.div
        whileTap={reduceMotion ? undefined : { scale: TAP_SCALE }}
        transition={tapTransition}
        className="inline-flex"
      >
        <Link
          to={`/admin/expert/inquiry/${row.id}`}
          className={cn(
            "inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-control)] border border-brand/30 bg-surface px-3 text-xs font-medium text-brand",
            "shadow-[var(--elevation-card-shadow)] transition-[background-color,box-shadow] duration-[var(--motion-hover)]",
            "[@media(hover:hover)_and_(pointer:fine)]:hover:bg-blue-50 [@media(hover:hover)_and_(pointer:fine)]:hover:shadow-[var(--elevation-card-shadow-hover)]",
          )}
        >
          <Eye className="h-3.5 w-3.5" />
          بررسی / F01
        </Link>
      </motion.div>
    </div>
  );
}

function InquiryCard({
  row,
  tab,
  onClaim,
  reduceMotion,
}: {
  row: Inquiry;
  tab: ExpertInboxTab;
  onClaim: () => void;
  reduceMotion: boolean;
}) {
  return (
    <motion.article
      whileHover={reduceMotion ? undefined : { y: -1 }}
      transition={hoverTransition}
      className={cn(
        "rounded-[var(--radius-card)] border border-border bg-surface p-4",
        "shadow-[var(--elevation-card-shadow)] transition-[box-shadow,border-color] duration-[var(--motion-hover)]",
        "[@media(hover:hover)_and_(pointer:fine)]:hover:border-brand/25 [@media(hover:hover)_and_(pointer:fine)]:hover:shadow-[var(--elevation-card-shadow-hover)]",
      )}
    >
      <div className="mb-2 flex items-start justify-between gap-2">
        <p className="font-semibold text-brand">{toPersianDigits(row.tracking_code)}</p>
        <StatusBadge status={row.status} showCode />
      </div>
      <p className="text-sm font-medium">{row.title}</p>
      <p className="mt-2 text-xs leading-6 text-muted">
        {row.applicant_name} · {toPersianDigits(row.applicant_hrm.national_id)} · {row.category_title}
        <br />
        {toPersianDigits(row.created_at_jalali)}
      </p>
      {tab === "outbox" ? (
        <div className="mt-3">
          <SLABadge
            slaElapsedHours={row.sla_elapsed_hours}
            totalDaysElapsed={row.total_days_elapsed}
            mode="manager"
          />
        </div>
      ) : null}
      <div className="mt-3">
        <RowActions tab={tab} row={row} onClaim={onClaim} reduceMotion={reduceMotion} />
      </div>
    </motion.article>
  );
}

function InquiryListRow({
  row,
  tab,
  onClaim,
  reduceMotion,
}: {
  row: Inquiry;
  tab: ExpertInboxTab;
  onClaim: () => void;
  reduceMotion: boolean;
}) {
  return (
    <motion.article
      whileHover={reduceMotion ? undefined : { y: -1 }}
      transition={hoverTransition}
      className={cn(
        "rounded-[var(--radius-card)] border border-border bg-surface px-4 py-3",
        "shadow-[var(--elevation-card-shadow)] transition-[box-shadow,border-color] duration-[var(--motion-hover)]",
        "[@media(hover:hover)_and_(pointer:fine)]:hover:border-brand/25 [@media(hover:hover)_and_(pointer:fine)]:hover:shadow-[var(--elevation-card-shadow-hover)]",
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-brand">{toPersianDigits(row.tracking_code)}</p>
          <p className="mt-1 font-medium">{row.title}</p>
          <p className="mt-1 line-clamp-2 text-sm leading-7 text-muted">{row.question_text}</p>
          <p className="mt-2 text-xs text-muted">
            {row.applicant_name} · کد ملی {toPersianDigits(row.applicant_hrm.national_id)} ·{" "}
            {row.category_title} · {toPersianDigits(row.created_at_jalali)}
          </p>
        </div>
        <div className="space-y-2">
          <StatusBadge status={row.status} showCode />
          <RowActions tab={tab} row={row} onClaim={onClaim} reduceMotion={reduceMotion} />
        </div>
      </div>
    </motion.article>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="rounded-[var(--radius-card)] border border-dashed border-border px-4 py-10 text-center text-sm text-muted">
      {text}
    </div>
  );
}
