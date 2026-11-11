import { isAdminBlockedPrivateInquiryPath } from "@/lib/admin-privacy";
import type { ApplicantType, SystemRole } from "@/types";

export function getHomePathForRole(role: SystemRole): string {
  switch (role) {
    case "ROLE_USER":
      return "/portal";
    case "ROLE_EXPERT":
      return "/admin/expert/inbox";
    case "ROLE_MANAGER":
      return "/admin/manager/inbox";
    case "ROLE_ADMIN":
      return "/admin/system/dashboard";
    case "GUEST_INACTIVE":
      return "/inactive";
    default:
      return "/portal";
  }
}

export function canAccessPortal(role: SystemRole): boolean {
  return role === "ROLE_USER";
}

export function canAccessAdmin(role: SystemRole): boolean {
  return role === "ROLE_EXPERT" || role === "ROLE_MANAGER" || role === "ROLE_ADMIN";
}

export function isStaffRole(role: SystemRole): boolean {
  return canAccessAdmin(role) || role === "GUEST_INACTIVE";
}

/** Fine-grained admin sub-route access per PRD RBAC. */
export function canAccessAdminPath(role: SystemRole, pathname: string): boolean {
  if (!canAccessAdmin(role)) return false;

  const isManagerArea =
    pathname.startsWith("/admin/manager") ||
    pathname.startsWith("/admin/unassigned") ||
    pathname.startsWith("/admin/comments") ||
    pathname.startsWith("/admin/outbound") ||
    pathname.startsWith("/admin/drafts");

  const isExpertArea =
    pathname.startsWith("/admin/expert") ||
    pathname.startsWith("/admin/peykar") ||
    pathname.startsWith("/admin/categories") ||
    pathname === "/admin/inbox";
  // expert knowledge / FAQ entry هم زیر /admin/expert/* هستند

  const isSystemArea = pathname.startsWith("/admin/system") || pathname.startsWith("/admin/settings");

  const isSharedReports =
    pathname.startsWith("/admin/manager/reports") || pathname.startsWith("/admin/reports");

  if (role === "ROLE_ADMIN") {
    // Admin: system + reports (masked) + categories/peykar ops; never private case body
    if (isAdminBlockedPrivateInquiryPath(pathname)) return false;
    if (pathname.startsWith("/admin/manager/dashboard")) return false;
    // expert area except private cartable/F01 (blocked above)
    const expertOpsOk =
      pathname.startsWith("/admin/expert/categories") ||
      pathname.startsWith("/admin/expert/peykar-errors") ||
      pathname.startsWith("/admin/peykar") ||
      pathname.startsWith("/admin/categories");
    return isSystemArea || isSharedReports || expertOpsOk || pathname === "/admin";
  }

  if (role === "ROLE_MANAGER") {
    if (
      pathname.startsWith("/admin/expert/categories") ||
      pathname.startsWith("/admin/categories") ||
      pathname.startsWith("/admin/system/roles")
    ) {
      return false;
    }
    if (isSystemArea) return false;
    if (pathname.startsWith("/admin/expert/inquiry")) return false;
    return (
      isManagerArea ||
      isSharedReports ||
      pathname === "/admin" ||
      pathname.startsWith("/admin/inbox")
    );
  }

  if (role === "ROLE_EXPERT") {
    if (isSystemArea) return false;
    // گزارشات ۱۲گانه = دامنه BI مدیرکل — برای کارشناس بسته
    if (isSharedReports) return false;
    if (
      pathname.startsWith("/admin/manager/inbox") ||
      pathname.startsWith("/admin/manager/inquiry") ||
      pathname.startsWith("/admin/manager/dashboard") ||
      pathname.startsWith("/admin/unassigned") ||
      pathname.startsWith("/admin/comments")
    ) {
      return false;
    }
    return isExpertArea || pathname === "/admin";
  }

  return false;
}

export interface AdminNavItem {
  href: string;
  label: string;
  icon:
    | "layout-dashboard"
    | "inbox"
    | "users"
    | "file-pen"
    | "send"
    | "messages-square"
    | "link-2"
    | "folder-tree"
    | "bar-chart-3"
    | "settings"
    | "shield-alert"
    | "arrow-left-right"
    | "book-open"
    | "sparkles";
  roles: SystemRole[];
  badgeKey?:
    | "assignedInbox"
    | "unassigned"
    | "draftsReturned"
    | "expertReturned"
    | "outbound"
    | "comments"
    | "peykarErrors";
  matchPrefixes?: string[];
  /** تب کارتابل برای تمایز badge فعال (مثلاً returned / comments) */
  matchTab?: string;
}

export const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  {
    href: "/admin/manager/dashboard",
    label: "میز کار",
    icon: "layout-dashboard",
    roles: ["ROLE_MANAGER"],
    matchPrefixes: ["/admin/manager/dashboard"],
  },
  // کارشناس: کارتابل و بازگشتی اول منو
  {
    href: "/admin/expert/inbox",
    label: "کارتابل کارشناس",
    icon: "inbox",
    roles: ["ROLE_EXPERT"],
    badgeKey: "assignedInbox",
    matchPrefixes: ["/admin/expert/inbox", "/admin/expert/inquiry"],
    matchTab: "inbox",
  },
  {
    href: "/admin/expert/inbox?tab=returned",
    label: "بازگشتی",
    icon: "file-pen",
    roles: ["ROLE_EXPERT"],
    badgeKey: "expertReturned",
    matchPrefixes: ["/admin/expert/inbox"],
    matchTab: "returned",
  },
  {
    href: "/admin/expert/inbox?tab=comments",
    label: "نظرات",
    icon: "messages-square",
    roles: ["ROLE_EXPERT"],
    badgeKey: "comments",
    matchPrefixes: ["/admin/expert/inbox"],
    matchTab: "comments",
  },
  {
    href: "/admin",
    label: "داشبورد کارشناس",
    icon: "layout-dashboard",
    roles: ["ROLE_EXPERT"],
  },
  {
    href: "/admin/system/dashboard",
    label: "داشبورد سیستم",
    icon: "layout-dashboard",
    roles: ["ROLE_ADMIN"],
    matchPrefixes: ["/admin/system/dashboard"],
  },
  {
    href: "/admin/system/settings",
    label: "تنظیمات SLA",
    icon: "settings",
    roles: ["ROLE_ADMIN"],
    matchPrefixes: ["/admin/system/settings"],
  },
  {
    href: "/admin/system/messengers",
    label: "پیام‌رسان‌ها",
    icon: "messages-square",
    roles: ["ROLE_ADMIN"],
    matchPrefixes: ["/admin/system/messengers"],
  },
  {
    href: "/admin/system/audit",
    label: "ممیزی",
    icon: "shield-alert",
    roles: ["ROLE_ADMIN"],
    matchPrefixes: ["/admin/system/audit"],
  },
  {
    href: "/admin/system/roles",
    label: "مدیریت کاربران",
    icon: "users",
    roles: ["ROLE_ADMIN"],
    matchPrefixes: ["/admin/system/roles"],
  },
  {
    href: "/admin/system/transfer",
    label: "انتقال کارتابل",
    icon: "arrow-left-right",
    roles: ["ROLE_ADMIN"],
    matchPrefixes: ["/admin/system/transfer"],
  },
  {
    href: "/admin/expert/knowledge",
    label: "بانک دانش / سوالات پرتکرار",
    icon: "book-open",
    roles: ["ROLE_EXPERT"],
    matchPrefixes: ["/admin/expert/knowledge"],
  },
  {
    href: "/admin/expert/categories",
    label: "دسته‌بندی‌ها",
    icon: "folder-tree",
    roles: ["ROLE_EXPERT", "ROLE_ADMIN"],
  },
  {
    href: "/admin/expert/faq-proactive",
    label: "ثبت پیش‌دستانه FAQ",
    icon: "sparkles",
    roles: ["ROLE_EXPERT"],
    matchPrefixes: ["/admin/expert/faq-proactive"],
  },
  {
    href: "/admin/manager/inbox",
    label: "کارتابل تأیید",
    icon: "inbox",
    roles: ["ROLE_MANAGER"],
    badgeKey: "assignedInbox",
    matchPrefixes: ["/admin/manager/inbox", "/admin/manager/inquiry"],
  },
  {
    href: "/admin/unassigned",
    label: "صف بدون مسئول",
    icon: "users",
    roles: ["ROLE_MANAGER"],
    badgeKey: "unassigned",
    matchPrefixes: ["/admin/unassigned"],
  },
  {
    href: "/admin/comments",
    label: "نظرات برای تأیید نهایی",
    icon: "messages-square",
    roles: ["ROLE_MANAGER"],
    badgeKey: "comments",
  },
  {
    href: "/admin/expert/peykar-errors",
    label: "خطاهای پرگار",
    icon: "link-2",
    roles: ["ROLE_EXPERT", "ROLE_ADMIN"],
    badgeKey: "peykarErrors",
  },
  {
    href: "/admin/manager/reports",
    label: "گزارش‌ها",
    icon: "bar-chart-3",
    roles: ["ROLE_MANAGER"],
    matchPrefixes: ["/admin/manager/reports"],
  },
  {
    href: "/admin/manager/reports",
    label: "گزارشات ۱۲گانه",
    icon: "bar-chart-3",
    // فقط ادمین (ماسک‌شده) — BI ملی برای کارشناس نیست
    roles: ["ROLE_ADMIN"],
    matchPrefixes: ["/admin/manager/reports"],
  },
];

export const PORTAL_NAV_ITEMS = [
  { href: "/portal", label: "پایگاه دانش و قوانین" },
  { href: "/portal/search", label: "جستجوی پیشرفته" },
  { href: "/portal/new", label: "ثبت استعلام جدید" },
  { href: "/portal/dashboard", label: "استعلام‌های من" },
] as const;

/** برچسب نمایشی سطح ۳ — نقش سیستمی همچنان ROLE_USER است. */
export const APPLICANT_SUBTOGGLES: { type: ApplicantType; label: string }[] = [
  { type: "TEACHER", label: "فرهنگیان (سطح ۳)" },
  { type: "STUDENT", label: "دانش‌آموزان/عموم (سطح ۳)" },
  { type: "PUBLIC", label: "عموم (سطح ۳)" },
  { type: "HEIR", label: "وراث (زیرزمینه فرهنگی)" },
];

/**
 * تبدیل href ناو (با query) به To پایدار برای React Router.
 * همیشه `search` را صریح می‌گذارد (`""` برای پاک کردن tab قبلی).
 */
export function parseAdminNavTo(href: string): { pathname: string; search: string } {
  const q = href.indexOf("?");
  if (q < 0) return { pathname: href, search: "" };
  const pathname = href.slice(0, q) || "/";
  const raw = href.slice(q + 1);
  return { pathname, search: raw ? `?${raw}` : "" };
}

export function isNavItemActive(
  pathname: string,
  item: AdminNavItem,
  search = "",
): boolean {
  if (item.href === "/admin") return pathname === "/admin";
  const hrefPath = item.href.split("?")[0];
  const prefixes = (item.matchPrefixes ?? [hrefPath]).map((p) => p.split("?")[0]);
  const pathOk = prefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
  if (!pathOk) return false;
  if (!item.matchTab) return true;

  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const tab = params.get("tab");

  if (item.matchTab === "inbox") {
    // جزئیات F01: کارتابل فعال بماند، مگر تب‌های جدا (returned/comments) در URL
    if (pathname.startsWith("/admin/expert/inquiry")) return true;
    if (tab === "returned" || tab === "comments") return false;
    return true;
  }

  // نظرات / بازگشتی فقط وقتی همان تب در query است — نه روی F01
  if (pathname.startsWith("/admin/expert/inquiry")) return false;

  return tab === item.matchTab;
}
