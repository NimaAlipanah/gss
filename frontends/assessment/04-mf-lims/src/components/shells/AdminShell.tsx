import { Link, useLocation } from "react-router-dom";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { LayoutGroup, motion } from "motion/react";
import {
  ArrowLeftRight,
  BarChart3,
  Bell,
  ChevronLeft,
  ChevronRight,
  FilePen,
  FolderTree,
  Inbox,
  LayoutDashboard,
  Link2,
  Menu,
  MessagesSquare,
  Scale,
  Send,
  Settings,
  ShieldAlert,
  Users,
  X,
} from "lucide-react";

import { ShamsiMiniCalendar } from "@/components/ui/shamsi-mini-calendar";
import {
  enterTransition,
  hoverTransition,
  MOTION_MS,
  TAP_SCALE,
  tapTransition,
} from "@/components/ui/motion-presets";
import { RoleSwitcher } from "@/components/shells/RoleSwitcher";
import { SLABadge } from "@/components/primitives/SLABadge";
import { StatusBadge } from "@/components/primitives/StatusBadge";
import { RouteSkeletonGate } from "@/components/skeletons";
import { ADMIN_NAV_ITEMS, isNavItemActive } from "@/lib/role-routing";
import { toPersianDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";
import { useLimsStore } from "@/store/lims-store";
import { ROLE_LABELS } from "@/types";

const ICON_MAP = {
  "layout-dashboard": LayoutDashboard,
  inbox: Inbox,
  users: Users,
  "file-pen": FilePen,
  send: Send,
  "messages-square": MessagesSquare,
  "link-2": Link2,
  "folder-tree": FolderTree,
  "bar-chart-3": BarChart3,
  settings: Settings,
  "shield-alert": ShieldAlert,
  "arrow-left-right": ArrowLeftRight,
} as const;

const SIDEBAR_STORAGE_KEY = "lims-admin-sidebar-collapsed";

const NAV_HOVER = "hover:bg-[rgba(255,255,255,0.06)]";
const CHROME_CONTROL =
  "inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-control)] bg-white/10 text-white transition-colors duration-[var(--motion-hover)] hover:bg-[rgba(255,255,255,0.06)]";

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = useLocation().pathname;
  const user = useLimsStore((s) => s.currentUser);
  const inquiries = useLimsStore((s) => s.inquiries);
  const getBadgeCounters = useLimsStore((s) => s.getBadgeCounters);
  const badges = getBadgeCounters();
  const [alarmsOpen, setAlarmsOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
      if (saved === "1") setCollapsed(true);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? "1" : "0");
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  const navItems = useMemo(
    () => ADMIN_NAV_ITEMS.filter((item) => item.roles.includes(user.role)),
    [user.role],
  );

  const slaAlarms = useMemo(
    () =>
      inquiries.filter(
        (i) =>
          !i.is_archived &&
          ["USER_SUBMITTED", "DRAFT", "PENDING", "RETURNED"].includes(i.status) &&
          (i.sla_elapsed_hours > 40 || i.total_days_elapsed > 25),
      ),
    [inquiries],
  );

  return (
    <div
      className={cn(
        "min-h-screen bg-[color:var(--color-background)] transition-[padding] ease-out",
        collapsed ? "lg:pr-[72px]" : "lg:pr-[264px]",
      )}
      style={{ transitionDuration: `${MOTION_MS.enter}ms` }}
    >
      {mobileOpen ? (
        <button
          type="button"
          aria-label="بستن منو"
          className="fixed inset-0 z-40 bg-slate-950/45 backdrop-blur-[1px] lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}

      <aside
        className={cn(
          "fixed inset-y-0 right-0 z-50 flex w-[264px] flex-col border-l border-white/10 bg-[color:var(--color-sidebar)] text-white transition-[width] ease-out",
          collapsed ? "lg:w-[72px]" : "lg:w-[264px]",
          mobileOpen ? "translate-x-0" : "translate-x-full lg:translate-x-0",
        )}
        style={{ transitionDuration: `${MOTION_MS.enter}ms` }}
      >
        <div className={cn("border-b border-white/10 px-3 py-3", collapsed && "lg:px-2")}>
          <div className={cn("flex items-center gap-3", collapsed && "lg:justify-center")}>
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-[color:var(--color-brand)]/90">
              <Scale className="h-5 w-5" />
            </span>
            <div className={cn("min-w-0", collapsed && "lg:hidden")}>
              <p className="truncate text-sm font-semibold">درگاه سها</p>
              <p className="truncate text-xs text-slate-300">{ROLE_LABELS[user.role]}</p>
            </div>
            <button
              type="button"
              className={cn(CHROME_CONTROL, "mr-auto lg:hidden")}
              onClick={() => setMobileOpen(false)}
              aria-label="بستن سایدبار"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <nav
          className={cn(
            "flex-1 p-2.5 scrollbar-thin",
            collapsed ? "overflow-visible" : "overflow-y-auto",
          )}
        >
          <LayoutGroup id="lims-admin-nav">
            {/* Expanded / mobile: labeled list */}
            <div className={cn("space-y-1", collapsed && "lg:hidden")}>
              {navItems.map((item) => {
                const Icon = ICON_MAP[item.icon];
                const active = isNavItemActive(pathname, item);
                const badgeValue = item.badgeKey ? badges[item.badgeKey] : 0;
                return (
                  <motion.div
                    key={`${item.href}:${item.label}`}
                    whileTap={{ scale: TAP_SCALE }}
                    transition={tapTransition}
                  >
                    <Link
                      to={item.href}
                      className={cn(
                        "relative flex items-center justify-between gap-2 rounded-[var(--radius-control)] px-3 py-2.5 text-sm transition-colors",
                        active ? "text-white" : cn("text-slate-200", NAV_HOVER),
                      )}
                    >
                      {active ? (
                        <motion.span
                          layoutId="admin-nav-active-expanded"
                          className="absolute inset-0 rounded-[var(--radius-control)] bg-[color:var(--color-brand)]"
                          transition={enterTransition}
                        />
                      ) : null}
                      <span className="relative z-[1] inline-flex min-w-0 items-center gap-2">
                        <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {badgeValue > 0 ? (
                        <span className="relative z-[1] rounded-full bg-white/15 px-2 py-0.5 text-[11px] tabular-nums">
                          {toPersianDigits(badgeValue)}
                        </span>
                      ) : null}
                    </Link>
                  </motion.div>
                );
              })}
            </div>

            {/* Collapsed desktop: 72px icon rail */}
            <div
              className={cn(
                "hidden h-full flex-col items-center gap-1 pt-1",
                collapsed && "lg:flex",
              )}
            >
              {navItems.map((item) => {
                const Icon = ICON_MAP[item.icon];
                const active = isNavItemActive(pathname, item);
                const badgeValue = item.badgeKey ? badges[item.badgeKey] : 0;
                return (
                  <motion.div
                    key={`rail:${item.href}:${item.label}`}
                    whileTap={{ scale: TAP_SCALE }}
                    transition={tapTransition}
                    className="relative"
                  >
                    <Link
                      to={item.href}
                      title={item.label}
                      aria-label={item.label}
                      className={cn(
                        "relative flex h-11 w-11 items-center justify-center rounded-[var(--radius-control)] transition-colors",
                        active ? "text-white" : cn("text-slate-300", NAV_HOVER),
                      )}
                    >
                      {active ? (
                        <motion.span
                          layoutId="admin-nav-active-collapsed"
                          className="absolute inset-0 rounded-[var(--radius-control)] bg-[color:var(--color-brand)]"
                          transition={enterTransition}
                        />
                      ) : null}
                      <Icon className="relative z-[1] h-4 w-4" strokeWidth={1.75} />
                      {badgeValue > 0 ? (
                        <span className="pointer-events-none absolute -left-0.5 -top-0.5 z-20 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[color:var(--color-danger)] px-1 text-[9px] font-bold leading-none text-white tabular-nums">
                          {toPersianDigits(badgeValue)}
                        </span>
                      ) : null}
                    </Link>
                  </motion.div>
                );
              })}
            </div>
          </LayoutGroup>
        </nav>

        <div className="border-t border-white/10 p-2">
          <div className={cn("mb-2", collapsed && "lg:hidden")}>
            <ShamsiMiniCalendar compact className="border-white/10 bg-white/95" />
          </div>
          <motion.button
            type="button"
            onClick={toggleCollapsed}
            whileTap={{ scale: TAP_SCALE }}
            transition={tapTransition}
            className={cn(
              "hidden w-full items-center gap-2 rounded-[var(--radius-control)] px-3 py-2.5 text-sm text-slate-200 transition-colors lg:flex",
              NAV_HOVER,
              collapsed && "justify-center px-0",
            )}
            aria-label={collapsed ? "باز کردن سایدبار" : "جمع کردن سایدبار"}
            title={collapsed ? "باز کردن منو" : "جمع کردن منو"}
          >
            <motion.span
              animate={{ rotate: collapsed ? 180 : 0 }}
              transition={hoverTransition}
              className="inline-flex"
            >
              <ChevronRight className="h-4 w-4" />
            </motion.span>
            {!collapsed ? <span>جمع کردن منو</span> : null}
          </motion.button>
        </div>
      </aside>

      <header className="sticky top-0 z-30 border-b border-white/10 bg-[color:var(--color-sidebar)] text-white">
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              className={cn(CHROME_CONTROL, "lg:hidden")}
              onClick={() => setMobileOpen(true)}
              aria-label="باز کردن منو"
            >
              <Menu className="h-4 w-4" />
            </button>
            <motion.button
              type="button"
              className={cn(CHROME_CONTROL, "hidden lg:inline-flex")}
              onClick={toggleCollapsed}
              whileTap={{ scale: TAP_SCALE }}
              transition={tapTransition}
              aria-label={collapsed ? "باز کردن سایدبار" : "جمع کردن سایدبار"}
              title={collapsed ? "باز کردن منو" : "جمع کردن منو"}
            >
              {collapsed ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </motion.button>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">سامانه جامع استعلامات حقوقی</p>
              <p className="truncate text-xs text-slate-300">وزارت آموزش و پرورش — فضای کاری ستادی</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <RoleSwitcher />
            <div className="relative">
              <button
                type="button"
                onClick={() => setAlarmsOpen((v) => !v)}
                className={cn(CHROME_CONTROL, "relative")}
                aria-label="هشدارهای SLA"
              >
                <Bell className="h-4 w-4" />
                {badges.slaAlarms > 0 ? (
                  <span className="absolute -left-1 -top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[color:var(--color-danger)] px-1 text-[10px] font-bold tabular-nums">
                    {toPersianDigits(badges.slaAlarms)}
                  </span>
                ) : null}
              </button>

              {alarmsOpen ? (
                <div className="absolute left-0 top-12 z-50 w-80 rounded-[var(--radius-card)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-3 text-[color:var(--color-foreground)] shadow-[var(--elevation-card-shadow-hover)]">
                  <p className="mb-2 text-sm font-semibold">هشدارهای SLA</p>
                  <div className="max-h-72 space-y-2 overflow-y-auto scrollbar-thin">
                    {slaAlarms.length === 0 ? (
                      <p className="text-xs text-[color:var(--color-muted)]">مورد بحرانی فعالی وجود ندارد.</p>
                    ) : (
                      slaAlarms.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-[var(--radius-control)] border border-[color:var(--color-border)] p-2.5"
                        >
                          <div className="mb-1 flex items-center justify-between gap-2">
                            <p className="text-xs font-semibold">{item.tracking_code}</p>
                            <StatusBadge status={item.status} showCode={false} />
                          </div>
                          <p className="mb-2 line-clamp-1 text-xs text-[color:var(--color-muted)]">
                            {item.title}
                          </p>
                          <SLABadge
                            slaElapsedHours={item.sla_elapsed_hours}
                            totalDaysElapsed={item.total_days_elapsed}
                            mode={item.status === "PENDING" ? "manager" : "expert"}
                          />
                        </div>
                      ))
                    )}
                  </div>
                </div>
              ) : null}
            </div>

            <div className="flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[color:var(--color-brand)] text-[11px] font-bold">
                {user.avatar_initials}
              </span>
              <div className="hidden leading-4 sm:block">
                <p className="text-xs font-semibold">{user.full_name}</p>
                <p className="text-[10px] text-slate-300">
                  HRM/SSO · {user.hrm.personnel_code ?? "—"} · {user.province}
                </p>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="px-4 py-6 lg:px-6">
        <RouteSkeletonGate>{children}</RouteSkeletonGate>
      </main>
    </div>
  );
}
