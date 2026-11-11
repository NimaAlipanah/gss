import type { Inquiry, InquiryStatus, SessionUser, SystemRole } from "@/types";

/** صف عملیاتی کارتابل مدیرکل: فقط PENDING (S3) و پیگیری RETURNED (S4). */
export const MANAGER_OPERATIONAL_STATUSES: InquiryStatus[] = ["PENDING", "RETURNED"];

export function isNationalManager(role: SystemRole): boolean {
  return role === "ROLE_MANAGER";
}

/** محدوده دادهٔ پرونده برای مدیرکل = ملی؛ کارشناس = استان خودش. */
export function filterInquiriesByTerritory(
  inquiries: Inquiry[],
  user: Pick<SessionUser, "role" | "province">,
): Inquiry[] {
  if (user.role === "ROLE_MANAGER" || user.role === "ROLE_ADMIN") {
    return inquiries;
  }
  if (user.role === "ROLE_EXPERT") {
    return inquiries.filter((i) => i.province === user.province);
  }
  return inquiries;
}

export function filterManagerOperationalQueue(
  inquiries: Inquiry[],
  statusFilter: "PENDING" | "RETURNED" | "ALL_OPS" = "PENDING",
): Inquiry[] {
  return inquiries.filter((i) => {
    if (i.is_archived) return false;
    if (statusFilter === "PENDING") return i.status === "PENDING";
    if (statusFilter === "RETURNED") return i.status === "RETURNED";
    return MANAGER_OPERATIONAL_STATUSES.includes(i.status);
  });
}

/** کارمند ستادی قابل مشاهده برای مدیرکل — سطح ملی (بدون قفل استان). */
export function canManagerManageStaff(
  manager: Pick<SessionUser, "role">,
  staff: Pick<SessionUser, "role">,
): boolean {
  if (manager.role !== "ROLE_MANAGER") return false;
  return staff.role === "ROLE_EXPERT";
}
