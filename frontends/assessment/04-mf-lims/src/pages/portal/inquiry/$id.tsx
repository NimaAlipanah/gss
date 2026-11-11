import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowRight,
  CalendarDays,
  Download,
  Eye,
  FileText,
  MessageSquarePlus,
  Scale,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";

import { CategoryPill } from "@/components/portal/CategoryPill";
import { CharacterCounterTextarea, SectionCard, StatusBadge } from "@/components/primitives";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  TAP_SCALE,
  enterFadeUpVariants,
  enterTransition,
  hoverTransition,
  staggerContainer,
  tapTransition,
} from "@/components/ui/motion-presets";
import { toPersianDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";
import { useLimsStore } from "@/store/lims-store";
import type { CommentType } from "@/types";

const COMMENT_TYPES: { value: CommentType; label: string }[] = [
  { value: "GENERAL", label: "نظر عادی" },
  { value: "FOLLOW_UP", label: "سوال تکمیلی" },
  { value: "ERROR_REPORT", label: "گزارش اشتباه" },
];

export default function PortalInquiryDetailPage() {
  const reduceMotion = useReducedMotion();
  const params = useParams<{ id: string }>();
  const inquiryId = params.id;

  const inquiries = useLimsStore((s) => s.inquiries);
  const incrementViewCount = useLimsStore((s) => s.incrementViewCount);
  const rateInquiry = useLimsStore((s) => s.rateInquiry);
  const ratedInquiryIds = useLimsStore((s) => s.ratedInquiryIds);
  const currentUser = useLimsStore((s) => s.currentUser);
  const getApprovedComments = useLimsStore((s) => s.getApprovedComments);
  const submitComment = useLimsStore((s) => s.submitComment);
  const getRecentCommentCount = useLimsStore((s) => s.getRecentCommentCount);

  const inquiry = useMemo(() => {
    const found = inquiries.find((item) => item.id === inquiryId);
    // PRD: public knowledge base shows only published FAQ
    if (!found || found.status !== "PUBLISHED" || found.is_archived) return undefined;
    return found;
  }, [inquiries, inquiryId]);

  const [ratingMessage, setRatingMessage] = useState<string | null>(null);
  const [commentType, setCommentType] = useState<CommentType>("GENERAL");
  const [commentText, setCommentText] = useState("");
  const [commentMessage, setCommentMessage] = useState<string | null>(null);
  const [commentError, setCommentError] = useState<string | null>(null);

  useEffect(() => {
    if (inquiryId) incrementViewCount(inquiryId);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- count once per navigation
  }, [inquiryId]);

  if (!inquiry) {
    return (
      <div className="rounded-[var(--radius-card)] border border-border bg-surface px-6 py-12 text-center shadow-[var(--elevation-card-shadow)]">
        <p className="text-sm font-medium text-foreground">استعلام مورد نظر یافت نشد.</p>
        <p className="mt-1 text-xs text-muted">
          ممکن است منتشر نشده باشد، بایگانی شده باشد، یا دسترسی عمومی نداشته باشید.
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/portal"
            className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-control)] bg-[color:var(--color-action)] px-3 text-sm font-medium text-[color:var(--color-brand-foreground)] hover:bg-[color:var(--color-brand-hover)]"
          >
            بازگشت به پایگاه دانش
          </Link>
          <Link to="/portal/search" className="text-sm text-brand hover:underline">
            جستجوی پیشرفته
          </Link>
        </div>
      </div>
    );
  }

  const answer = inquiry.answers[inquiry.answers.length - 1];
  const approvedComments = getApprovedComments(inquiry.id);
  const ratingKey = `${currentUser.id}:${inquiry.id}`;
  const myVote = ratedInquiryIds[ratingKey];
  const recentComments = getRecentCommentCount();

  const onRate = (vote: "up" | "down") => {
    const result = rateInquiry(inquiry.id, vote);
    setRatingMessage(result.message);
  };

  const onSubmitComment = () => {
    setCommentError(null);
    setCommentMessage(null);
    const result = submitComment({
      inquiry_id: inquiry.id,
      type: commentType,
      text: commentText,
    });
    if (!result.ok) {
      setCommentError(result.message);
      return;
    }
    setCommentMessage(result.message);
    setCommentText("");
  };

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <motion.nav
        className="flex flex-wrap items-center gap-2 text-xs text-muted"
        variants={enterFadeUpVariants}
        initial={reduceMotion ? false : "hidden"}
        animate="show"
        transition={enterTransition}
      >
        <Link to="/portal" className="inline-flex items-center gap-1 hover:text-brand">
          <ArrowRight className="h-3.5 w-3.5" />
          پایگاه دانش
        </Link>
        <span>/</span>
        <Link to="/portal/search" className="hover:text-brand">
          جستجو
        </Link>
        <span>/</span>
        <span className="text-foreground">{toPersianDigits(inquiry.tracking_code)}</span>
      </motion.nav>

      <motion.header
        variants={enterFadeUpVariants}
        initial={reduceMotion ? false : "hidden"}
        animate="show"
        transition={enterTransition}
        className="space-y-2.5 rounded-[var(--radius-card)] border border-border bg-surface p-4 shadow-[var(--elevation-card-shadow)] sm:p-5"
      >
        <div className="flex flex-wrap items-center gap-2">
          <CategoryPill slug={inquiry.category_slug} label={inquiry.category_title} />
          <StatusBadge status={inquiry.status} showCode={false} />
          {inquiry.is_digitally_signed ? (
            <Badge tone="safe">
              <Scale className="h-3.5 w-3.5" />
              دارای امضای دیجیتال مدیرکل
            </Badge>
          ) : null}
        </div>
        <h1 className="text-xl font-bold leading-7 text-foreground sm:text-2xl sm:leading-8">
          {inquiry.title}
        </h1>
        <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted">
          <span className="inline-flex items-center gap-1">
            <CalendarDays className="h-3.5 w-3.5" />
            انتشار: {toPersianDigits(inquiry.published_at_jalali ?? "—")}
          </span>
          <span className="inline-flex items-center gap-1">
            <Eye className="h-3.5 w-3.5" />
            {toPersianDigits(inquiry.view_count)} بازدید
          </span>
          <span>کد: {toPersianDigits(inquiry.tracking_code)}</span>
        </div>
      </motion.header>

      <motion.div
        className="space-y-4"
        variants={staggerContainer}
        initial={reduceMotion ? false : "hidden"}
        animate="show"
      >
        <motion.div variants={enterFadeUpVariants}>
          <SectionCard title="متن سوال متقاضی">
            <p className="text-sm leading-7 text-foreground">{inquiry.question_text}</p>
          </SectionCard>
        </motion.div>

        <motion.div variants={enterFadeUpVariants}>
          <SectionCard title="پاسخ تخصصی رسمی" description="تأییدشده توسط اداره کل حقوقی">
            <div className="rounded-[var(--radius-card)] border border-[color:var(--color-info)]/30 bg-[color:var(--color-info-bg)] p-3.5 text-sm leading-7 text-[color:var(--color-foreground)]">
              {answer?.response_text ?? "پاسخ رسمی هنوز منتشر نشده است."}
            </div>
            {answer?.legal_references ? (
              <div className="mt-3 rounded-[var(--radius-card)] border border-border bg-surface-2 p-3.5">
                <p className="mb-1 text-xs font-semibold text-muted">مراجع قانونی</p>
                <p className="text-sm leading-6 text-foreground">{answer.legal_references}</p>
              </div>
            ) : null}
          </SectionCard>
        </motion.div>

        {inquiry.attachments.length > 0 ? (
          <motion.div variants={enterFadeUpVariants}>
            <SectionCard title="پیوست‌ها">
              <div className="grid gap-2 sm:grid-cols-2">
                {inquiry.attachments.map((file) => (
                  <div
                    key={file.id}
                    className="flex items-center justify-between gap-3 rounded-[var(--radius-card)] border border-border bg-surface-2/80 px-3 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-control)] bg-surface text-brand">
                        <FileText className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{file.file_name}</p>
                        <p className="text-xs text-muted">
                          {toPersianDigits(file.size_kb)} کیلوبایت
                        </p>
                      </div>
                    </div>
                    <motion.div
                      whileTap={reduceMotion ? undefined : { scale: TAP_SCALE }}
                      transition={tapTransition}
                    >
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          window.alert("دانلود آزمایشی — فایل واقعی در فازهای بعدی متصل می‌شود.")
                        }
                      >
                        <Download className="h-3.5 w-3.5" />
                        دانلود
                      </Button>
                    </motion.div>
                  </div>
                ))}
              </div>
            </SectionCard>
          </motion.div>
        ) : null}

        <motion.div variants={enterFadeUpVariants}>
          <SectionCard title="آیا این پاسخ برای شما مفید بود؟">
            <div className="flex flex-wrap items-center gap-2">
              <motion.div
                whileTap={reduceMotion || myVote ? undefined : { scale: TAP_SCALE }}
                transition={tapTransition}
              >
                <Button
                  type="button"
                  variant={myVote === "up" ? "success" : "secondary"}
                  onClick={() => onRate("up")}
                  disabled={Boolean(myVote)}
                >
                  <ThumbsUp className="h-4 w-4" />
                  مفید بود ({toPersianDigits(inquiry.useful_count)})
                </Button>
              </motion.div>
              <motion.div
                whileTap={reduceMotion || myVote ? undefined : { scale: TAP_SCALE }}
                transition={tapTransition}
              >
                <Button
                  type="button"
                  variant={myVote === "down" ? "danger" : "secondary"}
                  onClick={() => onRate("down")}
                  disabled={Boolean(myVote)}
                >
                  <ThumbsDown className="h-4 w-4" />
                  مفید نبود ({toPersianDigits(inquiry.not_useful_count)})
                </Button>
              </motion.div>
            </div>
            {ratingMessage ? <p className="mt-2.5 text-sm text-muted">{ratingMessage}</p> : null}
          </SectionCard>
        </motion.div>

        <motion.div variants={enterFadeUpVariants}>
          <SectionCard
            title="نظرات کاربران"
            icon={MessageSquarePlus}
            description="نظرات پس از تأیید کارشناس به‌صورت ناشناس نمایش داده می‌شوند"
          >
            <div className="mb-4 space-y-2">
              {approvedComments.length === 0 ? (
                <p className="rounded-[var(--radius-card)] border border-dashed border-border px-4 py-5 text-center text-sm text-muted">
                  هنوز نظر تأییدشده‌ای برای این استعلام ثبت نشده است.
                </p>
              ) : (
                approvedComments.map((comment) => (
                  <motion.article
                    key={comment.id}
                    whileHover={reduceMotion ? undefined : { y: -1 }}
                    transition={hoverTransition}
                    className={cn(
                      "rounded-[var(--radius-card)] border border-border bg-surface-2/70 p-3",
                      "shadow-[var(--elevation-card-shadow)] transition-[box-shadow] duration-[var(--motion-hover)]",
                      "[@media(hover:hover)_and_(pointer:fine)]:hover:shadow-[var(--elevation-card-shadow-hover)]",
                    )}
                  >
                    <div className="mb-1 flex items-center justify-between gap-2 text-xs text-muted">
                      <span>{comment.author_display}</span>
                      <span>{toPersianDigits(comment.created_at_jalali)}</span>
                    </div>
                    <p className="text-sm leading-6 text-foreground">{comment.text}</p>
                  </motion.article>
                ))
              )}
            </div>

            <div className="space-y-2.5 rounded-[var(--radius-card)] border border-brand/20 bg-brand-soft/30 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-foreground">ثبت نظر جدید</p>
                <Badge tone="draft" className="text-[10px]">
                  CTA نظر
                </Badge>
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium">نوع نظر</label>
                <select
                  className="h-10 w-full rounded-[var(--radius-control)] border border-[color:var(--color-border)] bg-[color:var(--color-background)] px-3 text-sm text-[color:var(--color-foreground)]"
                  value={commentType}
                  onChange={(event) => setCommentType(event.target.value as CommentType)}
                >
                  {COMMENT_TYPES.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>
              <CharacterCounterTextarea
                label="متن نظر"
                value={commentText}
                onChange={setCommentText}
                maxLength={1000}
                placeholder="نظر، سوال تکمیلی یا گزارش اشتباه خود را بنویسید..."
              />
              <p className="text-xs text-muted">
                امروز {toPersianDigits(recentComments)} از {toPersianDigits(3)} نظر مجاز در ۲۴ ساعت
                ثبت شده است.
              </p>
              {commentError ? (
                <p className="text-sm text-status-danger-fg">{commentError}</p>
              ) : null}
              {commentMessage ? (
                <p className="text-sm text-status-safe-fg">{commentMessage}</p>
              ) : null}
              <div className="flex justify-end">
                <motion.div
                  whileTap={reduceMotion ? undefined : { scale: TAP_SCALE }}
                  transition={tapTransition}
                >
                  <Button type="button" onClick={onSubmitComment}>
                    <MessageSquarePlus className="h-4 w-4" />
                    ارسال نظر
                  </Button>
                </motion.div>
              </div>
            </div>
          </SectionCard>
        </motion.div>
      </motion.div>
    </div>
  );
}
