import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import { ClipboardList, Eye, Pencil, Plus, Trash2 } from "lucide-react";

import { WorkflowStepper } from "@/components/portal/WorkflowStepper";
import { StatusBadge } from "@/components/primitives";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import { FormAlert } from "@/components/ui/form-alert";
import { enterFadeUp, enterTransition, MOTION_MS, TAP_SCALE, tapTransition } from "@/components/ui/motion-presets";
import { Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page-header";
import { PersianTextField } from "@/components/ui/persian-text-field";
import { SurfaceCard } from "@/components/ui/surface-card";
import { toast } from "@/components/ui/toast";
import {
  matchesDashboardFilter,
  type DashboardFilter,
} from "@/lib/inquiry-workflow";
import { isAllowedPersianAdminText } from "@/lib/input-sanitize";
import { toPersianDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";
import { useLimsStore } from "@/store/lims-store";

const TABS: { id: DashboardFilter; label: string }[] = [
  { id: "all", label: "همه" },
  { id: "in_progress", label: "در حال بررسی" },
  { id: "answered", label: "پاسخ داده‌شده" },
  { id: "rejected", label: "رد شده" },
];

export default function PortalDashboardPage() {
  const inquiries = useLimsStore((s) => s.inquiries);
  const currentUser = useLimsStore((s) => s.currentUser);
  const withdrawMyInquiry = useLimsStore((s) => s.withdrawMyInquiry);
  const updateMyInquiry = useLimsStore((s) => s.updateMyInquiry);
  const getMyInquiries = useLimsStore((s) => s.getMyInquiries);
  const mine = useMemo(() => getMyInquiries(), [getMyInquiries, inquiries, currentUser]);
  const [filter, setFilter] = useState<DashboardFilter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editQuestion, setEditQuestion] = useState("");
  const [editErrors, setEditErrors] = useState<string[]>([]);

  const rows = useMemo(
    () => mine.filter((item) => matchesDashboardFilter(item, filter)),
    [mine, filter],
  );

  const selected = rows.find((item) => item.id === selectedId) ?? rows[0] ?? null;
  const canEdit =
    selected?.status === "USER_SUBMITTED" && !selected.assigned_expert_id;

  const counts = {
    all: mine.length,
    in_progress: mine.filter((i) => matchesDashboardFilter(i, "in_progress")).length,
    answered: mine.filter((i) => matchesDashboardFilter(i, "answered")).length,
    rejected: mine.filter((i) => matchesDashboardFilter(i, "rejected")).length,
  };

  return (
    <div className="space-y-4">
      <PageHeader
        className="mb-0"
        title="استعلام‌های من"
        description="ویرایش و انصراف فقط تا وضعیت ثبت‌شده (S1) و پیش از برداشت کارشناس"
        actions={
          <Link
            to="/portal/new"
            className={cn(
              buttonVariants({ variant: "default" }),
              "inline-flex h-10 items-center gap-2",
            )}
          >
            <Plus className="h-4 w-4" />
            ثبت استعلام جدید
          </Link>
        }
      />

      {/* فیلتر chip وضعیت با count */}
      <div className="flex gap-1.5 overflow-x-auto pb-0.5 scrollbar-thin">
        {TABS.map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={cn(
                "inline-flex items-center gap-2 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                active
                  ? "lims-nav-active-pill border-transparent text-white"
                  : "border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-[color:var(--color-foreground)] hover:bg-[color:var(--color-brand-soft)]",
              )}
              style={{ transitionDuration: `${MOTION_MS.hover}ms` }}
            >
              {tab.label}
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 tabular-nums",
                  active
                    ? "bg-[color:var(--color-foreground)]/15"
                    : "bg-[color:var(--color-background)] text-[color:var(--color-muted)]",
                )}
              >
                {toPersianDigits(counts[tab.id])}
              </span>
            </button>
          );
        })}
      </div>

      <SurfaceCard as="section" padded={false}>
        <header className="flex items-center gap-3 border-b border-[color:var(--color-border)] px-4 py-3">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-control)] bg-[color:var(--color-brand-soft)] text-[color:var(--color-brand)]">
            <ClipboardList className="h-4 w-4" strokeWidth={1.75} />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-[color:var(--color-foreground)]">
              فهرست استعلام‌ها
            </h2>
            <p className="text-xs text-[color:var(--color-muted)]">
              {toPersianDigits(rows.length)} مورد در فیلتر فعلی
            </p>
          </div>
        </header>

        <div className="p-3">
          {rows.length === 0 ? (
            <div className="rounded-[var(--radius-control)] border border-dashed border-[color:var(--color-border)] px-4 py-10 text-center text-sm text-[color:var(--color-muted)]">
              در این وضعیت استعلامی ندارید.
            </div>
          ) : (
            <div className="space-y-1.5">
              {rows.map((row) => {
                const active = selected?.id === row.id;
                return (
                  <motion.button
                    key={row.id}
                    type="button"
                    onClick={() => setSelectedId(row.id)}
                    whileTap={{ scale: TAP_SCALE }}
                    transition={tapTransition}
                    className={cn(
                      "flex w-full flex-col gap-2 rounded-[var(--radius-control)] border px-3 py-2.5 text-right transition-colors sm:flex-row sm:items-center sm:justify-between",
                      active
                        ? "border-[color:var(--color-brand)] bg-[color:var(--color-brand-soft)]"
                        : "border-[color:var(--color-border)] bg-[color:var(--color-surface)] hover:bg-[color:var(--color-background)]",
                    )}
                    style={{ transitionDuration: `${MOTION_MS.hover}ms` }}
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-sm font-semibold tabular-nums text-[color:var(--color-brand)]">
                        {toPersianDigits(row.tracking_code)}
                      </p>
                      <p className="mt-0.5 truncate text-sm text-[color:var(--color-foreground)]">
                        {row.title}
                      </p>
                      <p className="mt-1 text-[11px] text-[color:var(--color-muted)]">
                        ثبت: {toPersianDigits(row.created_at_jalali)} · {row.category_title}
                      </p>
                    </div>
                    <StatusBadge status={row.status} isArchived={row.is_archived} showCode={false} />
                  </motion.button>
                );
              })}
            </div>
          )}
        </div>
      </SurfaceCard>

      {actionMessage ? (
        <div className="rounded-[var(--radius-control)] border border-[color:var(--color-border)] bg-[color:var(--color-background)] px-3 py-2 text-sm text-[color:var(--color-muted)]">
          {actionMessage}
        </div>
      ) : null}

      <AnimatePresence mode="wait">
        {selected ? (
          <motion.div
            key={selected.id}
            initial={enterFadeUp.initial}
            animate={enterFadeUp.animate}
            exit={enterFadeUp.exit}
            transition={enterTransition}
          >
            <SurfaceCard as="section" padded={false}>
              <header className="flex flex-wrap items-start justify-between gap-3 border-b border-[color:var(--color-border)] px-4 py-3">
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-[color:var(--color-foreground)]">
                    جزئیات و گردش کار — {toPersianDigits(selected.tracking_code)}
                  </h2>
                  <p className="mt-0.5 truncate text-xs text-[color:var(--color-muted)]">
                    {selected.title}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {canEdit ? (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setEditTitle(selected.title);
                          setEditQuestion(selected.question_text);
                          setEditErrors([]);
                          setEditOpen(true);
                        }}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        ویرایش
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="danger"
                        onClick={() => setConfirmWithdraw(true)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        انصراف از استعلام
                      </Button>
                    </>
                  ) : null}
                  {selected.status === "PUBLISHED" ? (
                    <Link
                      to={`/portal/inquiry/${selected.id}`}
                      className={cn(buttonVariants({ size: "sm", variant: "outline" }))}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      مشاهده در پایگاه دانش
                    </Link>
                  ) : null}
                </div>
              </header>

              <div className="space-y-4 p-4">
                <WorkflowStepper inquiry={selected} />

                <div className="grid gap-4 lg:grid-cols-3">
                  <div className="space-y-3 text-sm leading-7 lg:col-span-2">
                    <div>
                      <p className="mb-1 text-[11px] font-medium text-[color:var(--color-muted)]">
                        متن سوال
                      </p>
                      <p className="rounded-[var(--radius-control)] border border-[color:var(--color-border)] bg-[color:var(--color-background)] p-3">
                        {selected.question_text}
                      </p>
                    </div>
                    {selected.answers.length > 0 ? (
                      <div className="rounded-[var(--radius-control)] border border-[color:var(--color-info)]/25 bg-[color:var(--color-info-bg)]/70 p-3">
                        <p className="mb-1 text-xs font-semibold text-[color:var(--color-info-fg)]">
                          آخرین پاسخ کارشناسی
                        </p>
                        <p>{selected.answers[selected.answers.length - 1].response_text}</p>
                      </div>
                    ) : null}
                    {selected.rejection_reason ? (
                      <div className="rounded-[var(--radius-control)] border border-[color:var(--color-danger)]/25 bg-[color:var(--color-danger-bg)] p-3 text-[color:var(--color-danger-fg)]">
                        علت رد: {selected.rejection_reason}
                      </div>
                    ) : null}
                    {selected.return_note ? (
                      <div className="rounded-[var(--radius-control)] border border-[color:var(--color-warn)]/30 bg-[color:var(--color-warn-bg)] p-3 text-[color:var(--color-warn-fg)]">
                        یادداشت بازگشت: {selected.return_note}
                      </div>
                    ) : null}
                  </div>

                  <div className="space-y-2 rounded-[var(--radius-control)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-3 text-sm">
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="text-[color:var(--color-muted)]">وضعیت:</span>
                      <StatusBadge status={selected.status} showCode />
                    </p>
                    <p>
                      <span className="text-[color:var(--color-muted)]">منبع:</span> {selected.source}
                    </p>
                    <p>
                      <span className="text-[color:var(--color-muted)]">استان:</span>{" "}
                      {selected.province}
                    </p>
                    <p>
                      <span className="text-[color:var(--color-muted)]">اولویت:</span>{" "}
                      {selected.priority}
                    </p>
                    <p>
                      <span className="text-[color:var(--color-muted)]">تعداد نسخه پاسخ:</span>{" "}
                      {toPersianDigits(selected.answers.length)}
                    </p>
                  </div>
                </div>
              </div>
            </SurfaceCard>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <ConfirmModal
        open={confirmWithdraw}
        title="انصراف از استعلام"
        description="این اقدام پرونده را پیش از بررسی کارشناس حذف می‌کند."
        confirmLabel="تأیید انصراف"
        danger
        onClose={() => setConfirmWithdraw(false)}
        onConfirm={() => {
          if (!selected) return;
          const result = withdrawMyInquiry(selected.id);
          setActionMessage(result.message);
          if (result.ok) {
            setSelectedId(null);
            toast(result.message);
          }
        }}
      />

      <Modal
        open={editOpen}
        title="ویرایش استعلام ثبت‌شده"
        description="ویرایش صرفاً تا پیش از برداشت کارشناس مجاز است."
        onClose={() => setEditOpen(false)}
        footer={
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setEditOpen(false)}>
              انصراف
            </Button>
            <Button
              type="button"
              onClick={() => {
                if (!selected) return;
                const errs: string[] = [];
                if (editTitle.trim().length < 5) errs.push("عنوان حداقل ۵ کاراکتر باشد.");
                if (editQuestion.trim().length < 20) errs.push("متن سوال حداقل ۲۰ کاراکتر باشد.");
                if (!isAllowedPersianAdminText(editTitle) || !isAllowedPersianAdminText(editQuestion)) {
                  errs.push("نویسه‌های غیرمجاز در عنوان یا متن سوال وجود دارد.");
                }
                if (errs.length) {
                  setEditErrors(errs);
                  return;
                }
                const result = updateMyInquiry(selected.id, {
                  title: editTitle.trim(),
                  question_text: editQuestion.trim(),
                });
                setActionMessage(result.message);
                if (!result.ok) {
                  setEditErrors([result.message]);
                  return;
                }
                setEditOpen(false);
                toast(result.message, {
                  undo: () =>
                    updateMyInquiry(selected.id, {
                      title: selected.title,
                      question_text: selected.question_text,
                    }),
                });
              }}
            >
              ذخیره تغییرات
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          <FormAlert errors={editErrors} />
          <PersianTextField label="عنوان" required value={editTitle} onChange={setEditTitle} />
          <label className="block space-y-1.5 text-sm">
            <span className="font-medium">متن سوال</span>
            <textarea
              className={cn(
                "min-h-[120px] w-full rounded-[var(--radius-control)] border border-[color:var(--color-border)] px-3 py-2 text-sm",
                editErrors.length ? "border-[color:var(--color-danger)]" : "",
              )}
              value={editQuestion}
              onChange={(e) => setEditQuestion(e.target.value)}
            />
          </label>
        </div>
      </Modal>
    </div>
  );
}
