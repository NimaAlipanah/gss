import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

import { applyTheme, readStoredTheme, type LimsTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

type ThemeToggleProps = {
  className?: string;
  /** Compact icon button for frosted topbars */
  size?: "sm" | "md";
};

/**
 * Day/night toggle — localStorage only. No business side-effects.
 */
export function ThemeToggle({ className, size = "md" }: ThemeToggleProps) {
  const [theme, setTheme] = useState<LimsTheme>("light");

  useEffect(() => {
    const current = readStoredTheme();
    applyTheme(current);
    setTheme(current);
  }, []);

  const dim = size === "sm" ? "h-8 w-8" : "h-9 w-9";
  const icon = size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4";

  return (
    <button
      type="button"
      className={cn(
        "inline-flex items-center justify-center rounded-[var(--radius-control)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-[color:var(--color-muted)] transition-colors duration-[var(--motion-hover)] hover:border-[color:var(--color-brand)]/30 hover:text-[color:var(--color-brand)]",
        dim,
        className,
      )}
      aria-label={theme === "dark" ? "حالت روز" : "حالت شب"}
      title={theme === "dark" ? "حالت روز" : "حالت شب"}
      onClick={() => {
        const next: LimsTheme = theme === "dark" ? "light" : "dark";
        applyTheme(next);
        setTheme(next);
      }}
    >
      {theme === "dark" ? (
        <Sun className={icon} strokeWidth={1.75} aria-hidden />
      ) : (
        <Moon className={icon} strokeWidth={1.75} aria-hidden />
      )}
    </button>
  );
}
