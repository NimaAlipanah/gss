import { Link, useLocation } from "react-router-dom";
import type { ReactNode } from "react";
import { BookOpenCheck, CircleHelp, Scale } from "lucide-react";

import { RoleSwitcher } from "@/components/shells/RoleSwitcher";
import { RouteSkeletonGate } from "@/components/skeletons";
import { MOTION_MS } from "@/components/ui/motion-presets";
import { PORTAL_NAV_ITEMS } from "@/lib/role-routing";
import { cn } from "@/lib/utils";
import { useLimsStore } from "@/store/lims-store";
import { APPLICANT_TYPE_LABELS } from "@/types";

const NAV_HOVER = "hover:bg-[rgba(255,255,255,0.06)]";
const CHROME_PILL =
  "inline-flex items-center gap-1.5 rounded-[var(--radius-control)] bg-white/10 px-3 py-1.5 text-xs text-slate-100 transition-colors hover:bg-[rgba(255,255,255,0.06)]";

export function PortalShell({ children }: { children: ReactNode }) {
  const pathname = useLocation().pathname;
  const user = useLimsStore((s) => s.currentUser);

  return (
    <div className="min-h-screen bg-[color:var(--color-background)]">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[color:var(--color-sidebar)] text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-[color:var(--color-brand)]/90">
              <Scale className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">زیرسامانه استعلامات حقوقی</p>
              <p className="truncate text-xs text-slate-300">وزارت آموزش و پرورش — درگاه مای</p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <RoleSwitcher />
            <button type="button" className={cn(CHROME_PILL, "hidden md:inline-flex")}>
              <CircleHelp className="h-3.5 w-3.5" />
              راهنما
            </button>
            <div className="flex items-center gap-2 rounded-full bg-white/10 px-2.5 py-1.5 sm:px-3">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[color:var(--color-brand)] text-[11px] font-bold">
                {user.avatar_initials}
              </span>
              <div className="hidden leading-4 sm:block">
                <p className="text-xs font-semibold">{user.full_name}</p>
                <p className="text-[10px] text-slate-300">
                  SSO فعال
                  {user.applicant_type ? ` · ${APPLICANT_TYPE_LABELS[user.applicant_type]}` : ""}
                </p>
              </div>
            </div>
          </div>
        </div>

        <nav className="border-t border-white/10 bg-black/20">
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
                      ? "bg-[color:var(--color-brand)] text-white"
                      : cn("text-slate-200", NAV_HOVER),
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
