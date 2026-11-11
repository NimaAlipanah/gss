import { useMemo, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileText,
  Paperclip,
  RotateCcw,
  Scale,
  XCircle,
} from "lucide-react";

import { SLABadge, StatusBadge } from "@/components/primitives";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import { Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page-header";
import { SurfaceCard } from "@/components/ui/surface-card";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { HRMProfileCard } from "@/components/widgets/HRMProfileCard";
import { toPersianDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";
import { useLimsStore } from "@/store/lims-store";
import { REJECTION_CATEGORY_LABELS, type RejectionCategory } from "@/types";

const panelHeaderClass =
  "flex items-center gap-3 border-b border-[color:var(--color-border)] bg-[color:var(--color-brand-soft)]/40 px-4 py-3";

export default function ManagerInquiryReviewPage() {
  const params = useParams<{ id: string }>();
  const navigate = useNavigate();
  const inquiries = useLimsStore((s) => s.inquiries);
  const auditLogs = useLimsStore((s) => s.auditLogs);
  const approveAndPublish = useLimsStore((s) => s.approveAndPublish);
  const publishInquiry = useLimsStore((s) => s.publishInquiry);
  const returnToExpert = useLimsStore((s) => s.returnToExpert);
  const rejectInquiry = useLimsStore((s) => s.rejectInquiry);

  const inquiry = useMemo(
    () => inquiries.find((i) => i.id === params.id),
    [inquiries, params.id],
  );

  const inquiryAuditLogs = useMemo(
    () => (inquiry ? auditLogs.filter((log) => log.inquiry_id === inquiry.id) : []),
    [auditLogs, inquiry],
  );

  const [returnOpen, setReturnOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [approveOpen, setApproveOpen] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [returnNote, setReturnNote] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [rejectCategory, setRejectCategory] = useState<RejectionCategory>("OUT_OF_SCOPE");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!inquiry) {
    return (
      <div className="rounded-[var(--radius-card)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-8 text-center text-sm text-[color:var(--color-muted)]">
        پرونده یافت نشد.
        <div className="mt-3">
          <Link to="/admin/manager/inbox" className="text-[color:var(--color-brand)] hover:underline">
            بازگشت به کارتابل
          </Link>
        </div>
      </div>
    );
  }

  if (inquiry.status !== "PENDING" && inquiry.status !== "RETURNED") {
    return <Navigate to="/admin/manager/inbox" replace />;
  }

  const answer = inquiry.answers[inquiry.answers.length - 1];
  const canDecide = inquiry.status === "PENDING";
  // پس از گارد PENDING|RETURNED — APPROVED اینجا دیده نمی‌شود (publish از approveAndPublish)
  const canPublish = false;

  const onApprove = (): boolean => {
    // گراف فلو: APPROVE (manager_gate) → publish (task.send)
    const result = approveAndPublish(inquiry.id);
    if (!result.ok) {
      setError(result.message);
      toast(result.message);
      return false;
    }
    setMessage(result.message);
    toast(result.message);
    navigate("/admin/manager/inbox");
    return true;
  };

  const onPublishOnly = (): boolean => {
    const result = publishInquiry(inquiry.id);
    if (!result.ok) {
      setError(result.message);
      toast(result.message);
      return false;
    }
    setMessage(result.message);
    toast(result.message);
    navigate("/admin/manager/inbox");
    return true;
  };

  const onReturn = () => {
    const result = returnToExpert(inquiry.id, returnNote);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setReturnOpen(false);
    setMessage(result.message);
    navigate("/admin/manager/inbox");
  };

  const onReject = () => {
    const result = rejectInquiry(inquiry.id, rejectCategory, rejectReason);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setRejectOpen(false);
    setMessage(result.message);
    navigate("/admin/manager/inbox");
  };

  return (
    <div className="space-y-5 pb-24">
      <nav className="flex flex-wrap gap-2 text-xs text-[color:var(--color-muted)]">
        <Link to="/admin/manager/inbox" className="hover:text-[color:var(--color-brand)]">
          کارتابل مدیرکل
        </Link>
        <span>/</span>
        <span className="text-[color:var(--color-foreground)]">
          {toPersianDigits(inquiry.tracking_code)}
        </span>
      </nav>

      <PageHeader
        title="بررسی و تصمیم‌گیری نهایی"
        description={inquiry.title}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={inquiry.status} />
            <SLABadge
              slaElapsedHours={inquiry.sla_elapsed_hours}
              totalDaysElapsed={inquiry.total_days_elapsed}
              mode="manager"
            />
            {inquiry.revision_count > 3 ? (
              <Badge tone="danger">
                <AlertTriangle className="h-3.5 w-3.5" />
                revision &gt; ۳
              </Badge>
            ) : (
              <Badge tone="neutral">ویرایش: {toPersianDigits(inquiry.revision_count)}</Badge>
            )}
          </div>
        }
      />

      {(error || message) && (
        <div
          className={cn(
            "rounded-[var(--radius-control)] border px-3 py-2 text-sm",
            error
              ? "border-[color:var(--color-danger)]/25 bg-[color:var(--color-danger-bg)] text-[color:var(--color-danger-fg)]"
              : "border-[color:var(--color-ok)]/25 bg-[color:var(--color-ok-bg)] text-[color:var(--color-ok-fg)]",
          )}
        >
          {error ?? message}
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-2">
        {/* خلاصه پرونده */}
        <div className="space-y-4">
          <HRMProfileCard profile={inquiry.applicant_hrm} title="اطلاعات متقاضی" />

          <SurfaceCard as="section" padded={false}>
            <header className={panelHeaderClass}>
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-control)] bg-[color:var(--color-brand-soft)] text-[color:var(--color-action)]">
                <FileText className="h-4 w-4" strokeWidth={1.75} />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-[color:var(--color-foreground)]">
                  خلاصه پرونده
                </h2>
                <p className="text-xs text-[color:var(--color-muted)]">متن استعلام متقاضی</p>
              </div>
            </header>
            <div className="space-y-3 p-4">
              <p className="text-sm leading-8 text-[color:var(--color-foreground)]">
                {inquiry.question_text}
              </p>
              <div className="grid gap-2 rounded-[var(--radius-control)] border border-[color:var(--color-border)] bg-[color:var(--color-background)] px-3 py-2.5 text-xs text-[color:var(--color-muted)] sm:grid-cols-2">
                <p>منبع: {inquiry.source}</p>
                <p>دسته‌بندی: {inquiry.category_title}</p>
                <p>استان: {inquiry.province}</p>
                <p>کارشناس: {inquiry.assigned_expert_name ?? "—"}</p>
              </div>
            </div>
          </SurfaceCard>

          {/* پیوست‌ها — فقط نمایش/دانلود موجود */}
          <SurfaceCard as="section" padded={false}>
            <header className={panelHeaderClass}>
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-control)] bg-[color:var(--color-brand-soft)] text-[color:var(--color-action)]">
                <Paperclip className="h-4 w-4" strokeWidth={1.75} />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-[color:var(--color-foreground)]">پیوست‌ها</h2>
                <p className="text-xs text-[color:var(--color-muted)]">فقط مشاهده / دانلود</p>
              </div>
            </header>
            <div className="p-4">
              {inquiry.attachments.length === 0 ? (
                <p className="rounded-[var(--radius-control)] border border-dashed border-[color:var(--color-border)] bg-[color:var(--color-background)]/50 px-3 py-6 text-center text-sm text-[color:var(--color-muted)]">
                  پیوستی ثبت نشده است.
                </p>
              ) : (
                <ul className="space-y-2">
                  {inquiry.attachments.map((file) => (
                    <li
                      key={file.id}
                      className="flex items-center justify-between gap-3 rounded-[var(--radius-control)] border border-[color:var(--color-border)] bg-[color:var(--color-background)]/55 px-3 py-2.5 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-[color:var(--color-foreground)]">
                          {file.file_name}
                        </p>
                        <p className="text-[11px] text-[color:var(--color-muted)]">
                          {toPersianDigits(file.size_kb)} KB
                        </p>
                      </div>
                      {file.file_url ? (
                        <a
                          href={file.file_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[var(--radius-control)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-2.5 text-xs text-[color:var(--color-action)] hover:bg-[color:var(--color-brand-soft)]"
                        >
                          <Download className="h-3.5 w-3.5" />
                          دانلود
                        </a>
                      ) : (
                        <span className="text-[11px] text-[color:var(--color-muted)]">بدون لینک</span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </SurfaceCard>
        </div>

        {/* پیش‌نمایش پاسخ کارشناس — read-only */}
        <div className="space-y-4">
          <SurfaceCard as="section" padded={false}>
            <header className={panelHeaderClass}>
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-control)] bg-[color:var(--color-brand-soft)] text-[color:var(--color-action)]">
                <Scale className="h-4 w-4" strokeWidth={1.75} />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-[color:var(--color-foreground)]">
                  پیش‌نمایش پاسخ کارشناس
                </h2>
                <p className="text-xs text-[color:var(--color-muted)]">فقط خواندنی — بدون ویرایش</p>
              </div>
            </header>
            <div className="space-y-3 p-4">
              <div
                className="rounded-[var(--radius-control)] border border-[color:var(--color-info)]/20 bg-[color:var(--color-info-bg)]/60 p-4 text-sm leading-8 text-[color:var(--color-foreground)]"
                aria-readonly
              >
                {answer?.response_text ?? "پاسخ کارشناسی ثبت نشده است."}
              </div>
              <div className="rounded-[var(--radius-control)] border border-[color:var(--color-border)] bg-[color:var(--color-background)] p-3 text-sm">
                <p className="mb-1 text-xs text-[color:var(--color-muted)]">مراجع قانونی</p>
                <p className="leading-7 text-[color:var(--color-foreground)]">
                  {answer?.legal_references || "—"}
                </p>
              </div>
            </div>
          </SurfaceCard>

          <SurfaceCard as="section" padded={false}>
            <header className={cn(panelHeaderClass, "justify-between")}>
              <h2 className="text-sm font-semibold text-[color:var(--color-foreground)]">
                تاریخچه نسخه‌ها
              </h2>
            </header>
            <div className="space-y-2 bg-[color:var(--color-background)]/25 p-3">
              {[...inquiry.answers].reverse().map((item) => (
                <article
                  key={item.version}
                  className="rounded-[var(--radius-control)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-2)] p-3 text-sm"
                >
                  <p className="text-[11px] text-[color:var(--color-muted)]">
                    نسخه {toPersianDigits(item.version)} — {toPersianDigits(item.created_at_jalali)}
                  </p>
                  <p className="mt-1 line-clamp-3 leading-7 text-[color:var(--color-foreground)]">
                    {item.response_text}
                  </p>
                </article>
              ))}
            </div>
          </SurfaceCard>

          <SurfaceCard as="section" padded={false}>
            <header className={cn(panelHeaderClass, "justify-between")}>
              <h2 className="text-sm font-semibold text-[color:var(--color-foreground)]">
                تاریخچه اقدامات
              </h2>
            </header>
            <div className="space-y-2 bg-[color:var(--color-background)]/25 p-3">
              {inquiryAuditLogs.length === 0 ? (
                <p className="rounded-[var(--radius-control)] border border-dashed border-[color:var(--color-border)] bg-[color:var(--color-surface-2)] p-3 text-sm text-[color:var(--color-muted)]">
                  اقدامی ثبت نشده است.
                </p>
              ) : (
                inquiryAuditLogs.map((log) => (
                  <article
                    key={log.id}
                    className="rounded-[var(--radius-control)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-2)] p-3 text-sm"
                  >
                    <p className="text-[11px] text-[color:var(--color-muted)]">
                      {toPersianDigits(log.created_at_jalali)} — {log.action} — {log.actor_name}
                    </p>
                    <p className="mt-1 leading-7 text-[color:var(--color-foreground)]">{log.details}</p>
                  </article>
                ))
              )}
            </div>
          </SurfaceCard>
        </div>
      </div>

      {/* اکشن‌ها: تأیید primary · بازگشت secondary · رد danger soft */}
      <div className="sticky bottom-3 z-20 flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-card)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)]/95 p-3 shadow-[var(--elevation-card-shadow-hover)] backdrop-blur">
        <Button
          type="button"
          variant="secondary"
          onClick={() => navigate("/admin/manager/inbox")}
        >
          بازگشت به کارتابل
        </Button>

        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={!canDecide}
            className="border-[color:var(--color-danger)]/30 text-[color:var(--color-danger-fg)] hover:bg-[color:var(--color-danger-bg)]"
            onClick={() => setRejectOpen(true)}
          >
            <XCircle className="h-4 w-4" />
            رد (REJECT)
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={!canDecide}
            onClick={() => setReturnOpen(true)}
          >
            <RotateCcw className="h-4 w-4" />
            بازگردانی (RETURN)
          </Button>
          {canPublish ? (
            <Button type="button" onClick={() => setPublishOpen(true)}>
              <CheckCircle2 className="h-4 w-4" />
              انتشار (PUBLISH / task.send)
            </Button>
          ) : (
            <Button type="button" disabled={!canDecide} onClick={() => setApproveOpen(true)}>
              <CheckCircle2 className="h-4 w-4" />
              تأیید و انتشار (APPROVE→PUBLISH)
            </Button>
          )}
        </div>
      </div>

      <ConfirmModal
        open={approveOpen}
        title="تأیید و انتشار پرونده"
        description="تصمیم APPROVE ثبت و انتشار رسمی انجام می‌شود."
        confirmLabel="تأیید و انتشار"
        onClose={() => setApproveOpen(false)}
        onConfirm={onApprove}
      />
      <ConfirmModal
        open={publishOpen}
        title="انتشار رسمی"
        description="پرونده تأییدشده در پایگاه دانش منتشر می‌شود."
        confirmLabel="انتشار"
        onClose={() => setPublishOpen(false)}
        onConfirm={onPublishOnly}
      />

      <Modal
        open={returnOpen}
        onClose={() => setReturnOpen(false)}
        title="بازگردانی جهت اصلاح"
        description="حداقل ۲۰ کاراکتر علت بازگردانی الزامی است."
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setReturnOpen(false)}>
              انصراف
            </Button>
            <Button onClick={onReturn}>ثبت بازگردانی</Button>
          </div>
        }
      >
        <Textarea
          value={returnNote}
          onChange={(e) => setReturnNote(e.target.value)}
          placeholder="علت بازگردانی و پیشنهاد اصلاح..."
          className="bg-[color:var(--color-background)]"
        />
        <p className="mt-2 text-xs text-[color:var(--color-muted)]">
          {toPersianDigits(returnNote.length)} / حداقل ۲۰
        </p>
      </Modal>

      <Modal
        open={rejectOpen}
        onClose={() => setRejectOpen(false)}
        title="رد قطعی استعلام"
        description="انتخاب دسته علت و توضیحات حداقل ۲۰ کاراکتر"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setRejectOpen(false)}>
              انصراف
            </Button>
            <Button variant="danger" onClick={onReject}>
              ثبت رد قطعی
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          <select
            className="h-10 w-full rounded-[var(--radius-control)] border border-[color:var(--color-border)] bg-[color:var(--color-background)] px-3 text-sm text-[color:var(--color-foreground)]"
            value={rejectCategory}
            onChange={(e) => setRejectCategory(e.target.value as RejectionCategory)}
          >
            {(Object.keys(REJECTION_CATEGORY_LABELS) as RejectionCategory[]).map((key) => (
              <option key={key} value={key}>
                {REJECTION_CATEGORY_LABELS[key]}
              </option>
            ))}
          </select>
          <Textarea
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="توضیح رد قطعی..."
            className="bg-[color:var(--color-background)]"
          />
        </div>
      </Modal>
    </div>
  );
}
