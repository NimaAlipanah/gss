import { useEffect, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import {
  Activity,
  AlertTriangle,
  Eye,
  Inbox,
  MessageSquare,
  Send,
  Users,
} from "lucide-react";

import { SLABadge, StatusBadge } from "@/components/primitives";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { MetricCard } from "@/components/ui/metric-card";
import { enterTransition, MOTION_MS } from "@/components/ui/motion-presets";
import { PageHeader } from "@/components/ui/page-header";
import { SurfaceCard } from "@/components/ui/surface-card";
import { InquiryTable } from "@/components/widgets/InquiryTable";
import { sortExpertInboxInquiries } from "@/lib/expert-queue";
import { toPersianDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";
import { useLimsStore } from "@/store/lims-store";

const PREVIEW_MS = 200;

const SHORTCUTS = [
  { label: "وارده", tab: "inbox", key: "assignedInbox" as const, tone: "info" as const },
  { label: "صف بدون مسئول", tab: "unassigned", key: "unassigned" as const, tone: "warn" as const },
  { label: "در حال بررسی", tab: "in_review", key: "expertInReview" as const, tone: "default" as const },
  {
    label: "بازگشتی · اولویت",
    tab: "returned",
    key: "expertReturned" as const,
    tone: "danger" as const,
    priority: true,
  },
  { label: "صادره", tab: "outbox", key: "outbound" as const, tone: "ok" as const },
  { label: "نظرات", tab: "comments", key: "comments" as const, tone: "warn" as const },
];

export default function AdminDashboardPage() {
  const navigate = useNavigate();
  const user = useLimsStore((s) => s.currentUser);
  const inquiries = useLimsStore((s) => s.inquiries);
  const comments = useLimsStore((s) => s.comments);
  const peykarLogs = useLimsStore((s) => s.peykarLogs);
  const selectInquiry = useLimsStore((s) => s.selectInquiry);
  const selectedInquiryId = useLimsStore((s) => s.selectedInquiryId);
  const getBadgeCounters = useLimsStore((s) => s.getBadgeCounters);
  const badges = useMemo(
    () => getBadgeCounters(),
    [getBadgeCounters, inquiries, comments, peykarLogs],
  );

  useEffect(() => {
    if (user.role === "ROLE_MANAGER") {
      navigate("/admin/manager/inbox", { replace: true });
      return;
    }
    if (user.role === "ROLE_ADMIN") {
      navigate("/admin/system/dashboard", { replace: true });
    }
  }, [user.role, navigate]);

  /** دامنهٔ عملیاتی کارشناس — صف بدون مسئول فقط استان حوزه */
  const scopedOperational = useMemo(() => {
    return inquiries.filter((i) => {
      if (i.is_archived) return false;
      if (
        i.assigned_expert_id === user.id &&
        ["RETURNED", "USER_SUBMITTED", "DRAFT", "PENDING"].includes(i.status)
      ) {
        return true;
      }
      if (i.status === "USER_SUBMITTED" && !i.assigned_expert_id) {
        return !user.province || i.province === user.province;
      }
      return false;
    });
  }, [inquiries, user.id, user.province]);

  /** صف عملیاتی فشرده — همان ترتیب کارتابل: RETURNED → near-breach → جدید */
  const operationalRows = useMemo(
    () => sortExpertInboxInquiries(scopedOperational).slice(0, 8),
    [scopedOperational],
  );

  const scopedSlaAlarms = useMemo(
    () =>
      scopedOperational.filter(
        (i) => i.sla_elapsed_hours > 40 || i.total_days_elapsed > 25,
      ).length,
    [scopedOperational],
  );

  if (user.role === "ROLE_MANAGER" || user.role === "ROLE_ADMIN") {
    return (
      <div className="rounded-[var(--radius-card)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-6 text-sm text-[color:var(--color-muted)] shadow-[var(--elevation-card-shadow)]">
        در حال هدایت به فضای کاری نقش...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="داشبورد کارشناس حقوقی"
        description="شورتکات عملیاتی کارتابل — اولویت با پرونده‌های بازگشتی"
      />

      {badges.expertReturned > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-control)] border border-[color:var(--color-danger)]/35 bg-[color:var(--color-danger-bg)] px-3 py-2.5 text-sm text-status-danger-fg">
          <span className="inline-flex items-center gap-2 font-medium">
            <AlertTriangle className="h-4 w-4" />
            {toPersianDigits(badges.expertReturned)} پرونده بازگشتی با اولویت بالا در صف شماست
          </span>
          <Link
            to="/admin/expert/inbox?tab=returned"
            className={cn(buttonVariants({ size: "sm", variant: "outline" }), "border-current")}
          >
            رفتن به تب بازگشتی
          </Link>
        </div>
      ) : null}

      <div className="grid auto-rows-fr gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <Link to="/admin/expert/inbox" className="block h-full">
          <MetricCard
            className="h-full transition-shadow duration-[var(--motion-hover)] hover:shadow-[var(--elevation-card-shadow-hover)]"
            icon={Inbox}
            label="وارده"
            value={toPersianDigits(badges.assignedInbox)}
            tone="info"
            hint="USER_SUBMITTED تخصیص‌یافته"
          />
        </Link>
        <Link to="/admin/expert/inbox?tab=in_review" className="block h-full">
          <MetricCard
            className="h-full transition-shadow duration-[var(--motion-hover)] hover:shadow-[var(--elevation-card-shadow-hover)]"
            icon={Activity}
            label="در حال بررسی"
            value={toPersianDigits(badges.expertInReview)}
            tone="warn"
            hint="DRAFT تخصیص‌یافته"
          />
        </Link>
        <Link to="/admin/expert/inbox?tab=returned" className="block h-full">
          <MetricCard
            className="h-full ring-1 ring-[color:var(--color-danger)]/30 transition-shadow duration-[var(--motion-hover)] hover:shadow-[var(--elevation-card-shadow-hover)]"
            icon={AlertTriangle}
            label="بازگشتی · اولویت"
            value={toPersianDigits(badges.expertReturned)}
            tone="danger"
            hint="RETURNED — اقدام فوری"
          />
        </Link>
        <Link to="/admin/expert/inbox?tab=outbox" className="block h-full">
          <MetricCard
            className="h-full transition-shadow duration-[var(--motion-hover)] hover:shadow-[var(--elevation-card-shadow-hover)]"
            icon={Send}
            label="صادره / انتظار تأیید"
            value={toPersianDigits(badges.outbound)}
            tone="ok"
            hint="PENDING"
          />
        </Link>
        <Link to="/admin/expert/inbox?tab=comments" className="block h-full">
          <MetricCard
            className="h-full transition-shadow duration-[var(--motion-hover)] hover:shadow-[var(--elevation-card-shadow-hover)]"
            icon={MessageSquare}
            label="نظرات"
            value={toPersianDigits(badges.comments)}
            tone="warn"
            hint="PENDING_EXPERT"
          />
        </Link>
        <Link to="/admin/expert/inbox?tab=unassigned" className="block h-full">
          <MetricCard
            className="h-full transition-shadow duration-[var(--motion-hover)] hover:shadow-[var(--elevation-card-shadow-hover)]"
            icon={Users}
            label="صف بدون مسئول"
            value={toPersianDigits(badges.unassigned)}
            tone="warn"
            hint="قابل برداشت · حوزه استان"
          />
        </Link>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <SurfaceCard as="section" padded={false} className="xl:col-span-2">
          <header className="flex flex-wrap items-end justify-between gap-2 border-b border-[color:var(--color-border)] px-4 py-3">
            <div>
              <h2 className="text-sm font-semibold text-[color:var(--color-foreground)]">
                صف عملیاتی فشرده
              </h2>
              <p className="text-xs text-[color:var(--color-muted)]">
                بازگشتی‌ها اول · سپس وارده/بررسی/صادره · SLA حوزه:{" "}
                {toPersianDigits(scopedSlaAlarms)}
              </p>
            </div>
            {badges.expertReturned > 0 ? (
              <Badge tone="danger">اولویت بازگشتی: {toPersianDigits(badges.expertReturned)}</Badge>
            ) : null}
          </header>
          <div className="p-3 sm:p-4">
            <InquiryTable
              rows={operationalRows}
              selectedId={selectedInquiryId}
              onSelect={selectInquiry}
              emptyMessage="پرونده عملیاتی فعالی نیست."
              viewerRole={user.role}
              actionLabel="پیش‌نمایش"
            />
          </div>
        </SurfaceCard>

        <SurfaceCard as="section" padded={false}>
          <header className="border-b border-[color:var(--color-border)] px-4 py-3">
            <h2 className="text-sm font-semibold text-[color:var(--color-foreground)]">
              میانبر تب‌های کارتابل
            </h2>
            <p className="text-xs text-[color:var(--color-muted)]">{user.full_name}</p>
          </header>
          <ul className="divide-y divide-[color:var(--color-border)] p-1">
            {SHORTCUTS.map((item) => (
              <RoleSummaryRow
                key={item.tab}
                label={item.label}
                value={badges[item.key]}
                to={
                  item.tab === "inbox"
                    ? "/admin/expert/inbox"
                    : `/admin/expert/inbox?tab=${item.tab}`
                }
                priority={item.priority}
              />
            ))}
            <RoleSummaryRow
              label="خطاهای پرگار"
              value={badges.peykarErrors}
              to="/admin/expert/peykar-errors"
            />
          </ul>
        </SurfaceCard>
      </div>

      <AnimatePresence mode="wait">
        {selectedInquiryId ? (
          <motion.div
            key={selectedInquiryId}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ ...enterTransition, duration: PREVIEW_MS / 1000 }}
          >
            <SelectedInquiryPreview inquiryId={selectedInquiryId} />
          </motion.div>
        ) : (
          <motion.div
            key="empty-preview"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ duration: MOTION_MS.hover / 1000 }}
          >
            <SurfaceCard className="border-dashed py-10 text-center">
              <p className="text-sm text-[color:var(--color-muted)]">
                برای پیش‌نمایش، یک ردیف از صف عملیاتی را انتخاب کنید.
              </p>
            </SurfaceCard>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function RoleSummaryRow({
  label,
  value,
  to,
  priority,
}: {
  label: string;
  value: number;
  to?: string;
  priority?: boolean;
}) {
  const content = (
    <>
      <span
        className={cn(
          "text-sm",
          priority
            ? "font-semibold text-status-danger-fg"
            : "text-[color:var(--color-foreground)]",
        )}
      >
        {label}
      </span>
      <span
        className={cn(
          "tabular-nums text-sm font-semibold",
          priority ? "text-status-danger-fg" : "text-[color:var(--color-brand)]",
        )}
      >
        {toPersianDigits(value)}
      </span>
    </>
  );

  if (to) {
    return (
      <li>
        <Link
          to={to}
          className={cn(
            "flex items-center justify-between gap-3 rounded-[var(--radius-control)] px-3 py-2.5 transition-colors duration-[var(--motion-hover)] hover:bg-[color:var(--color-brand-soft)]",
            priority && "bg-[color:var(--color-danger-bg)]/40",
          )}
        >
          {content}
        </Link>
      </li>
    );
  }

  return (
    <li className="flex items-center justify-between gap-3 px-3 py-2.5">{content}</li>
  );
}

function SelectedInquiryPreview({ inquiryId }: { inquiryId: string }) {
  const inquiry = useLimsStore((s) => s.inquiries.find((i) => i.id === inquiryId));
  if (!inquiry) return null;

  return (
    <SurfaceCard as="section" padded={false}>
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[color:var(--color-border)] px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-[color:var(--color-foreground)]">
            پیش‌نمایش پرونده انتخاب‌شده
          </h2>
          <p className="font-mono text-xs tabular-nums text-[color:var(--color-muted)]">
            {toPersianDigits(inquiry.tracking_code)}
          </p>
        </div>
        <Link
          to={`/admin/expert/inquiry/${inquiry.id}`}
          className={cn(buttonVariants({ size: "sm", variant: "outline" }))}
        >
          <Eye className="h-3.5 w-3.5" />
          بررسی / F01
        </Link>
      </header>
      <div className="space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={inquiry.status} isArchived={inquiry.is_archived} />
          {inquiry.status === "RETURNED" ? <Badge tone="danger">اولویت بالا</Badge> : null}
          <SLABadge
            slaElapsedHours={inquiry.sla_elapsed_hours}
            totalDaysElapsed={inquiry.total_days_elapsed}
            mode={inquiry.status === "PENDING" ? "manager" : "expert"}
          />
        </div>
        <p className="text-sm font-medium text-[color:var(--color-foreground)]">{inquiry.title}</p>
        <p className="line-clamp-4 text-sm leading-7 text-[color:var(--color-muted)]">
          {inquiry.question_text}
        </p>
      </div>
    </SurfaceCard>
  );
}
