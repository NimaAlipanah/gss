import { cn } from "@/lib/utils";
import { CATEGORY_PILL_CLASS } from "@/lib/category-style";
import type { LegalCategorySlug } from "@/types";

interface CategoryPillProps {
  slug: LegalCategorySlug | "all";
  label: string;
  active?: boolean;
  onClick?: () => void;
  className?: string;
}

/** برچسب دسته — رنگ معنایی محدود؛ props عمومی پایدار */
export function CategoryPill({ slug, label, active, onClick, className }: CategoryPillProps) {
  const tone =
    slug === "all"
      ? "border-[color:var(--color-border)] bg-[color:var(--color-background)] text-[color:var(--color-muted)]"
      : CATEGORY_PILL_CLASS[slug];

  const base =
    "inline-flex max-w-full items-center whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-medium leading-4 transition-colors duration-[var(--motion-hover)]";

  if (!onClick) {
    return (
      <span className={cn(base, "truncate", tone, className)} title={label}>
        {label}
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        base,
        "px-3 py-1.5 text-xs",
        active
          ? "border-transparent lims-nav-active-pill text-[color:var(--color-brand-foreground)] shadow-[var(--elevation-card-shadow)]"
          : cn(tone, "hover:border-[color:var(--color-brand)]/25 hover:bg-[color:var(--color-brand-soft)]"),
        className,
      )}
      title={label}
    >
      <span className="truncate">{label}</span>
    </button>
  );
}
