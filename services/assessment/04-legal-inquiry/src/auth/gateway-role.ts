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
  "apps.legal-inquiry.roles.legal-inquiry:teacher": { role: "TEACHER", scope: "NATIONAL" },
  "apps.legal-inquiry.roles.legal-inquiry:public": { role: "PUBLIC", scope: "NATIONAL" },
  "roles.student": { role: "STUDENT", scope: "NATIONAL" },
  "roles.admin": { role: "ADMIN", scope: "NATIONAL" },
};

const RANK: Role[] = ["DIRECTOR_GENERAL", "ADMIN", "AUDITOR", "LEGAL_EXPERT", "TEACHER", "STUDENT", "PUBLIC"];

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

/** Active role wins. Otherwise the highest LIMS role in the header list. Unknown roles become عموم. */
export function mapGatewayRole(input: GatewayRoleInput): MappedGatewayRole {
  const active = lookup(input.activeRole ?? "");
  const fromList = (input.roles ?? [])
    .map((role) => lookup(role))
    .filter((item): item is { role: Role; scope: "NATIONAL" | "PROVINCE" } => item !== null)
    .sort((a, b) => RANK.indexOf(a.role) - RANK.indexOf(b.role));
  const chosen = active ?? fromList[0] ?? { role: "PUBLIC" as Role, scope: "NATIONAL" as const };
  const province = chosen.scope === "PROVINCE" ? input.province?.trim() || null : null;
  return { role: chosen.role, scope: chosen.scope, province };
}
