import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { motion } from "motion/react";
import {
  AlertTriangle,
  BookMarked,
  BookOpen,
  FilePenLine,
  History,
  Lock,
  Scale,
  Send,
  Save,
  XCircle,
} from "lucide-react";

import { DocumentUploader } from "@/components/expert/DocumentUploader";
import { InquiryAuditPanel } from "@/components/expert/InquiryAuditPanel";
import { KnowledgeReusePicker } from "@/components/expert/KnowledgeReusePicker";
import { LegalRefsChipBuilder } from "@/components/expert/LegalRefsChipBuilder";
import {
  CharacterCounterInput,
  CharacterCounterTextarea,
  SLABadge,
  StatusBadge,
} from "@/components/primitives";
import { Button } from "@/components/ui/button";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import { enterFadeUp, TAP_SCALE, tapTransition } from "@/components/ui/motion-presets";
import { Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page-header";
import { SurfaceCard } from "@/components/ui/surface-card";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { HRMProfileCard } from "@/components/widgets/HRMProfileCard";
import { joinLegalRefs, parseLegalRefs, validateLegalRefsForPending } from "@/lib/legal-refs";
import { toPersianDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";
import { useLimsStore } from "@/store/lims-store";
import {
  REJECTION_CATEGORY_LABELS,
  type Attachment,
  type RejectionCategory,
} from "@/types";

const selectClass =
  "h-10 w-full rounded-[var(--radius-control)] border border-[color:var(--color-border)] bg-[color:var(--color-background)] px-3 text-sm text-[color:var(--color-foreground)] disabled:cursor-not-allowed disabled:bg-[color:var(--color-surface-2)] disabled:opacity-60";

const panelHeaderClass =
  "flex items-center gap-3 border-b border-[color:var(--color-border)] bg-[color:var(--color-brand-soft)]/40 px-4 py-3";

const lockedFieldClass =
  "rounded-[var(--radius-control)] border border-dashed border-[color:var(--color-border)] bg-[color:var(--color-surface-2)] px-3 py-2.5";

export default function ExpertInquiryF01Page() {
  const params = useParams<{ id: string }>();
  const navigate = useNavigate();
  const inquiryId = params.id;

  const inquiries = useLimsStore((s) => s.inquiries);
  const categories = useLimsStore((s) => s.categories);
  const saveExpertDraft = useLimsStore((s) => s.saveExpertDraft);
  const submitExpertToManager = useLimsStore((s) => s.submitExpertToManager);
  const rejectByExpert = useLimsStore((s) => s.rejectByExpert);

  const inquiry = useMemo(
    () => inquiries.find((item) => item.id === inquiryId),
    [inquiries, inquiryId],
  );

  const locked = inquiry
    ? ["PENDING", "APPROVED", "PUBLISHED", "REJECTED", "EXPIRED"].includes(inquiry.status)
    : true;
  const questionLocked = inquiry ? inquiry.source !== "INTERNAL" : true;

  const [categoryId, setCategoryId] = useState("");
  const [title, setTitle] = useState("");
  const [question, setQuestion] = useState("");
  const [responseText, setResponseText] = useState("");
  const [legalReferences, setLegalReferences] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hydratedId, setHydratedId] = useState<string | null>(null);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [submitConfirmOpen, setSubmitConfirmOpen] = useState(false);
  const [knowledgeOpen, setKnowledgeOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectCategory, setRejectCategory] =
    useState<RejectionCategory>("INCOMPLETE_DOCS");

  useEffect(() => {
    if (!inquiry) return;
    if (hydratedId === inquiry.id) return;
    const answer = inquiry.answers[inquiry.answers.length - 1];
    setCategoryId(inquiry.category_id);
    setTitle(inquiry.title);
    setQuestion(inquiry.question_text);
    setResponseText(answer?.response_text ?? "");
    setLegalReferences(answer?.legal_references ?? "");
    setAttachments(inquiry.attachments);
    setShowHistory(inquiry.status === "RETURNED" && inquiry.answers.length > 0);
    setMessage(null);
    setError(null);
    setHydratedId(inquiry.id);
  }, [inquiry, hydratedId]);

  if (!inquiry) {
    return (
      <div className="rounded-[var(--radius-card)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-8 text-center">
        <p className="text-sm text-[color:var(--color-muted)]">پرونده یافت نشد.</p>
        <Link
          to="/admin/expert/inbox"
          className="mt-3 inline-block text-sm text-[color:var(--color-brand)] hover:underline"
        >
          بازگشت به کارتابل
        </Link>
      </div>
    );
  }

  const buildPayload = () => ({
    inquiryId: inquiry.id,
    category_id: categoryId || inquiry.category_id,
    title,
    question_text: question,
    response_text: responseText,
    legal_references: legalReferences,
    attachments,
  });

  const onSaveDraft = () => {
    setError(null);
    const result = saveExpertDraft(buildPayload());
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setMessage(result.message);
    toast(result.message, {
      undo: () => {
        /* پیش‌نویس ذخیره شده؛ انصراف صرفاً اطلاع‌رسانی است */
      },
    });
    setHydratedId(null);
  };

  const validateBeforeSubmit = (): string | null => {
    if (responseText.trim().length < 50) {
      return "پاسخ تخصصی نمی‌تواند کمتر از ۵۰ کاراکتر باشد.";
    }
    return validateLegalRefsForPending(legalReferences);
  };

  const openSubmitConfirm = () => {
    setMessage(null);
    const validationError = validateBeforeSubmit();
    if (validationError) {
      setError(validationError);
      toast(validationError);
      return;
    }
    setError(null);
    setSubmitConfirmOpen(true);
  };

  const onSubmit = (): boolean => {
    setMessage(null);
    const validationError = validateBeforeSubmit();
    if (validationError) {
      setError(validationError);
      toast(validationError);
      return false;
    }
    // claim+submit اتمیک داخل store (اگر S1/USER_SUBMITTED باشد)
    const result = submitExpertToManager(buildPayload());
    if (!result.ok) {
      setError(result.message);
      toast(result.message);
      return false;
    }
    setError(null);
    setMessage(result.message);
    toast("به کارتابل مدیرکل ارسال شد");
    navigate("/admin/expert/inbox?tab=outbox");
    return true;
  };

  const onReject = () => {
    setError(null);
    const result = rejectByExpert(inquiry.id, rejectCategory, rejectReason);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setRejectOpen(false);
    setMessage(result.message);
    navigate("/admin/expert/inbox");
  };

  return (
    <div className="space-y-5 pb-24">
      <nav className="flex flex-wrap items-center gap-2 text-xs text-[color:var(--color-muted)]">
        <Link to="/admin/expert/inbox" className="hover:text-[color:var(--color-brand)]">
          کارتابل کارشناس
        </Link>
        <span>/</span>
        <span className="text-[color:var(--color-foreground)]">
          فرم F01 — {toPersianDigits(inquiry.tracking_code)}
        </span>
      </nav>

      <PageHeader
        className="mb-0 sticky top-14 z-10 rounded-[var(--radius-card)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)]/95 px-4 py-3 shadow-[var(--elevation-card-shadow)] backdrop-blur"
        title="تدوین پاسخ تخصصی (F01)"
        description={inquiry.title}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-background)] px-2.5 py-1 text-[11px] text-[color:var(--color-muted)]">
              {inquiry.source === "INTERNAL"
                ? "حالت الف — ایجاد FAQ پیش‌دستانه"
                : "حالت ب — پاسخ به استعلام کاربر/پرگار"}
            </span>
            <StatusBadge status={inquiry.status} />
            <SLABadge
              slaElapsedHours={inquiry.sla_elapsed_hours}
              totalDaysElapsed={inquiry.total_days_elapsed}
              mode={inquiry.status === "PENDING" ? "manager" : "expert"}
            />
            {locked ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[color:var(--color-background)] px-2.5 py-1 text-[11px] text-[color:var(--color-muted)]">
                <Lock className="h-3 w-3" />
                قفل ویرایش
              </span>
            ) : null}
          </div>
        }
      />

      {inquiry.status === "RETURNED" ? (
        <motion.div
          {...enterFadeUp}
          className="rounded-[var(--radius-control)] border border-[color:var(--color-warn)]/40 bg-[color:var(--color-warn-bg)] p-4 text-[color:var(--color-warn-fg)]"
        >
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
            <AlertTriangle className="h-4 w-4" />
            پرونده بازگشتی جهت اصلاح — شماره ویرایش: {toPersianDigits(inquiry.revision_count)}
          </div>
          <p className="text-sm leading-7">{inquiry.return_note ?? "علت بازگردانی ثبت نشده است."}</p>
        </motion.div>
      ) : null}

      {inquiry.is_similar_override ? (
        <div className="rounded-[var(--radius-control)] border border-[color:var(--color-info)]/30 bg-[color:var(--color-info-bg)] p-4 text-[color:var(--color-info-fg)]">
          <p className="text-sm font-semibold">ثبت با عبور از هشدار تشابه ۹۰٪</p>
          <p className="mt-1 text-xs opacity-90">
            متقاضی اعلام کرده شرایط پرونده‌اش متفاوت است
            {inquiry.similar_inquiry_id
              ? ` — ارجاع به استعلام مشابه: ${inquiry.similar_inquiry_id}`
              : ""}
          </p>
        </div>
      ) : null}

      <motion.div {...enterFadeUp}>
        <HRMProfileCard profile={inquiry.applicant_hrm} title="اطلاعات پرسنلی متقاضی (HRM)" />
      </motion.div>

      {inquiry.heir ? (
        <SurfaceCard as="section" padded={false}>
          <header className={panelHeaderClass}>
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-control)] bg-[color:var(--color-brand-soft)] text-[color:var(--color-brand)]">
              <Scale className="h-4 w-4" strokeWidth={1.75} />
            </span>
            <h2 className="text-sm font-semibold text-[color:var(--color-foreground)]">اطلاعات وراثت</h2>
          </header>
          <div className="grid gap-2 p-4 text-sm sm:grid-cols-2">
            <p className="rounded-[var(--radius-control)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-2)] px-3 py-2">
              متوفی: {inquiry.heir.deceased_full_name}
            </p>
            <p className="rounded-[var(--radius-control)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-2)] px-3 py-2">
              کد ملی متوفی: {toPersianDigits(inquiry.heir.deceased_national_id)}
            </p>
            <p className="rounded-[var(--radius-control)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-2)] px-3 py-2">
              نسبت: {inquiry.heir.heir_relation}
            </p>
            <p className="rounded-[var(--radius-control)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-2)] px-3 py-2">
              مدرک: {inquiry.heir.probate_doc_url}
            </p>
          </div>
        </SurfaceCard>
      ) : null}

      {/* خلاصه / سوال */}
      <motion.div {...enterFadeUp} transition={{ ...enterFadeUp.transition, delay: 0.04 }}>
        <SurfaceCard as="section" padded={false}>
          <header className={panelHeaderClass}>
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-control)] bg-[color:var(--color-brand-soft)] text-[color:var(--color-brand)]">
              <BookMarked className="h-4 w-4" strokeWidth={1.75} />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-[color:var(--color-foreground)]">
                دسته‌بندی و موضوع استعلام
              </h2>
              <p className="text-xs text-[color:var(--color-muted)]">
                {questionLocked ? "متن سوال قفل‌شده (منبع غیر INTERNAL)" : "قابل ویرایش برای منبع INTERNAL"}
              </p>
            </div>
          </header>
          <div className="space-y-4 p-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-[color:var(--color-foreground)]">
                دسته‌بندی موضوعی
              </label>
              <select
                className={selectClass}
                value={categoryId}
                disabled={locked}
                onChange={(e) => setCategoryId(e.target.value)}
              >
                {categories
                  .filter((c) => c.is_active)
                  .map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.parent_id ? `— ${cat.title}` : cat.title}
                    </option>
                  ))}
              </select>
            </div>

            {questionLocked ? (
              <div className="space-y-3">
                <div className={lockedFieldClass}>
                  <div className="mb-1 flex items-center gap-1.5 text-[11px] text-[color:var(--color-muted)]">
                    <Lock className="h-3 w-3" />
                    عنوان سؤال (قفل‌شده — فقط خواندنی)
                  </div>
                  <p className="text-sm font-medium text-[color:var(--color-foreground)]">
                    {inquiry.title}
                  </p>
                </div>
                <div className={lockedFieldClass}>
                  <div className="mb-1 flex items-center gap-1.5 text-[11px] text-[color:var(--color-muted)]">
                    <Lock className="h-3 w-3" />
                    شرح سؤال متقاضی (قفل‌شده — فقط خواندنی)
                  </div>
                  <p className="text-sm leading-7 text-[color:var(--color-foreground)]">
                    {inquiry.question_text}
                  </p>
                </div>
              </div>
            ) : (
              <>
                <CharacterCounterInput
                  label="عنوان استعلام"
                  value={title}
                  onChange={setTitle}
                  minLength={10}
                  maxLength={200}
                  disabled={locked}
                />
                <CharacterCounterTextarea
                  label="شرح استعلام"
                  value={question}
                  onChange={setQuestion}
                  minLength={50}
                  maxLength={15000}
                  disabled={locked}
                />
              </>
            )}
          </div>
        </SurfaceCard>
      </motion.div>

      {/* پاسخ + استناد + پیوست */}
      <motion.div {...enterFadeUp} transition={{ ...enterFadeUp.transition, delay: 0.08 }}>
        <SurfaceCard as="section" padded={false}>
          <header className={panelHeaderClass}>
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-control)] bg-[color:var(--color-brand-soft)] text-[color:var(--color-brand)]">
              <FilePenLine className="h-4 w-4" strokeWidth={1.75} />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-[color:var(--color-foreground)]">
                پاسخ تخصصی و مستندات قانونی
              </h2>
              <p className="text-xs text-[color:var(--color-muted)]">
                ۱) پاسخ · ۲) استناد · ۳) پیوست
              </p>
            </div>
          </header>
          <div className="space-y-5 p-4">
            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[color:var(--color-brand)]">
                  ۱ — پاسخ
                </p>
                {!locked ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => setKnowledgeOpen(true)}
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    بازیابی از بانک دانش
                  </Button>
                ) : null}
              </div>
              <CharacterCounterTextarea
                label="پاسخ تخصصی کارشناسی"
                value={responseText}
                onChange={setResponseText}
                minLength={50}
                maxLength={15000}
                disabled={locked}
                placeholder="تحلیل حقوقی کامل را بنویسید..."
              />
            </div>
            <div>
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-[color:var(--color-brand)]">
                ۲ — استناد قانونی
              </p>
              <LegalRefsChipBuilder
                value={legalReferences}
                onChange={setLegalReferences}
                disabled={locked}
              />
            </div>
            <div>
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-[color:var(--color-brand)]">
                ۳ — پیوست قانونی (الزامی برای PENDING · DRAFT بدون آن مجاز)
              </p>
              <DocumentUploader
                files={attachments}
                onChange={setAttachments}
                disabled={locked}
                label="پیوست‌های قانونی / مستندات استناد"
              />
            </div>
          </div>
        </SurfaceCard>
      </motion.div>

      {/* تاریخچه نسخه‌های پاسخ */}
      <SurfaceCard as="section" padded={false}>
        <header className={cn(panelHeaderClass, "flex-wrap justify-between")}>
          <div className="flex items-center gap-3">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-control)] bg-[color:var(--color-brand-soft)] text-[color:var(--color-brand)]">
              <History className="h-4 w-4" strokeWidth={1.75} />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-[color:var(--color-foreground)]">
                تاریخچه نسخه‌های پاسخ
              </h2>
              <p className="text-xs text-[color:var(--color-muted)]">
                {toPersianDigits(inquiry.answers.length)} نسخه ثبت‌شده
              </p>
            </div>
          </div>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => setShowHistory((v) => !v)}
          >
            {showHistory ? "بستن" : "نمایش نسخه‌ها"}
          </Button>
        </header>
        <div className="p-4">
          {!showHistory ? (
            <p className="rounded-[var(--radius-control)] border border-dashed border-[color:var(--color-border)] bg-[color:var(--color-background)]/50 px-3 py-6 text-center text-sm text-[color:var(--color-muted)]">
              برای مقایسه نسخه‌ها، نمایش را باز کنید.
            </p>
          ) : inquiry.answers.length === 0 ? (
            <p className="rounded-[var(--radius-control)] border border-dashed border-[color:var(--color-border)] bg-[color:var(--color-background)]/50 px-3 py-6 text-center text-sm text-[color:var(--color-muted)]">
              هنوز نسخه‌ای ثبت نشده است.
            </p>
          ) : (
            <div className="space-y-2">
              {[...inquiry.answers].reverse().map((answer) => (
                <article
                  key={answer.version}
                  className="rounded-[var(--radius-control)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-2)] p-3"
                >
                  <p className="mb-1 text-[11px] text-[color:var(--color-muted)]">
                    نسخه {toPersianDigits(answer.version)} — {toPersianDigits(answer.created_at_jalali)}{" "}
                    — {answer.created_by_name}
                  </p>
                  <p className="text-sm leading-7 text-[color:var(--color-foreground)]">
                    {answer.response_text}
                  </p>
                  <p className="mt-2 text-xs text-[color:var(--color-muted)]">
                    مراجع: {answer.legal_references || "—"}
                  </p>
                </article>
              ))}
            </div>
          )}
        </div>
      </SurfaceCard>

      <InquiryAuditPanel inquiryId={inquiry.id} headerClassName={panelHeaderClass} />

      {error ? (
        <p
          role="alert"
          className="rounded-[var(--radius-control)] border border-[color:var(--color-danger)]/40 bg-[color:var(--color-danger-bg)] px-3 py-2 text-sm text-[color:var(--color-danger-fg)]"
        >
          {error}
        </p>
      ) : null}
      {message ? (
        <p className="text-sm text-[color:var(--color-ok-fg)]">{message}</p>
      ) : null}

      <div className="sticky bottom-3 z-20 flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-card)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)]/95 p-3 shadow-[var(--elevation-card-shadow-hover)] backdrop-blur">
        <motion.div whileTap={{ scale: TAP_SCALE }} transition={tapTransition}>
          <Button type="button" variant="secondary" onClick={() => navigate("/admin/expert/inbox")}>
            بازگشت به کارتابل
          </Button>
        </motion.div>

        <div className="flex flex-wrap justify-end gap-2">
          <motion.div whileTap={{ scale: TAP_SCALE }} transition={tapTransition}>
            <Button
              type="button"
              variant="outline"
              disabled={locked}
              className="border-[color:var(--color-danger)]/30 text-[color:var(--color-danger-fg)] hover:bg-[color:var(--color-danger-bg)]"
              onClick={() => setRejectOpen(true)}
            >
              <XCircle className="h-4 w-4" />
              رد استعلام
            </Button>
          </motion.div>
          <motion.div whileTap={{ scale: TAP_SCALE }} transition={tapTransition}>
            <Button type="button" variant="secondary" disabled={locked} onClick={onSaveDraft}>
              <Save className="h-4 w-4" />
              ذخیره پیش‌نویس
            </Button>
          </motion.div>
          <motion.div whileTap={{ scale: TAP_SCALE }} transition={tapTransition}>
            <Button type="button" disabled={locked} onClick={openSubmitConfirm}>
              <Send className="h-4 w-4" />
              ارسال برای تایید مدیر کل
            </Button>
          </motion.div>
        </div>
      </div>

      <KnowledgeReusePicker
        open={knowledgeOpen}
        onClose={() => setKnowledgeOpen(false)}
        onPick={(payload) => {
          if (!questionLocked) {
            setTitle((prev) => (prev.trim() ? prev : payload.title));
            setQuestion((prev) =>
              prev.trim() && !prev.includes("شرح سوال FAQ پیش‌دستانه")
                ? prev
                : payload.title,
            );
          }
          setResponseText((prev) => {
            const chunk = payload.response_text.trim();
            if (!chunk) return prev;
            if (!prev.trim()) return chunk;
            return `${prev.trim()}\n\n---\n${chunk}`;
          });
          setLegalReferences((prev) =>
            joinLegalRefs([...parseLegalRefs(prev), ...parseLegalRefs(payload.legal_references)]),
          );
          toast("محتوای دانش منتشرشده به پیش‌نویس افزوده شد");
        }}
      />

      <ConfirmModal
        open={submitConfirmOpen}
        title="ارسال به کارتابل مدیرکل"
        description="پس از ارسال، پرونده وارد وضعیت PENDING (S3) می‌شود."
        confirmLabel="تأیید ارسال"
        onClose={() => setSubmitConfirmOpen(false)}
        onConfirm={onSubmit}
      />

      <Modal
        open={rejectOpen}
        onClose={() => setRejectOpen(false)}
        title="رد استعلام توسط کارشناس"
        description="برای نقص مدارک، عدم احراز وراثت یا خارج از حوزه، دلیل را ثبت کنید."
      >
        <div className="space-y-3">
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
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setRejectOpen(false)}>
              انصراف
            </Button>
            <Button type="button" variant="danger" onClick={onReject}>
              تأیید رد
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
