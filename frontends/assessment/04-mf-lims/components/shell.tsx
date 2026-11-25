"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { formatJalali, toEnDigits } from "@lims/shared";
import { clearSession, getToken } from "@/lib/api";
import { logoutSession } from "@/lib/logoutSession";
import { env } from "@/src/env";
import { useAuth } from "./auth";
import { Icon, type IconName } from "./icon";
import { NotificationBell } from "./notification-bell";
import { RoleSwitcher } from "./role-switcher";
import { Dock, DockIcon, DockItem, DockLabel } from "@/components/ui/dock";
import { Emblem } from "@/components/ui";

type NavLeaf = { href: string; label: string; icon: IconName };
type NavItem = NavLeaf & { children?: NavLeaf[] };

const LINKS: Record<string, NavItem[]> = {
  CULTURAL: [
    { href: "/dashboard", icon: "home", label: "پیشخوان" },
    { href: "/bank", icon: "book", label: "بانک پرسش‌ها" },
    { href: "/inquiries/new", icon: "form", label: "ثبت استعلام" },
    { href: "/my/inquiries", icon: "folder", label: "استعلام‌های من" },
    { href: "/notifications", icon: "bell", label: "اعلان‌ها" },
  ],
  LEGAL_EXPERT: [
    { href: "/dashboard", icon: "home", label: "پیشخوان" },
    {
      href: "/expert/inbox",
      icon: "inbox",
      label: "کارتابل",
      children: [
        { href: "/expert/inbox", icon: "inbox", label: "وارده" },
        { href: "/expert/outbox", icon: "send", label: "صادره" },
      ],
    },
    { href: "/expert/inquiries/new", icon: "form", label: "فرم ثبت F01" },
    { href: "/expert/comments", icon: "comment", label: "نظرات کاربران" },
    { href: "/expert/categories", icon: "folder", label: "دسته‌بندی" },
    { href: "/bank", icon: "book", label: "بانک پرسش‌ها" },
    { href: "/reports", icon: "chart", label: "گزارش‌ها" },
    { href: "/admin/pargar", icon: "send", label: "پیام‌های پرگار" },
    { href: "/notifications", icon: "bell", label: "اعلان‌ها" },
  ],
  DIRECTOR_GENERAL: [
    { href: "/dashboard", icon: "home", label: "پیشخوان" },
    { href: "/manager/inbox", icon: "check", label: "کارتابل تأیید" },
    { href: "/manager/comments", icon: "comment", label: "نظرات ارجاعی" },
    { href: "/reports", icon: "chart", label: "گزارش‌ها" },
    { href: "/notifications", icon: "bell", label: "اعلان‌ها" },
  ],
  ADMIN: [
    { href: "/dashboard", icon: "home", label: "پیشخوان" },
    { href: "/admin/users", icon: "users", label: "مدیریت نقش کاربران" },
    { href: "/admin/settings", icon: "settings", label: "تنظیمات سامانه" },
    { href: "/admin/audit", icon: "shield", label: "ممیزی" },
    { href: "/admin/pargar", icon: "send", label: "پرگار" },
    { href: "/admin/health", icon: "pulse", label: "سلامت و خطاها" },
    { href: "/notifications", icon: "bell", label: "اعلان‌ها" },
  ],
  AUDITOR: [
    { href: "/dashboard", icon: "home", label: "پیشخوان" },
    { href: "/admin/audit", icon: "shield", label: "ممیزی" },
    { href: "/reports", icon: "chart", label: "گزارش‌های آماری" },
  ],
};

const SIDE_COLLAPSE_KEY = "lims-side-collapsed";

function isKartablPath(path: string) {
  return (
    path.startsWith("/expert/inbox")
    || path.startsWith("/expert/outbox")
    || (path.startsWith("/expert/inquiries/") && path !== "/expert/inquiries/new")
  );
}

function flattenDockLinks(links: NavItem[]): NavLeaf[] {
  return links.map((item) =>
    item.children?.length
      ? { href: item.href, icon: item.icon, label: item.label }
      : { href: item.href, icon: item.icon, label: item.label },
  );
}

export function Shell({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [kartablOpen, setKartablOpen] = useState(false);
  const [q, setQ] = useState("");
  const role = user?.role === "STUDENT" ? "CULTURAL" : user?.role || "CULTURAL";
  const links = LINKS[role] ?? LINKS.CULTURAL;
  const dockLinks = useMemo(() => flattenDockLinks(links), [links]);
  const isApplicantNav = role === "CULTURAL";
  const hideTopSearch = isApplicantNav && (path === "/dashboard" || path === "/");

  useEffect(() => {
    if (isKartablPath(path)) setKartablOpen(true);
  }, [path]);

  useEffect(() => {
    try {
      if (localStorage.getItem(SIDE_COLLAPSE_KEY) === "1") setCollapsed(true);
    } catch { /* ignore */ }
  }, []);

  function setCollapsedPersist(next: boolean) {
    setCollapsed(next);
    try { localStorage.setItem(SIDE_COLLAPSE_KEY, next ? "1" : "0"); } catch { /* ignore */ }
  }

  function signOut() {
    void logoutSession({
      getToken,
      clearSession,
      ssoLogoutUrl: env.AUTH_LOGOUT_URL,
      localLogoutUrl: "/api/auth/logout",
    }).finally(() => {
      logout();
      router.replace("/");
    });
  }

  const activeHref = path.startsWith("/expert/inquiries/") && path !== "/expert/inquiries/new"
    ? "/expert/inbox"
    : path.startsWith("/manager/inquiries/") ? "/manager/inbox" : path;

  function runSearch(event: React.FormEvent) {
    event.preventDefault();
    const text = toEnDigits(q).trim();
    if (!text) {
      router.push("/bank");
      return;
    }
    const tracking = text.replace(/\s+/g, "").toUpperCase();
    const digits = tracking.replace(/\D/g, "");
    if (/^INQ-[\d-]+$/i.test(tracking) || digits.length >= 6) {
      router.push(`/track?code=${encodeURIComponent(/^INQ-/i.test(tracking) ? tracking : text)}`);
      setOpen(false);
      return;
    }
    router.push(`/bank?q=${encodeURIComponent(text)}`);
    setOpen(false);
  }

  function linkActive(href: string) {
    if (href === "/expert/inbox") return isKartablPath(path);
    return activeHref === href || activeHref.startsWith(href + "/");
  }

  return (
    <>
      <div className="demo-strip" role="note">
        <span>جمهوری اسلامی ایران · وزارت آموزش و پرورش</span>
        <span className="tabular">{formatJalali(new Date(), true)} · محیط نمایشی</span>
      </div>
      <header className="topbar">
        <div className="topbar-brand">
          <Emblem />
          <div>
            <h1>سامانه استعلامات حقوقی</h1>
            <p>معاونت حقوقی و امور مجلس · اداره کل حقوقی</p>
          </div>
        </div>
        {hideTopSearch ? (
          <div className="topbar-search-spacer no-print" aria-hidden />
        ) : (
          <form className="topbar-search no-print" onSubmit={runSearch} role="search">
            <span className="topbar-search-icon" aria-hidden><Icon name="search" /></span>
            <input
              aria-label="جستجو در بانک یا کد رهگیری"
              placeholder="جستجو یا کد رهگیری…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </form>
        )}
        <div className="mast-actions">
          <button className="btn icon-ctrl secondary menu-btn" type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls="side-nav" aria-label={open ? "بستن منو" : "فهرست"}>
            <Icon name={open ? "close" : "menu"} />
          </button>
          {user ? (
            <>
              <NotificationBell />
              <RoleSwitcher />
              <button className="btn exit-btn danger-outline" type="button" onClick={signOut}>
                <Icon name="exit" /> خروج
              </button>
            </>
          ) : null}
        </div>
      </header>
      <div className={`shell${collapsed ? " side-collapsed" : ""}`}>
        <nav
          id="side-nav"
          className={`side${open ? " open" : ""}${collapsed ? " collapsed" : ""}`}
          aria-label="ناوبری اصلی"
          data-collapsed={collapsed ? "true" : "false"}
        >
          <button
            type="button"
            className="side-toggle"
            aria-pressed={collapsed}
            aria-label={collapsed ? "باز کردن نوار کناری" : "جمع کردن نوار کناری"}
            title={collapsed ? "باز کردن" : "جمع کردن"}
            onClick={() => setCollapsedPersist(!collapsed)}
          >
            <span className="side-toggle-bar" aria-hidden />
            <span className="nav-label">{collapsed ? "باز کردن منو" : "جمع کردن منو"}</span>
          </button>

          {collapsed && !open ? (
            <Dock
              orientation="vertical"
              className="side-dock"
              panelWidth={58}
              magnification={66}
              distance={110}
            >
              {dockLinks.map((item) => {
                const active = linkActive(item.href);
                return (
                  <DockItem
                    key={item.href}
                    className={active ? "lims-dock-item-active" : undefined}
                  >
                    <DockLabel>{item.label}</DockLabel>
                    <DockIcon>
                      <Link
                        href={item.href}
                        className="lims-dock-link"
                        aria-current={active ? "page" : undefined}
                        aria-label={item.label}
                        onClick={() => setOpen(false)}
                      >
                        <Icon name={item.icon} />
                      </Link>
                    </DockIcon>
                  </DockItem>
                );
              })}
            </Dock>
          ) : (
            links.map((item) => {
              if (item.children?.length) {
                const groupActive = isKartablPath(path);
                return (
                  <div key={item.label} className={`nav-group${groupActive || kartablOpen ? " open" : ""}`}>
                    <button
                      type="button"
                      className="linkish nav-parent"
                      aria-expanded={kartablOpen || groupActive}
                      onClick={() => setKartablOpen((v) => !v)}
                    >
                      <Icon name={item.icon} />
                      <span className="nav-label">{item.label}</span>
                      <span className="nav-caret" aria-hidden><Icon name="arrow" /></span>
                    </button>
                    {(kartablOpen || groupActive) ? (
                      <div className="nav-children">
                        {item.children.map((child) => {
                          const childActive = activeHref === child.href || activeHref.startsWith(child.href + "/");
                          return (
                            <Link
                              key={child.href}
                              href={child.href}
                              className={childActive ? "active" : ""}
                              aria-current={childActive ? "page" : undefined}
                              onClick={() => setOpen(false)}
                            >
                              <Icon name={child.icon} />
                              <span className="nav-label">{child.label}</span>
                            </Link>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>
                );
              }
              const active = activeHref === item.href || activeHref.startsWith(item.href + "/");
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={active ? "active" : ""}
                  aria-current={active ? "page" : undefined}
                  onClick={() => setOpen(false)}
                >
                  <Icon name={item.icon} />
                  <span className="nav-label">{item.label}</span>
                </Link>
              );
            })
          )}
        </nav>
        <main className="main" id="main">
          <div className="page-content" key={path}>{children}</div>
        </main>
      </div>
    </>
  );
}
