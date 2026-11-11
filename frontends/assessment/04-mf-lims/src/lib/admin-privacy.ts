import type { Inquiry, SystemRole } from "@/types";

/** RFP Ch.8/10 — مدیر سیستم محتوای خصوصی پرونده را نمی‌بیند. */
export const ADMIN_PRIVACY_BADGE =
  "[محتوای استعلام به موجب الزام امنیتی RFP برای مدیر سیستم محرمانه است]";

export function isSystemAdminRole(role: SystemRole | undefined | null): boolean {
  return role === "ROLE_ADMIN";
}

/** مسیرهایی که بدنهٔ خصوصی پرونده را افشا می‌کنند — برای ROLE_ADMIN ممنوع. */
export function isAdminBlockedPrivateInquiryPath(pathname: string): boolean {
  if (pathname.startsWith("/admin/expert/inquiry")) return true;
  if (pathname.startsWith("/admin/expert/inbox")) return true;
  if (pathname === "/admin/inbox") return true;
  if (pathname.startsWith("/admin/manager/inquiry")) return true;
  if (pathname.startsWith("/admin/manager/inbox")) return true;
  if (pathname.startsWith("/admin/drafts")) return true;
  if (pathname.startsWith("/admin/outbound")) return true;
  if (pathname.startsWith("/admin/unassigned")) return true;
  if (pathname.startsWith("/admin/comments")) return true;
  return false;
}

export function maskPrivateText(
  role: SystemRole | undefined | null,
  value: string | null | undefined,
): string {
  if (!isSystemAdminRole(role)) return value ?? "";
  if (!value) return ADMIN_PRIVACY_BADGE;
  return ADMIN_PRIVACY_BADGE;
}

/** برای جداول/گزارش‌ها: فقط متادیتا؛ عنوان و متن‌ها ماسک. */
export function maskInquiryForAdmin<T extends Inquiry>(
  role: SystemRole | undefined | null,
  inquiry: T,
): T {
  if (!isSystemAdminRole(role)) return inquiry;
  return {
    ...inquiry,
    title: ADMIN_PRIVACY_BADGE,
    question_text: ADMIN_PRIVACY_BADGE,
    return_note: inquiry.return_note ? ADMIN_PRIVACY_BADGE : inquiry.return_note,
    answers: inquiry.answers.map((a) => ({
      ...a,
      response_text: ADMIN_PRIVACY_BADGE,
      legal_references: ADMIN_PRIVACY_BADGE,
    })),
    attachments: inquiry.attachments.map((att) => ({
      ...att,
      file_name: ADMIN_PRIVACY_BADGE,
      file_url: "#",
    })),
  };
}

export function displayInquiryTitle(
  role: SystemRole | undefined | null,
  title: string,
): string {
  return maskPrivateText(role, title);
}
