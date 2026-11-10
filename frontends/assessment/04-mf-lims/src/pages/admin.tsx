import { useEffect, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Eye,
  Inbox,
} from "lucide-react";

import { SLABadge, StatusBadge } from "@/components/primitives";
import { buttonVariants } from "@/components/ui/button";
import { MetricCard } from "@/components/ui/metric-card";
import { enterTransition, MOTION_MS } from "@/components/ui/motion-presets";
import { PageHeader } from "@/components/ui/page-header";
import { SurfaceCard } from "@/components/ui/surface-card";
import { InquiryTable } from "@/components/widgets/InquiryTable";
import { toPersianDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";
import { useLimsStore } from "@/store/lims-store";

const PREVIEW_MS = 200;

export default function AdminDashboardPage() {
  const navigate = useNavigate();
  const user = useLimsStore((s) => s.currentUser);
  const inquiries = useLimsStore((s) => s.inquiries);
  const selectInquiry = useLimsStore((s) => s.selectInquiry);
  const selectedInquiryId = useLimsStore((s) => s.selectedInquiryId);
  const badges = useLimsStore((s) => s.getBadgeCounters)();

  useEffect(() => {
    if (user.role === "ROLE_MANAGER") {
      navigate("/admin/manager/inbox", { replace: true });
      return;
    }
    if (user.role === "ROLE_ADMIN") {
      navigate("/admin/system/dashboard", { replace: true });
    }
  }, [user.role, navigate]);

  const scoped = useMemo(() => {
    if (user.role === "ROLE_ADMIN") return inquiries;
    return inquiries.filter((i) => !i.assigned_expert_id || i.assigned_expert_id === user.id);
  }, [inquiries, user]);

  const kpis = {
    newCount: scoped.filter((i) => i.status === "USER_SUBMITTED" && !i.is_archived).length,
    inProgress: scoped.filter((i) => ["DRAFT", "PENDING", "RETURNED"].includes(i.status)).length,
    approved: scoped.filter((i) => ["APPROVED", "PUBLISHED"].includes(i.status)).length,
    returned: scoped.filter((i) => i.status === "RETURNED").length,
  };

  if (user.role === "ROLE_MANAGER" || user.role === "ROLE_ADMIN") {
    return (
      <div className="p-6 text-sm text-[color:var(--color-muted)]">
        در حال هدایت به فضای کاری نقش...
      </div>
    );
  }

  const tableRows = scoped.filter((i) => !i.is_archived).slice(0, 8);

  return (
    <div className="space-y-5">
      <PageHeader
        title="داشبورد کارشناس حقوقی"
        description="نمای کلی کارتابل، SLA و پرونده‌های فعال"
      />

      <div className="grid auto-rows-fr gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          className="h-full"
          icon={Inbox}
          label="پرونده‌های جدید"
          value={toPersianDigits(kpis.newCount)}
          tone="info"
        />
        <MetricCard
          className="h-full"
          icon={Activity}
          label="در حال رسیدگی"
          value={toPersianDigits(kpis.inProgress)}
          tone="warn"
        />
        <MetricCard
          className="h-full"
          icon={CheckCircle2}
          label="تأیید / منتشرشده"
          value={toPersianDigits(kpis.approved)}
          tone="ok"
        />
        <MetricCard
          className="h-full"
          icon={AlertTriangle}
          label="بازگشتی"
          value={toPersianDigits(kpis.returned)}
          tone="danger"
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <SurfaceCard as="section" padded={false} className="xl:col-span-2">
          <header className="flex flex-wrap items-end justify-between gap-2 border-b border-[color:var(--color-border)] px-4 py-3">
            <div>
              <h2 className="text-sm font-semibold text-[color:var(--color-foreground)]">
                کارتابل فعال
              </h2>
              <p className="text-xs text-[color:var(--color-muted)]">
                هشدار SLA: {toPersianDigits(badges.slaAlarms)} مورد
              </p>
            </div>
          </header>
          <div className="p-3 sm:p-4">
            <InquiryTable
              rows={tableRows}
              selectedId={selectedInquiryId}
              onSelect={selectInquiry}
              emptyMessage="پرونده فعالی در کارتابل نیست."
            />
          </div>
        </SurfaceCard>

        <SurfaceCard as="section" padded={false}>
          <header className="border-b border-[color:var(--color-border)] px-4 py-3">
            <h2 className="text-sm font-semibold text-[color:var(--color-foreground)]">خلاصه نقش</h2>
            <p className="text-xs text-[color:var(--color-muted)]">{user.full_name}</p>
          </header>
          <ul className="divide-y divide-[color:var(--color-border)] p-1">
            <RoleSummaryRow
              label="کارتابل وارده"
              value={badges.assignedInbox}
              to="/admin/expert/inbox"
            />
            <RoleSummaryRow label="صف بدون مسئول" value={badges.unassigned} />
            <RoleSummaryRow label="پیش‌نویس/بازگشتی" value={badges.draftsReturned} />
            <RoleSummaryRow label="صادره/در انتظار تأیید" value={badges.outbound} />
            <RoleSummaryRow label="نظرات کاربران" value={badges.comments} />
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
                برای پیش‌نمایش، یک ردیف از کارتابل فعال را انتخاب کنید.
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
}: {
  label: string;
  value: number;
  to?: string;
}) {
  const content = (
    <>
      <span className="text-sm text-[color:var(--color-foreground)]">{label}</span>
      <span className="tabular-nums text-sm font-semibold text-[color:var(--color-brand)]">
        {toPersianDigits(value)}
      </span>
    </>
  );

  if (to) {
    return (
      <li>
        <Link
          to={to}
          className="flex items-center justify-between gap-3 rounded-[var(--radius-control)] px-3 py-2.5 transition-colors duration-[var(--motion-hover)] hover:bg-[color:var(--color-brand-soft)]"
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
