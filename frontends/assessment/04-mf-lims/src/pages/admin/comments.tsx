import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  CheckCircle2,
  Loader2,
  MessagesSquare,
  XCircle,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

import { SectionCard } from "@/components/primitives";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  TAP_SCALE,
  enterFadeUpVariants,
  enterTransition,
  hoverTransition,
  staggerContainer,
  tapTransition,
  toastMotion,
} from "@/components/ui/motion-presets";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { toPersianDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";
import { useLimsStore } from "@/store/lims-store";

export default function AdminCommentsPage() {
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const role = useLimsStore((s) => s.currentUser.role);
  const comments = useLimsStore((s) => s.comments);
  const inquiries = useLimsStore((s) => s.inquiries);
  const moderateComment = useLimsStore((s) => s.moderateComment);

  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (role === "ROLE_EXPERT") navigate("/admin/expert/inbox", { replace: true });
  }, [role, navigate]);

  const rows = useMemo(
    () =>
      role === "ROLE_MANAGER"
        ? comments.filter((c) => c.status === "PENDING_MANAGER")
        : comments,
    [comments, role],
  );

  if (role === "ROLE_EXPERT") {
    return (
      <div className="flex flex-col items-center justify-center gap-3 rounded-[var(--radius-card)] border border-border bg-[color:var(--color-surface)] px-6 py-16 text-center shadow-[var(--elevation-card-shadow)]">
        <Loader2 className="h-5 w-5 animate-spin text-[color:var(--color-action)]" />
        <p className="text-sm font-medium text-foreground">در حال هدایت به کارتابل کارشناس…</p>
        <p className="text-xs text-muted">مسیر مقصد: /admin/expert/inbox</p>
      </div>
    );
  }

  const act = (commentId: string, action: "APPROVE" | "REJECT") => {
    setError(null);
    setBusyId(commentId);
    const result = moderateComment(
      commentId,
      action,
      action === "REJECT"
        ? { rejection_reason: rejectReasons[commentId] ?? "" }
        : undefined,
    );
    if (!result.ok) {
      setError(result.message);
      toast(result.message, { tone: "danger" });
      setBusyId(null);
      return;
    }
    setMessage(result.message);
    toast(result.message, { tone: action === "APPROVE" ? "success" : "warning" });
    window.setTimeout(() => setBusyId(null), 280);
  };

  return (
    <div className="space-y-5">
      <motion.div
        variants={enterFadeUpVariants}
        initial={reduceMotion ? false : "hidden"}
        animate="show"
        transition={enterTransition}
        className="flex flex-wrap items-end justify-between gap-3"
      >
        <div>
          <h1 className="text-xl font-bold text-foreground sm:text-2xl">نظرات کاربران</h1>
          <p className="mt-1 text-sm text-muted">
            کارتابل نظرات برای تأیید نهایی ارجاعی (`PENDING_MANAGER`) — تأیید یا رد با ثبت دلیل
          </p>
        </div>
        <Badge tone={rows.length > 0 ? "warning" : "safe"} className="px-3 py-1">
          {rows.length > 0
            ? `${toPersianDigits(rows.length)} نظر در انتظار`
            : "صف خالی است"}
        </Badge>
      </motion.div>

      <AnimatePresence>
        {message ? (
          <motion.div
            key="msg"
            {...(reduceMotion ? {} : toastMotion)}
            className="rounded-[var(--radius-card)] border border-[color:var(--color-ok)]/30 bg-[color:var(--color-ok-bg)] px-3 py-2 text-sm text-status-safe-fg"
          >
            {message}
          </motion.div>
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {error ? (
          <motion.div
            key="err"
            {...(reduceMotion ? {} : toastMotion)}
            className="rounded-[var(--radius-card)] border border-[color:var(--color-danger)]/30 bg-[color:var(--color-danger-bg)] px-3 py-2 text-sm text-status-danger-fg"
            role="alert"
          >
            {error}
          </motion.div>
        ) : null}
      </AnimatePresence>

      <motion.div
        variants={enterFadeUpVariants}
        initial={reduceMotion ? false : "hidden"}
        animate="show"
        transition={enterTransition}
      >
        <SectionCard
          title="کارتابل نظرات ارجاعی"
          icon={MessagesSquare}
          description="فقط نظرات PENDING_MANAGER — انتشار استعلام اصلی در این صفحه انجام نمی‌شود"
        >
          {rows.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-[var(--radius-card)] border border-dashed border-border bg-[color:var(--color-background)]/50 px-4 py-12 text-center">
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius-control)] bg-surface-2 text-muted">
                <MessagesSquare className="h-5 w-5" />
              </span>
              <p className="text-sm font-semibold text-foreground">نظر ارجاعی در انتظار رسیدگی نیست.</p>
              <p className="max-w-sm text-xs leading-5 text-muted">
                پس از ارجاع کارشناس، نظرات برای تأیید نهایی اینجا برای تأیید یا رد مدیرکل نمایش داده می‌شوند.
              </p>
            </div>
          ) : (
            <motion.div
              className="space-y-3"
              variants={staggerContainer}
              initial={reduceMotion ? false : "hidden"}
              animate="show"
            >
              {rows.map((comment) => {
                const inquiry = inquiries.find((i) => i.id === comment.inquiry_id);
                const reason = rejectReasons[comment.id] ?? "";
                const reasonShort = reason.trim().length > 0 && reason.trim().length < 10;
                const busy = busyId === comment.id;

                return (
                  <motion.article
                    key={comment.id}
                    variants={enterFadeUpVariants}
                    whileHover={reduceMotion ? undefined : { y: -1 }}
                    transition={hoverTransition}
                    className={cn(
                      "rounded-[var(--radius-card)] border border-border bg-[color:var(--color-background)]/55 p-4",
                      "shadow-[var(--elevation-card-shadow)] transition-[box-shadow,border-color] duration-[var(--motion-hover)]",
                      "[@media(hover:hover)_and_(pointer:fine)]:hover:border-[color:var(--color-action)]/30 [@media(hover:hover)_and_(pointer:fine)]:hover:shadow-[var(--elevation-card-shadow-hover)]",
                    )}
                  >
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-[color:var(--color-action)]">
                        {toPersianDigits(inquiry?.tracking_code ?? comment.inquiry_id)}
                      </p>
                      <Badge
                        tone="warning"
                        className="min-w-[8.5rem] justify-center px-3 py-1 text-[11px] leading-4"
                      >
                        PENDING_MANAGER
                      </Badge>
                    </div>

                    <p className="text-sm leading-7 text-foreground">{comment.text}</p>

                    <p className="mt-2 text-xs text-muted">
                      نوع: {comment.type} · زمان: {toPersianDigits(comment.created_at_jalali)}
                      {comment.author_display ? ` · ${comment.author_display}` : ""}
                    </p>

                    {role === "ROLE_MANAGER" ? (
                      <div className="mt-3 space-y-2">
                        <label className="block space-y-1.5">
                          <span className="text-xs font-medium text-foreground">
                            علت رد <span className="text-status-danger-fg">*</span>
                            <span className="mr-1 font-normal text-muted">(در صورت رد · حداقل ۱۰ کاراکتر)</span>
                          </span>
                          <Textarea
                            value={reason}
                            onChange={(e) =>
                              setRejectReasons((prev) => ({
                                ...prev,
                                [comment.id]: e.target.value,
                              }))
                            }
                            placeholder="در صورت رد، علت را بنویسید (حداقل ۱۰ کاراکتر)"
                            className={cn(
                              "min-h-20 rounded-[var(--radius-control)] bg-[color:var(--color-surface-2)]",
                              reasonShort &&
                                "border-[color:var(--color-danger)] focus-visible:ring-[color:var(--color-danger)]/30",
                            )}
                            disabled={busy}
                            aria-invalid={reasonShort}
                          />
                          {reasonShort ? (
                            <span className="block text-[11px] text-status-danger-fg">
                              علت رد حداقل ۱۰ کاراکتر الزامی است.
                            </span>
                          ) : null}
                        </label>

                        <div className="flex flex-wrap gap-2">
                          <motion.div
                            whileTap={reduceMotion || busy ? undefined : { scale: TAP_SCALE }}
                            transition={tapTransition}
                          >
                            <Button
                              type="button"
                              size="sm"
                              disabled={busy}
                              onClick={() => act(comment.id, "APPROVE")}
                            >
                              {busy ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <CheckCircle2 className="h-3.5 w-3.5" />
                              )}
                              تأیید و انتشار نظر
                            </Button>
                          </motion.div>
                          <motion.div
                            whileTap={reduceMotion || busy ? undefined : { scale: TAP_SCALE }}
                            transition={tapTransition}
                          >
                            <Button
                              type="button"
                              size="sm"
                              variant="danger"
                              disabled={busy}
                              onClick={() => act(comment.id, "REJECT")}
                              className="bg-[color:var(--color-danger-bg)]"
                            >
                              {busy ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <XCircle className="h-3.5 w-3.5" />
                              )}
                              رد نظر
                            </Button>
                          </motion.div>
                        </div>
                      </div>
                    ) : null}
                  </motion.article>
                );
              })}
            </motion.div>
          )}
        </SectionCard>
      </motion.div>
    </div>
  );
}
