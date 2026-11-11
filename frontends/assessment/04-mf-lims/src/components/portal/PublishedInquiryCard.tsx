import { Link } from "react-router-dom";
import { CalendarDays, Eye } from "lucide-react";

import { CategoryPill } from "@/components/portal/CategoryPill";
import { toPersianDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";
import type { Inquiry } from "@/types";

interface PublishedInquiryCardProps {
  inquiry: Inquiry;
  className?: string;
  /** حالت ستادی: بدون لینک به پورتال کاربر نهایی */
  staffMode?: boolean;
}

/** کارت نتیجه پایگاه دانش — props عمومی پایدار برای U1/U2 */
export function PublishedInquiryCard({
  inquiry,
  className,
  staffMode = false,
}: PublishedInquiryCardProps) {
  const answer = inquiry.answers[inquiry.answers.length - 1];

  const body = (
    <>
      <CategoryPill slug={inquiry.category_slug} label={inquiry.category_title} />

      <h3 className="mt-3 line-clamp-2 text-sm font-bold leading-6 text-[color:var(--color-foreground)] transition-colors duration-[var(--motion-hover)] group-hover:text-[color:var(--color-brand)]">
        {inquiry.title}
      </h3>

      <p className="mt-2 line-clamp-2 flex-1 text-sm leading-6 text-[color:var(--color-muted)]">
        {answer?.response_text ?? inquiry.question_text}
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-[color:var(--color-border)] pt-3 text-[11px] text-[color:var(--color-muted)]">
        <span className="inline-flex items-center gap-1 tabular-nums">
          <CalendarDays className="h-3.5 w-3.5 shrink-0 text-[color:var(--color-brand)]/70" />
          {toPersianDigits(inquiry.published_at_jalali ?? inquiry.updated_at_jalali)}
        </span>
        <span className="inline-flex items-center gap-1 tabular-nums">
          <Eye className="h-3.5 w-3.5 shrink-0 text-[color:var(--color-brand)]/70" />
          {toPersianDigits(inquiry.view_count)} بازدید
        </span>
      </div>
    </>
  );

  const surfaceClass = cn(
    "group lims-surface flex h-full min-h-0 min-w-0 flex-col overflow-hidden p-4 transition-[border-color,box-shadow,transform] duration-[var(--motion-hover)]",
    !staffMode &&
      "hover:border-[color:var(--color-brand)]/30 hover:shadow-[var(--elevation-card-shadow-hover)] active:scale-[0.995]",
    className,
  );

  if (staffMode) {
    return <article className={surfaceClass}>{body}</article>;
  }

  return (
    <Link to={`/portal/inquiry/${inquiry.id}`} className={surfaceClass}>
      {body}
    </Link>
  );
}
