import { Role } from "@lims/shared";

/**
 * نگاشت نقش Gateway به نقش داخلی — فقط رشته‌های الگوی جدید
 * apps.<app>.roles.<app>:<role> + نقش‌های عمومی UPRO.
 * رشته‌های قدیمی بدون «:» عمداً حذف شده‌اند (اسکیل iam-and-roles).
 */
const TABLE: Record<string, { role: Role; scope: "NATIONAL" | "PROVINCE" }> = {
  "apps.legal-inquiry.roles.legal-inquiry:director": { role: "DIRECTOR_GENERAL", scope: "NATIONAL" },
  "apps.legal-inquiry.roles.legal-inquiry:expert-province": { role: "LEGAL_EXPERT", scope: "PROVINCE" },
  "apps.legal-inquiry.roles.legal-inquiry:expert": { role: "LEGAL_EXPERT", scope: "NATIONAL" },
  "apps.legal-inquiry.roles.legal-inquiry:app-manager": { role: "ADMIN", scope: "NATIONAL" },
  "apps.legal-inquiry.roles.legal-inquiry:auditor": { role: "AUDITOR", scope: "NATIONAL" },
  "apps.legal-inquiry.roles.legal-inquiry:cultural": { role: "CULTURAL", scope: "NATIONAL" },
  "roles.student": { role: "STUDENT", scope: "NATIONAL" },
  // shortcut: فرهنگی فعلاً با roles.admin؛ وقتی نقش :cultural برگردد، این را به ADMIN برگردان
  "roles.admin": { role: "CULTURAL", scope: "NATIONAL" },
};

const RANK: Role[] = ["DIRECTOR_GENERAL", "ADMIN", "AUDITOR", "LEGAL_EXPERT", "STUDENT", "CULTURAL"];

export interface GatewayRoleInput {
  activeRole?: string | null;
  roles?: string[] | null;
  province?: string | null;
}

export interface MappedGatewayRole {
  role: Role;
  scope: "NATIONAL" | "PROVINCE";
  province: string | null;
}

function lookup(raw: string): { role: Role; scope: "NATIONAL" | "PROVINCE" } | null {
  const key = raw.split("@")[0]?.trim().toLowerCase() ?? "";
  return TABLE[key] ?? null;
}

/** active فقط اگر در لیست نقش‌های سشن باشد (جلوگیری از جعل X-Active-Role). لیست خالی = فقط active معتبر است. */
export function activeRoleAllowed(activeRole: string | null | undefined, roles: string[] | null | undefined): boolean {
  const active = String(activeRole ?? "").trim();
  if (!active) return false;
  const list = (roles ?? []).map((r) => String(r ?? "").trim()).filter(Boolean);
  if (!list.length) return true;
  if (list.includes(active)) return true;
  const key = active.split("@")[0]?.trim().toLowerCase() ?? "";
  return list.some((r) => (r.split("@")[0]?.trim().toLowerCase() ?? "") === key);
}

/**
 * Active role wins فقط وقتی در roles باشد.
 * بدون active معتبر: اگر cultural در لیست باشد همان (ورود پیش‌فرض کاربر عادی)،
 * وگرنه بالاترین نقش LIMS. ناشناخته → CULTURAL.
 *
 * shortcut: Gateway مسیر legal-inquiry را برای X-Active-Role resolve نمی‌کند؛
 * FE باید X-Active-Role بفرستد تا سوییچ نقش چندنقشی کار کند. وقتی Gateway اپ را شناخت، ارتقا بده.
 */
export function mapGatewayRole(input: GatewayRoleInput): MappedGatewayRole {
  const roles = input.roles ?? [];
  const active =
    activeRoleAllowed(input.activeRole, roles) ? lookup(input.activeRole ?? "") : null;
  const fromList = roles
    .map((role) => lookup(role))
    .filter((item): item is { role: Role; scope: "NATIONAL" | "PROVINCE" } => item !== null)
    .sort((a, b) => RANK.indexOf(a.role) - RANK.indexOf(b.role));
  const culturalDefault = fromList.find((item) => item.role === "CULTURAL");
  const chosen =
    active ?? culturalDefault ?? fromList[0] ?? { role: "CULTURAL" as Role, scope: "NATIONAL" as const };
  const province = chosen.scope === "PROVINCE" ? input.province?.trim() || null : null;
  return { role: chosen.role, scope: chosen.scope, province };
}
