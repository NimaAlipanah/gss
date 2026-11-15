"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { formatJalali } from "@lims/shared";
import { getToken } from "@/lib/api";
import { ROLE_FA, useAuth } from "./auth";
import { Icon, type IconName } from "./icon";
import { Emblem } from "./ui";

const LINKS: Record<string, { href: string; label: string; icon: IconName }[]> = {
  TEACHER: [
    { href: "/dashboard", icon: "home", label: "پیشخوان" },
    { href: "/bank", icon: "book", label: "بانک پرسش‌ها" },
    { href: "/inquiries/new", icon: "form", label: "ثبت استعلام" },
    { href: "/my/inquiries", icon: "folder", label: "استعلام‌های من" },
    { href: "/track", icon: "search", label: "پیگیری با کد" },
    { href: "/notifications", icon: "bell", label: "اعلان‌ها" },
  ],
  LEGAL_EXPERT: [
    { href: "/dashboard", icon: "home", label: "پیشخوان" },
    { href: "/expert/inbox", icon: "inbox", label: "کارتابل وارده" },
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
    { href: "/admin/users", icon: "users", label: "کاربران و نقش‌ها" },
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

export function Shell({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const role = user?.role === "STUDENT" || user?.role === "PUBLIC" ? "TEACHER" : user?.role || "TEACHER";
  const links = LINKS[role] ?? LINKS.TEACHER;

  function signOut() {
    const token = getToken();
    if (token) {
      void fetch("/api/auth/logout", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        keepalive: true,
      }).catch(() => {});
    }
    logout();
    router.replace("/");
  }

  const activeHref = path.startsWith("/expert/inquiries/") && path !== "/expert/inquiries/new"
    ? "/expert/inbox"
    : path.startsWith("/manager/inquiries/") ? "/manager/inbox" : path;

  return (
    <>
      <div className="topbar">
        <span>جمهوری اسلامی ایران · وزارت آموزش و پرورش</span>
        <span>{formatJalali(new Date(), true)} · محیط نمایشی</span>
      </div>
      <header className="mast">
        <div className="brand">
          <Emblem />
          <div>
            <h1>سامانه استعلامات حقوقی</h1>
            <p className="subtitle">معاونت حقوقی و امور مجلس · اداره کل حقوقی</p>
          </div>
        </div>
        <div className="mast-actions">
          <button className="btn small secondary menu-btn" type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls="side-nav">
            <Icon name={open ? "close" : "menu"} /> {open ? "بستن منو" : "فهرست"}
          </button>
          {user ? (
            <>
              <div className="userchip">
                <div>
                  <strong>{user.fullName}</strong>
                  <small>{user.role === "LEGAL_EXPERT" && user.scope === "PROVINCE" ? `کارشناس استان ${user.province ?? ""}` : ROLE_FA[user.role] ?? user.role}</small>
                </div>
              </div>
              <button className="btn small exit-btn" type="button" onClick={signOut}>
                <Icon name="exit" /> خروج
              </button>
            </>
          ) : null}
        </div>
      </header>
      <div className="notice">محیط آزمایشی وزارت آموزش و پرورش · پاسخ‌های نمونه فاقد اعتبار حقوقی‌اند.</div>
      <div className="shell">
        <nav id="side-nav" className={`side ${open ? "open" : ""}`} aria-label="ناوبری اصلی">
          {links.map((item) => {
            const active = activeHref === item.href || activeHref.startsWith(item.href + "/");
            return (
              <Link key={item.href} href={item.href} className={active ? "active" : ""} aria-current={active ? "page" : undefined} onClick={() => setOpen(false)}>
                <Icon name={item.icon} /> {item.label}
              </Link>
            );
          })}
        </nav>
        <main className="main" id="main">
          <div className="page-content" key={path}>{children}</div>
        </main>
      </div>
    </>
  );
}
