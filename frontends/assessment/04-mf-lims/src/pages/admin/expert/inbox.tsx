import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import {
  Eye,
  Filter,
  Inbox,
  MessageSquare,
  Search,
  UserPlus,
  XCircle,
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
import { Modal } from "@/components/ui/modal";
import {
  TAP_SCALE,
  enterFadeUpVariants,
  enterTransition,
  hoverTransition,
  staggerContainer,
  tapTransition,
} from "@/components/ui/motion-presets";
import { Pagination, paginate } from "@/components/ui/pagination";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { ViewSwitcher, type ListViewMode } from "@/components/ui/view-switcher";
import {
  EMPTY_EXPERT_FILTERS,
  EXPERT_INBOX_TABS,
  EXPERT_TAB_LABELS,
  filterExpertComments,
  filterExpertInquiries,
  normalizeExpertTab,
  sortExpertInboxInquiries,
  type ExpertFilters,
  type ExpertInboxTab,
} from "@/lib/expert-queue";
import { inquiryHasPeykarError } from "@/lib/peykar-scope";
import { toPersianDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";
import { useLimsStore } from "@/store/lims-store";
import {
  REJECTION_CATEGORY_LABELS,
  type CommentType,
  type Inquiry,
  type InquirySource,
  type LegalCategorySlug,
  type RejectionCategory,
  type UserComment,
} from "@/types";

const COMMENT_TYPE_LABELS: Record<CommentType, string> = {
  GENERAL: "عمومی",
  FOLLOW_UP: "سؤال پیگیری",
  ERROR_REPORT: "گزارش خطا",
  SUGGESTION: "پیشنهاد",
};

const COMMENT_STATUS_LABELS: Record<UserComment["status"], string> = {
  PENDING_EXPERT: "در انتظار کارشناس",
  PENDING_MANAGER: "ارجاع به مدیرکل",
  APPROVED: "تأییدشده",
  REJECTED: "ردشده",
};

type CommentOutcome = {
  id: string;
  status: UserComment["status"];
  message: string;
  rejection_reason?: string;
  expert_reply?: string;
  type: CommentType;
};

const selectClass =
  "h-10 w-full rounded-[var(--radius-control)] border border-[color:var(--color-border)] bg-[color:var(--color-background)] px-3 text-sm text-[color:var(--color-foreground)]";

function canClaimFromTab(tab: ExpertInboxTab): boolean {
  return tab === "inbox" || tab === "unassigned";
}

function canRejectFromTab(tab: ExpertInboxTab): boolean {
  return tab === "inbox" || tab === "unassigned";
}

type ExpertUiTab = Exclude<ExpertInboxTab, "drafts">;
const PAGE_SIZE = 20;

export default function ExpertInboxPage() {
  const reduceMotion = useReducedMotion();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const user = useLimsStore((s) => s.currentUser);
  const inquiries = useLimsStore((s) => s.inquiries);
  const comments = useLimsStore((s) => s.comments);
  const categories = useLimsStore((s) => s.categories);
  const claimInquiry = useLimsStore((s) => s.claimInquiry);
  const rejectByExpert = useLimsStore((s) => s.rejectByExpert);
  const moderateComment = useLimsStore((s) => s.moderateComment);
  const getBadgeCounters = useLimsStore((s) => s.getBadgeCounters);
  const badges = getBadgeCounters();

  const [tab, setTabState] = useState<ExpertUiTab>(() =>
    normalizeExpertTab(searchParams.get("tab")),
  );

  const setTab = (next: ExpertUiTab) => {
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

  const [filters, setFilters] = useState<ExpertFilters>(EMPTY_EXPERT_FILTERS);
  const [range, setRange] = useState<AdvancedDateFilterValue>({
    dateFrom: "",
    dateTo: "",
    timeFrom: "",
    timeTo: "",
  });
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [commentRejectReasons, setCommentRejectReasons] = useState<Record<string, string>>({});
  const [commentOutcomes, setCommentOutcomes] = useState<CommentOutcome[]>([]);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [view, setView] = useState<ListViewMode>("table");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const next = normalizeExpertTab(new URLSearchParams(location.search).get("tab"));
    setTabState((prev) => (prev === next ? prev : next));
    setPage(1);
  }, [location.search]);
  const [claimTarget, setClaimTarget] = useState<Inquiry | null>(null);
  const [rejectTarget, setRejectTarget] = useState<Inquiry | null>(null);
  const [rejectCategory, setRejectCategory] =
    useState<RejectionCategory>("INCOMPLETE_DOCS");
  const [rejectReason, setRejectReason] = useState("");
  const [rejectError, setRejectError] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    commentId: string;
    action: "APPROVE" | "ESCALATE";
  } | null>(null);
  const [rejectCommentId, setRejectCommentId] = useState<string | null>(null);
  const [commentActionError, setCommentActionError] = useState<string | null>(null);

  const mergedFilters: ExpertFilters = {
    ...filters,
    dateFrom: range.dateFrom || filters.dateFrom,
    dateTo: range.dateTo || filters.dateTo,
  };

  const domainScope = useMemo(
    () => ({ province: user.province }),
    [user.province],
  );

  const tabCounts = useMemo(
    () => ({
      inbox: filterExpertInquiries(inquiries, "inbox", user.id, EMPTY_EXPERT_FILTERS, domainScope)
        .length,
      unassigned: filterExpertInquiries(
        inquiries,
        "unassigned",
        user.id,
        EMPTY_EXPERT_FILTERS,
        domainScope,
      ).length,
      in_review: filterExpertInquiries(
        inquiries,
        "in_review",
        user.id,
        EMPTY_EXPERT_FILTERS,
        domainScope,
      ).length,
      returned: filterExpertInquiries(
        inquiries,
        "returned",
        user.id,
        EMPTY_EXPERT_FILTERS,
        domainScope,
      ).length,
      outbox: filterExpertInquiries(inquiries, "outbox", user.id, EMPTY_EXPERT_FILTERS, domainScope)
        .length,
      comments: filterExpertComments(comments).length,
    }),
    [inquiries, comments, user.id, domainScope],
  );

  const rows = useMemo(() => {
    if (tab === "comments") return [];
    return sortExpertInboxInquiries(
      filterExpertInquiries(inquiries, tab, user.id, mergedFilters, domainScope),
    );
  }, [tab, inquiries, user.id, mergedFilters, domainScope]);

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
            وارده · صف حوزه · در حال بررسی (DRAFT) · بازگشتی (RETURNED) · صادره · نظرات
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <Badge tone="draft">وارده: {toPersianDigits(badges.assignedInbox)}</Badge>
          <Badge tone="warning">بدون مسئول: {toPersianDigits(badges.unassigned)}</Badge>
          <Badge tone="neutral">بررسی: {toPersianDigits(badges.expertInReview)}</Badge>
          <Badge tone="danger" className="ring-1 ring-[color:var(--color-danger)]/35">
            اولویت · بازگشتی: {toPersianDigits(badges.expertReturned)}
          </Badge>
          <Badge tone="warning">نظرات: {toPersianDigits(badges.comments)}</Badge>
          <Badge tone="neutral">صادره: {toPersianDigits(badges.outbound)}</Badge>
          <Badge tone="danger">خطای پرگار: {toPersianDigits(badges.peykarErrors)}</Badge>
        </div>
      </motion.div>

      {/* Tabs — brand active pill */}
      <div
        className="flex gap-1 overflow-x-auto rounded-[var(--radius-card)] border border-border bg-surface p-1 shadow-[var(--elevation-card-shadow)] scrollbar-thin"
        role="tablist"
        aria-label="تب‌های کارتابل کارشناس"
      >
        {EXPERT_INBOX_TABS.map((item) => {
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
                active
                  ? "text-white"
                  : "text-[color:var(--color-muted)] hover:bg-[color:var(--color-brand-soft)] hover:text-[color:var(--color-foreground)]",
              )}
            >
              {active ? (
                <motion.span
                  layoutId={reduceMotion ? undefined : "expert-tab-pill"}
                  className="lims-nav-active-pill absolute inset-0 rounded-[var(--radius-control)]"
                  transition={enterTransition}
                />
              ) : null}
              <span className="relative z-10">{EXPERT_TAB_LABELS[item]}</span>
              <span
                className={cn(
                  "relative z-10 rounded-full px-1.5 py-0.5 text-[10px] tabular-nums",
                  active
                    ? "bg-white/20 text-white"
                    : "bg-[color:var(--color-brand-soft)] text-[color:var(--color-action)]",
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
                      className="h-9 rounded-[var(--radius-control)] bg-[color:var(--color-background)] pr-8 text-sm"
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
                    className="h-9 w-full rounded-[var(--radius-control)] border border-border bg-[color:var(--color-background)] px-3 text-sm text-foreground"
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
                    className="h-9 w-full rounded-[var(--radius-control)] border border-border bg-[color:var(--color-background)] px-3 text-sm text-foreground"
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
        <div className="rounded-[var(--radius-card)] border border-[color:var(--color-info)]/30 bg-[color:var(--color-info-bg)] px-3 py-2 text-sm text-status-draft-fg">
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
            <SectionCard
              title="نظرات در انتظار بررسی کارشناس"
              icon={MessageSquare}
              description="سه مسیر: تأیید · رد با علت · ارجاع به مدیرکل"
            >
              <div className="space-y-3">
                {commentOutcomes.length > 0 ? (
                  <div className="space-y-2 rounded-[var(--radius-control)] border border-[color:var(--color-border)] bg-[color:var(--color-background)]/60 p-3">
                    <p className="text-xs font-semibold text-[color:var(--color-foreground)]">
                      نتیجه اقدامات این نشست
                    </p>
                    {commentOutcomes.map((outcome) => (
                      <div
                        key={outcome.id}
                        className="rounded-[var(--radius-control)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 py-2 text-xs leading-6"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge
                            tone={
                              outcome.status === "APPROVED"
                                ? "safe"
                                : outcome.status === "REJECTED"
                                  ? "danger"
                                  : "warning"
                            }
                          >
                            {COMMENT_STATUS_LABELS[outcome.status]}
                          </Badge>
                          <span className="text-[color:var(--color-muted)]">
                            {COMMENT_TYPE_LABELS[outcome.type]}
                          </span>
                        </div>
                        <p className="mt-1 text-[color:var(--color-foreground)]">{outcome.message}</p>
                        {outcome.expert_reply ? (
                          <p className="mt-1 text-[color:var(--color-muted)]">
                            پاسخ کارشناس: {outcome.expert_reply}
                          </p>
                        ) : null}
                        {outcome.rejection_reason ? (
                          <p className="mt-1 text-[color:var(--color-danger-fg)]">
                            علت رد: {outcome.rejection_reason}
                          </p>
                        ) : null}
                      </div>
                    ))}
                  </div>
                ) : null}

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
                      const isFollowUp = comment.type === "FOLLOW_UP";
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
                            <div className="flex flex-wrap gap-1">
                              <Badge tone="warning">{COMMENT_TYPE_LABELS[comment.type]}</Badge>
                              <Badge tone="draft">{COMMENT_STATUS_LABELS[comment.status]}</Badge>
                            </div>
                          </div>
                          <p className="text-sm leading-7">{comment.text}</p>
                          <label className="mt-3 block space-y-1">
                            <span className="text-xs font-medium text-[color:var(--color-foreground)]">
                              {isFollowUp
                                ? "پاسخ کارشناس به سؤال پیگیری"
                                : "پاسخ تکمیلی کارشناس (اختیاری)"}
                              {isFollowUp ? (
                                <span className="mr-1 text-[color:var(--color-danger-fg)]">*</span>
                              ) : null}
                            </span>
                            <textarea
                              className="min-h-[72px] w-full rounded-[var(--radius-control)] border border-border bg-[color:var(--color-background)] px-3 py-2 text-sm text-foreground placeholder:text-muted"
                              placeholder={
                                isFollowUp
                                  ? "پاسخ پیگیری را بنویسید…"
                                  : "در صورت نیاز توضیح تکمیلی…"
                              }
                              value={replyDrafts[comment.id] ?? ""}
                              onChange={(e) =>
                                setReplyDrafts((prev) => ({
                                  ...prev,
                                  [comment.id]: e.target.value,
                                }))
                              }
                            />
                          </label>
                          <p className="mt-2 text-[11px] text-[color:var(--color-muted)]">
                            مسیرها: تأیید نمایش عمومی · رد با علت (≥۱۰ کاراکتر) · ارجاع به مدیرکل
                          </p>
                          <div className="mt-3 flex flex-wrap gap-2">
                            <motion.div
                              whileTap={reduceMotion ? undefined : { scale: TAP_SCALE }}
                              transition={tapTransition}
                            >
                              <Button
                                size="sm"
                                variant="success"
                                onClick={() => {
                                  if (
                                    isFollowUp &&
                                    (replyDrafts[comment.id] ?? "").trim().length < 10
                                  ) {
                                    setCommentActionError(
                                      "برای سؤال پیگیری، پاسخ کارشناس حداقل ۱۰ کاراکتر لازم است.",
                                    );
                                    toast(
                                      "برای سؤال پیگیری، پاسخ کارشناس حداقل ۱۰ کاراکتر لازم است.",
                                    );
                                    return;
                                  }
                                  setCommentActionError(null);
                                  setConfirmAction({
                                    commentId: comment.id,
                                    action: "APPROVE",
                                  });
                                }}
                              >
                                تأیید
                              </Button>
                            </motion.div>
                            <motion.div
                              whileTap={reduceMotion ? undefined : { scale: TAP_SCALE }}
                              transition={tapTransition}
                            >
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setCommentActionError(null);
                                  setConfirmAction({
                                    commentId: comment.id,
                                    action: "ESCALATE",
                                  });
                                }}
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
                                onClick={() => {
                                  setCommentActionError(null);
                                  setRejectCommentId(comment.id);
                                }}
                              >
                                رد با علت
                              </Button>
                            </motion.div>
                          </div>
                        </motion.article>
                      );
                    })}
                  </motion.div>
                )}
                {commentActionError ? (
                  <p
                    role="alert"
                    className="rounded-[var(--radius-control)] border border-[color:var(--color-danger)]/35 bg-[color:var(--color-danger-bg)] px-3 py-2 text-xs text-[color:var(--color-danger-fg)]"
                  >
                    {commentActionError}
                  </p>
                ) : null}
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
              description={
                tab === "unassigned"
                  ? `${toPersianDigits(rows.length)} مورد · صف fallback حوزه ${user.province} وقتی auto-assign کارشناس پیدا نکرد`
                  : tab === "inbox"
                    ? `${toPersianDigits(rows.length)} مورد · پذیرش صریح → شروع بررسی (DRAFT)`
                    : `${toPersianDigits(rows.length)} مورد`
              }
              actions={<ViewSwitcher value={view} onChange={setView} />}
            >
              {tab === "unassigned" ? (
                <p className="mb-3 rounded-[var(--radius-control)] border border-[color:var(--color-info)]/25 bg-[color:var(--color-info-bg)] px-3 py-2 text-xs leading-6 text-[color:var(--color-info-fg)]">
                  این صف فقط پرونده‌های بدون مسئول در استان شماست — fallback وقتی تخصیص خودکار
                  کارشناس فعالی نیافت. «برداشت» همان claim موجود است.
                </p>
              ) : null}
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
                      onReject={() => {
                        setRejectTarget(row);
                        setRejectReason("");
                        setRejectError(null);
                        setRejectCategory("INCOMPLETE_DOCS");
                      }}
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
                      onReject={() => {
                        setRejectTarget(row);
                        setRejectReason("");
                        setRejectError(null);
                        setRejectCategory("INCOMPLETE_DOCS");
                      }}
                      reduceMotion={!!reduceMotion}
                    />
                  ))}
                </div>
              ) : (
                <div className="overflow-x-auto rounded-[var(--radius-card)] border border-border bg-[color:var(--color-background)]/40">
                  <table className="min-w-full text-sm text-foreground">
                    <thead className="sticky top-0 z-10 bg-[color:var(--color-surface-2)] text-[11px] text-muted backdrop-blur">
                      <tr>
                        <th className="px-2.5 py-2 text-right font-medium">کد</th>
                        <th className="px-2.5 py-2 text-right font-medium">عنوان</th>
                        <th className="px-2.5 py-2 text-right font-medium">متقاضی / کد ملی</th>
                        <th className="px-2.5 py-2 text-right font-medium">منبع</th>
                        <th className="px-2.5 py-2 text-right font-medium">دسته‌بندی</th>
                        <th className="px-2.5 py-2 text-right font-medium">تاریخ</th>
                        <th className="px-2.5 py-2 text-right font-medium">وضعیت</th>
                        <th className="px-2.5 py-2 text-right font-medium">
                          {tab === "outbox" ? "SLA مدیرکل" : "SLA کارشناس"}
                        </th>
                        <th className="px-2.5 py-2 text-right font-medium">عملیات</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pageRows.map((row) => (
                        <motion.tr
                          key={row.id}
                          transition={hoverTransition}
                          className={cn(
                            "border-t border-border align-middle transition-colors duration-[var(--motion-hover)] [@media(hover:hover)_and_(pointer:fine)]:hover:bg-[color:var(--color-brand-soft)]",
                            row.status === "RETURNED" &&
                              "bg-[color:var(--color-danger-bg)]/35",
                          )}
                        >
                          <td className="px-2.5 py-2 whitespace-nowrap font-semibold text-brand">
                            {toPersianDigits(row.tracking_code)}
                          </td>
                          <td className="px-2.5 py-2 min-w-[11rem]">
                            <p className="line-clamp-2 font-medium leading-5">{row.title}</p>
                            <div className="mt-1 flex flex-wrap gap-1">
                              {row.status === "RETURNED" ? (
                                <Badge tone="danger" className="px-1.5 py-0.5 text-[10px]">
                                  اولویت بالا · بازگشتی
                                </Badge>
                              ) : null}
                              {inquiryHasPeykarError(row) ? (
                                <Badge tone="warning" className="px-1.5 py-0.5 text-[10px]">
                                  خطای پرگار
                                </Badge>
                              ) : null}
                            </div>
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
                          <td className="min-w-[190px] px-2.5 py-2">
                            <SLABadge
                              slaElapsedHours={row.sla_elapsed_hours}
                              totalDaysElapsed={row.total_days_elapsed}
                              mode={tab === "outbox" ? "manager" : "expert"}
                            />
                          </td>
                          <td className="px-2.5 py-2">
                            <RowActions
                              tab={tab}
                              row={row}
                              onClaim={() => setClaimTarget(row)}
                              onReject={() => {
                                setRejectTarget(row);
                                setRejectReason("");
                                setRejectError(null);
                                setRejectCategory("INCOMPLETE_DOCS");
                              }}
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
        title={tab === "inbox" ? "پذیرش / شروع بررسی" : "برداشت پرونده"}
        description={
          tab === "inbox"
            ? `پرونده ${claimTarget?.tracking_code ?? ""} از وارده پذیرفته و وارد «در حال بررسی» (DRAFT) می‌شود.`
            : `آیا از برداشت پرونده ${claimTarget?.tracking_code ?? ""} از صف بدون مسئول اطمینان دارید؟`
        }
        confirmLabel={tab === "inbox" ? "تأیید پذیرش" : "تأیید برداشت"}
        onClose={() => setClaimTarget(null)}
        onConfirm={() => {
          if (!claimTarget) return;
          claimInquiry(claimTarget.id, user.id, user.full_name);
          const msg =
            tab === "inbox"
              ? `پرونده ${claimTarget.tracking_code} پذیرفته شد — شروع بررسی.`
              : `پرونده ${claimTarget.tracking_code} برداشته شد.`;
          setActionMessage(msg);
          toast(msg);
          setTab("in_review");
        }}
      />

      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => {
          setRejectTarget(null);
          setRejectError(null);
        }}
        title="رد استعلام با دلیل"
        description="همان rejectByExpert — حداقل ۲۰ کاراکتر دلیل الزامی است."
      >
        <div className="space-y-3">
          <p className="text-xs text-muted">
            پرونده:{" "}
            <span className="font-semibold text-foreground">
              {rejectTarget ? toPersianDigits(rejectTarget.tracking_code) : "—"}
            </span>
          </p>
          <label className="block space-y-1.5 text-sm">
            <span>علت رد</span>
            <select
              className={selectClass}
              value={rejectCategory}
              onChange={(e) => setRejectCategory(e.target.value as RejectionCategory)}
            >
              {(Object.keys(REJECTION_CATEGORY_LABELS) as RejectionCategory[]).map((key) => (
                <option key={key} value={key}>
                  {REJECTION_CATEGORY_LABELS[key]}
                </option>
              ))}
            </select>
          </label>
          <Textarea
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="توضیح حداقل ۲۰ کاراکتر..."
            className="min-h-28 bg-[color:var(--color-background)]"
          />
          {rejectError ? (
            <p className="text-xs text-status-danger-fg" role="alert">
              {rejectError}
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setRejectTarget(null);
                setRejectError(null);
              }}
            >
              انصراف
            </Button>
            <Button
              type="button"
              variant="outline"
              className="border-[color:var(--color-danger)]/30 text-[color:var(--color-danger-fg)] hover:bg-[color:var(--color-danger-bg)]"
              onClick={() => {
                if (!rejectTarget) return;
                const result = rejectByExpert(
                  rejectTarget.id,
                  rejectCategory,
                  rejectReason,
                );
                if (!result.ok) {
                  setRejectError(result.message);
                  toast(result.message);
                  return;
                }
                setRejectTarget(null);
                setRejectError(null);
                setActionMessage(result.message);
                toast(result.message);
              }}
            >
              تأیید رد
            </Button>
          </div>
        </div>
      </Modal>

      <ConfirmModal
        open={Boolean(confirmAction)}
        title={
          confirmAction?.action === "ESCALATE" ? "ارجاع نظر به مدیرکل" : "تأیید نظر کاربر"
        }
        description={
          confirmAction?.action === "ESCALATE"
            ? "نظر به وضعیت PENDING_MANAGER می‌رود و در کارتابل مدیرکل دیده می‌شود."
            : "نظر تأیید و برای نمایش عمومی آماده می‌شود."
        }
        confirmLabel={confirmAction?.action === "ESCALATE" ? "ارجاع" : "تأیید"}
        onClose={() => setConfirmAction(null)}
        onConfirm={() => {
          if (!confirmAction) return false;
          const source = comments.find((c) => c.id === confirmAction.commentId);
          const result = moderateComment(confirmAction.commentId, confirmAction.action, {
            expert_reply: replyDrafts[confirmAction.commentId],
          });
          setActionMessage(result.message);
          toast(result.message);
          if (result.ok && source) {
            setCommentOutcomes((prev) => [
              {
                id: source.id,
                status:
                  confirmAction.action === "APPROVE" ? "APPROVED" : "PENDING_MANAGER",
                message: result.message,
                expert_reply: replyDrafts[confirmAction.commentId]?.trim() || undefined,
                type: source.type,
              },
              ...prev,
            ]);
          }
          return result.ok;
        }}
      />

      <Modal
        open={Boolean(rejectCommentId)}
        title="رد نظر کاربر"
        description="علت رد حداقل ۱۰ کاراکتر الزامی است (جدا از پاسخ تکمیلی)."
        onClose={() => {
          setRejectCommentId(null);
          setCommentActionError(null);
        }}
      >
        <div className="space-y-3">
          <label className="block space-y-1">
            <span className="text-xs font-medium text-[color:var(--color-foreground)]">
              علت رد
              <span className="mr-1 text-[color:var(--color-danger-fg)]">*</span>
            </span>
            <Textarea
              value={rejectCommentId ? (commentRejectReasons[rejectCommentId] ?? "") : ""}
              onChange={(e) => {
                if (!rejectCommentId) return;
                setCommentRejectReasons((prev) => ({
                  ...prev,
                  [rejectCommentId]: e.target.value,
                }));
              }}
              placeholder="علت رد را بنویسید…"
              className="min-h-[96px] bg-[color:var(--color-background)]"
            />
          </label>
          {commentActionError ? (
            <p className="text-xs text-[color:var(--color-danger-fg)]" role="alert">
              {commentActionError}
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setRejectCommentId(null);
                setCommentActionError(null);
              }}
            >
              انصراف
            </Button>
            <Button
              type="button"
              variant="danger"
              onClick={() => {
                if (!rejectCommentId) return;
                const source = comments.find((c) => c.id === rejectCommentId);
                const reason = (commentRejectReasons[rejectCommentId] ?? "").trim();
                const result = moderateComment(rejectCommentId, "REJECT", {
                  expert_reply: replyDrafts[rejectCommentId],
                  rejection_reason: reason,
                });
                if (!result.ok) {
                  setCommentActionError(result.message);
                  toast(result.message);
                  return;
                }
                setActionMessage(result.message);
                toast(result.message);
                if (source) {
                  setCommentOutcomes((prev) => [
                    {
                      id: source.id,
                      status: "REJECTED",
                      message: result.message,
                      rejection_reason: reason,
                      expert_reply: replyDrafts[rejectCommentId]?.trim() || undefined,
                      type: source.type,
                    },
                    ...prev,
                  ]);
                }
                setRejectCommentId(null);
                setCommentActionError(null);
              }}
            >
              تأیید رد
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function RowActions({
  tab,
  row,
  onClaim,
  onReject,
  reduceMotion,
}: {
  tab: ExpertInboxTab;
  row: Inquiry;
  onClaim: () => void;
  onReject: () => void;
  reduceMotion: boolean;
}) {
  const claimable = canClaimFromTab(tab);
  return (
    <div className="flex flex-wrap gap-2">
      <motion.div
        whileTap={reduceMotion ? undefined : { scale: TAP_SCALE }}
        transition={tapTransition}
        className="inline-flex"
      >
        <Link
          to={`/admin/expert/inquiry/${row.id}`}
          className={cn(
            "inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-control)] px-3 text-xs font-medium",
            claimable
              ? "border border-border bg-[color:var(--color-background)] text-foreground hover:bg-[color:var(--color-brand-soft)]"
              : "bg-[color:var(--color-action)] text-white shadow-[0_4px_12px_rgb(59_130_246_/_0.28)] [@media(hover:hover)_and_(pointer:fine)]:hover:bg-[color:var(--color-brand-hover)]",
          )}
        >
          <Eye className="h-3.5 w-3.5" />
          {claimable ? "مشاهده" : "مشاهده / F01"}
        </Link>
      </motion.div>
      {claimable ? (
        <motion.div
          whileTap={reduceMotion ? undefined : { scale: TAP_SCALE }}
          transition={tapTransition}
        >
          <Button size="sm" onClick={onClaim}>
            <UserPlus className="h-3.5 w-3.5" />
            {tab === "inbox" ? "پذیرش / شروع بررسی" : "برداشت"}
          </Button>
        </motion.div>
      ) : null}
      {canRejectFromTab(tab) ? (
        <motion.div
          whileTap={reduceMotion ? undefined : { scale: TAP_SCALE }}
          transition={tapTransition}
        >
          <Button
            size="sm"
            variant="outline"
            className="border-[color:var(--color-danger)]/30 text-[color:var(--color-danger-fg)] hover:bg-[color:var(--color-danger-bg)]"
            onClick={onReject}
          >
            <XCircle className="h-3.5 w-3.5" />
            رد با دلیل
          </Button>
        </motion.div>
      ) : null}
    </div>
  );
}

function InquiryCard({
  row,
  tab,
  onClaim,
  onReject,
  reduceMotion,
}: {
  row: Inquiry;
  tab: ExpertInboxTab;
  onClaim: () => void;
  onReject: () => void;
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
        row.status === "RETURNED" && "border-[color:var(--color-danger)]/40 bg-[color:var(--color-danger-bg)]/25",
      )}
    >
      <div className="mb-2 flex items-start justify-between gap-2">
        <p className="font-semibold text-brand">{toPersianDigits(row.tracking_code)}</p>
        <div className="flex flex-wrap items-center justify-end gap-1">
          {row.status === "RETURNED" ? (
            <Badge tone="danger" className="px-1.5 py-0.5 text-[10px]">
              اولویت بالا
            </Badge>
          ) : null}
          {inquiryHasPeykarError(row) ? (
            <Badge tone="warning" className="px-1.5 py-0.5 text-[10px]">
              خطای پرگار
            </Badge>
          ) : null}
          <StatusBadge status={row.status} showCode />
        </div>
      </div>
      <p className="text-sm font-medium">{row.title}</p>
      <p className="mt-2 text-xs leading-6 text-muted">
        {row.applicant_name} · {toPersianDigits(row.applicant_hrm.national_id)} · {row.category_title}
        <br />
        {toPersianDigits(row.created_at_jalali)}
      </p>
      <div className="mt-3">
        <SLABadge
          slaElapsedHours={row.sla_elapsed_hours}
          totalDaysElapsed={row.total_days_elapsed}
          mode={tab === "outbox" ? "manager" : "expert"}
        />
      </div>
      <div className="mt-3">
        <RowActions
          tab={tab}
          row={row}
          onClaim={onClaim}
          onReject={onReject}
          reduceMotion={reduceMotion}
        />
      </div>
    </motion.article>
  );
}

function InquiryListRow({
  row,
  tab,
  onClaim,
  onReject,
  reduceMotion,
}: {
  row: Inquiry;
  tab: ExpertInboxTab;
  onClaim: () => void;
  onReject: () => void;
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
        row.status === "RETURNED" && "border-[color:var(--color-danger)]/40 bg-[color:var(--color-danger-bg)]/25",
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
          <div className="flex flex-wrap items-center justify-end gap-1">
            {row.status === "RETURNED" ? (
              <Badge tone="danger" className="px-1.5 py-0.5 text-[10px]">
                اولویت بالا
              </Badge>
            ) : null}
            {inquiryHasPeykarError(row) ? (
              <Badge tone="warning" className="px-1.5 py-0.5 text-[10px]">
                خطای پرگار
              </Badge>
            ) : null}
            <StatusBadge status={row.status} showCode />
          </div>
          <SLABadge
            slaElapsedHours={row.sla_elapsed_hours}
            totalDaysElapsed={row.total_days_elapsed}
            mode={tab === "outbox" ? "manager" : "expert"}
            className="justify-end"
          />
          <RowActions
            tab={tab}
            row={row}
            onClaim={onClaim}
            onReject={onReject}
            reduceMotion={reduceMotion}
          />
        </div>
      </div>
    </motion.article>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="rounded-[var(--radius-card)] border border-dashed border-border bg-[color:var(--color-background)]/50 px-4 py-10 text-center text-sm text-muted">
      {text}
    </div>
  );
}
