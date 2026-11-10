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

  const isSystemArea = pathname.startsWith("/admin/system") || pathname.startsWith("/admin/settings");

  const isSharedReports =
    pathname.startsWith("/admin/manager/reports") || pathname.startsWith("/admin/reports");

  if (role === "ROLE_ADMIN") {
    // Admin: system + reports (stats) + peykar/categories ops; not manager approve gates
    if (pathname.startsWith("/admin/manager/inquiry")) return false;
    if (pathname.startsWith("/admin/manager/inbox")) return false;
    if (pathname.startsWith("/admin/manager/dashboard")) return false;
    return isSystemArea || isSharedReports || isExpertArea || pathname === "/admin";
  }

  if (role === "ROLE_MANAGER") {
    if (pathname.startsWith("/admin/system/roles")) return true;
    if (isSystemArea) return false;
    if (pathname.startsWith("/admin/expert/inquiry")) return false;
    return (
      isManagerArea ||
      isSharedReports ||
      pathname.startsWith("/admin/expert/categories") ||
      pathname === "/admin" ||
      pathname.startsWith("/admin/inbox")
    );
  }

  if (role === "ROLE_EXPERT") {
    if (isSystemArea) return false;
    if (
      pathname.startsWith("/admin/manager/inbox") ||
      pathname.startsWith("/admin/manager/inquiry") ||
      pathname.startsWith("/admin/manager/dashboard") ||
      pathname.startsWith("/admin/unassigned") ||
      pathname.startsWith("/admin/comments")
    ) {
      return false;
    }
    return (
      isExpertArea ||
      isSharedReports ||
      pathname === "/admin" ||
      pathname.startsWith("/admin/reports")
    );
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
    | "arrow-left-right";
  roles: SystemRole[];
  badgeKey?:
    | "assignedInbox"
    | "unassigned"
    | "draftsReturned"
    | "outbound"
    | "comments"
    | "peykarErrors";
  matchPrefixes?: string[];
}

export const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  {
    href: "/admin/manager/dashboard",
    label: "داشبورد اجرایی",
    icon: "layout-dashboard",
    roles: ["ROLE_MANAGER"],
    matchPrefixes: ["/admin/manager/dashboard"],
  },
  {
    href: "/admin",
    label: "داشبورد",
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
    roles: ["ROLE_ADMIN", "ROLE_MANAGER"],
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
    href: "/admin/expert/inbox",
    label: "کارتابل کارشناس",
    icon: "inbox",
    roles: ["ROLE_EXPERT"],
    badgeKey: "assignedInbox",
    matchPrefixes: ["/admin/expert/inbox", "/admin/expert/inquiry"],
  },
  {
    href: "/admin/manager/inbox",
    label: "کارتابل تأیید مدیرکل",
    icon: "inbox",
    roles: ["ROLE_MANAGER"],
    badgeKey: "assignedInbox",
    matchPrefixes: ["/admin/manager/inbox", "/admin/manager/inquiry"],
  },
  {
    href: "/admin/unassigned",
    label: "صف عمومی بدون مسئول",
    icon: "users",
    roles: ["ROLE_MANAGER"],
    badgeKey: "unassigned",
  },
  {
    href: "/admin/comments",
    label: "نظرات حساس",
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
    href: "/admin/expert/categories",
    label: "دسته‌بندی‌ها",
    icon: "folder-tree",
    roles: ["ROLE_EXPERT", "ROLE_MANAGER", "ROLE_ADMIN"],
  },
  {
    href: "/admin/manager/reports",
    label: "گزارشات ۱۲گانه",
    icon: "bar-chart-3",
    roles: ["ROLE_MANAGER", "ROLE_ADMIN", "ROLE_EXPERT"],
    matchPrefixes: ["/admin/manager/reports"],
  },
];

export const PORTAL_NAV_ITEMS = [
  { href: "/portal", label: "پایگاه دانش و قوانین" },
  { href: "/portal/search", label: "جستجوی پیشرفته" },
  { href: "/portal/new", label: "ثبت استعلام جدید" },
  { href: "/portal/dashboard", label: "استعلام‌های من" },
] as const;

export const APPLICANT_SUBTOGGLES: { type: ApplicantType; label: string }[] = [
  { type: "TEACHER", label: "فرهنگی" },
  { type: "HEIR", label: "وارث فرهنگی" },
  { type: "STUDENT", label: "دانش‌آموز" },
  { type: "PUBLIC", label: "عموم" },
];

export function isNavItemActive(pathname: string, item: AdminNavItem): boolean {
  if (item.href === "/admin") return pathname === "/admin";
  const prefixes = item.matchPrefixes ?? [item.href];
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}
