import { Link, useLocation } from "react-router-dom";
import type { ReactNode } from "react";
import { BookOpenCheck, CircleHelp, Scale } from "lucide-react";

import { RoleSwitcher } from "@/components/shells/RoleSwitcher";
import { RouteSkeletonGate } from "@/components/skeletons";
import { ChromeClock } from "@/components/ui/chrome-clock";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { MOTION_MS } from "@/components/ui/motion-presets";
import { PORTAL_NAV_ITEMS } from "@/lib/role-routing";
import { cn } from "@/lib/utils";
import { useLimsStore } from "@/store/lims-store";
import { APPLICANT_TYPE_LABELS } from "@/types";

const NAV_IDLE =
  "text-[color:var(--color-muted)] hover:bg-[color:var(--color-brand-soft)] hover:text-[color:var(--color-brand)]";
const CHROME_PILL =
  "inline-flex items-center gap-1.5 rounded-[var(--radius-control)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 py-1.5 text-xs text-[color:var(--color-muted)] transition-colors hover:border-[color:var(--color-brand)]/30 hover:text-[color:var(--color-brand)]";

export function PortalShell({ children }: { children: ReactNode }) {
  const pathname = useLocation().pathname;
  const user = useLimsStore((s) => s.currentUser);

  return (
    <div className="min-h-screen bg-[color:var(--color-background)]">
      <header className="lims-frosted-topbar sticky top-0 z-40 text-[color:var(--color-foreground)]">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-[color:var(--color-brand)] text-[color:var(--color-brand-foreground)] shadow-[0_4px_12px_rgb(29_79_145_/_0.28)]">
              <Scale className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">زیرسامانه استعلامات حقوقی</p>
              <p className="truncate text-xs text-[color:var(--color-muted)]">
                وزارت آموزش و پرورش — درگاه مای
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <ChromeClock className="hidden lg:flex" />
            <ThemeToggle size="sm" />
            <RoleSwitcher />
            <button type="button" className={cn(CHROME_PILL, "hidden md:inline-flex")}>
              <CircleHelp className="h-3.5 w-3.5" />
              راهنما
            </button>
            <div className="flex items-center gap-2 rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-2.5 py-1.5 shadow-[var(--elevation-card-shadow)] sm:px-3">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[color:var(--color-brand)] text-[11px] font-bold text-[color:var(--color-brand-foreground)]">
                {user.avatar_initials}
              </span>
              <div className="hidden leading-4 sm:block">
                <p className="text-xs font-semibold">{user.full_name}</p>
                <p className="text-[10px] text-[color:var(--color-muted)]">
                  SSO فعال
                  {user.applicant_type ? ` · ${APPLICANT_TYPE_LABELS[user.applicant_type]}` : ""}
                </p>
              </div>
            </div>
          </div>
        </div>

        <nav className="border-t border-[color:var(--color-border)] bg-[color:var(--color-surface)]/80 backdrop-blur-sm">
          <div className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 py-2 scrollbar-thin">
            {PORTAL_NAV_ITEMS.map((item) => {
              const active =
                item.href === "/portal"
                  ? pathname === "/portal" || pathname.startsWith("/portal/inquiry")
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  to={item.href}
                  className={cn(
                    "inline-flex items-center gap-2 whitespace-nowrap rounded-[var(--radius-control)] px-3 py-2 text-sm transition-colors",
                    active
                      ? "lims-nav-active-pill text-[color:var(--color-brand-foreground)]"
                      : NAV_IDLE,
                  )}
                  style={{ transitionDuration: `${MOTION_MS.hover}ms` }}
                >
                  {item.href === "/portal" ? <BookOpenCheck className="h-4 w-4" /> : null}
                  {item.label}
                </Link>
              );
            })}
          </div>
        </nav>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6">
        <RouteSkeletonGate>{children}</RouteSkeletonGate>
      </main>
    </div>
  );
}
