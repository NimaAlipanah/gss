import type { Inquiry, SessionUser } from "@/types";

const OPEN_STATUSES = new Set([
  "USER_SUBMITTED",
  "DRAFT",
  "PENDING",
  "RETURNED",
]);

export type AutoAssignee = { id: string; full_name: string };

export type AutoAssignContext = {
  /** استان پرونده / متقاضی — فیلد موجود Inquiry.province / SessionUser.province */
  province: string;
  /** واحد سازمانی در صورت وجود — SessionUser.org_unit / applicant_hrm.org_unit */
  orgUnit?: string;
};

/**
 * PR-04 / A1–A3 — تخصیص خودکار best-effort (deterministic).
 *
 * Policy (فقط فیلدهای موجود؛ بدون domain model جدید):
 * 1. فقط ROLE_EXPERT با is_active !== false
 * 2. اولویت استخر:
 *    a) همان استان + همان org_unit (اگر orgUnit داده شده و match شود)
 *    b) همان استان
 *    c) هر کارشناس فعال (fallback ملی دمو)
 * 3. داخل استخر: least-load روی پرونده‌های باز
 *    (USER_SUBMITTED|DRAFT|PENDING|RETURNED تخصیص‌یافته)
 * 4. تساوی بار → sort lexicographic روی id (deterministic)
 * 5. بدون کارشناس فعال → null → صف بدون مسئول (fallback)
 * 6. caller باید status را USER_SUBMITTED نگه دارد؛ claim = پذیرش → DRAFT
 */
export function pickAutoAssignee(
  staff: SessionUser[],
  inquiries: Inquiry[],
  provinceOrCtx: string | AutoAssignContext,
): AutoAssignee | null {
  const ctx: AutoAssignContext =
    typeof provinceOrCtx === "string"
      ? { province: provinceOrCtx }
      : provinceOrCtx;

  const activeExperts = staff.filter(
    (s) => s.role === "ROLE_EXPERT" && s.is_active !== false,
  );
  if (activeExperts.length === 0) return null;

  const orgNeedle = (ctx.orgUnit ?? "").trim();
  const sameProvince = activeExperts.filter((s) => s.province === ctx.province);
  const sameDomain =
    orgNeedle.length > 0
      ? sameProvince.filter((s) => (s.org_unit ?? "").trim() === orgNeedle)
      : [];

  const pool =
    sameDomain.length > 0
      ? sameDomain
      : sameProvince.length > 0
        ? sameProvince
        : activeExperts;

  const openLoad = (expertId: string) =>
    inquiries.filter(
      (i) =>
        !i.is_archived &&
        i.assigned_expert_id === expertId &&
        OPEN_STATUSES.has(i.status),
    ).length;

  const sorted = [...pool].sort((a, b) => {
    const diff = openLoad(a.id) - openLoad(b.id);
    if (diff !== 0) return diff;
    return a.id.localeCompare(b.id);
  });

  const pick = sorted[0];
  if (!pick) return null;
  return { id: pick.id, full_name: pick.full_name };
}
