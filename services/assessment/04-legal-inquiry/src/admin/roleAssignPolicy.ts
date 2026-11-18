/** نقش‌های قابل تخصیص از پنل ادمین LIMS — مدیر سیستم ممنوع. */

export type AssignableRoleKey =
  | "cultural"
  | "student"
  | "expert"
  | "expert-province"
  | "director"
  | "auditor";

export type RoleGroup = "public" | "staff" | "auditor";

export interface AssignableRoleDef {
  key: AssignableRoleKey;
  branch: string;
  label: string;
  group: RoleGroup;
  /** پیش‌فرض ستاد */
  defaultOrRandId: string;
  defaultOrPath: string;
}

export const HQ_OR_RAND = "CMPorHQ";
export const HQ_OR_PATH = "IR2O2";

export const ASSIGNABLE_ROLES: AssignableRoleDef[] = [
  {
    key: "cultural",
    branch: "apps.legal-inquiry.roles.legal-inquiry:cultural",
    label: "فرهنگی",
    group: "public",
    defaultOrRandId: HQ_OR_RAND,
    defaultOrPath: HQ_OR_PATH,
  },
  {
    key: "student",
    branch: "roles.student",
    label: "دانش‌آموز",
    group: "public",
    defaultOrRandId: HQ_OR_RAND,
    defaultOrPath: HQ_OR_PATH,
  },
  {
    key: "expert",
    branch: "apps.legal-inquiry.roles.legal-inquiry:expert",
    label: "کارشناس حقوقی ستاد",
    group: "staff",
    defaultOrRandId: HQ_OR_RAND,
    defaultOrPath: HQ_OR_PATH,
  },
  {
    key: "expert-province",
    branch: "apps.legal-inquiry.roles.legal-inquiry:expert-province",
    label: "کارشناس حقوقی استان",
    group: "staff",
    defaultOrRandId: "CMPorPA",
    defaultOrPath: "IR2O2O9z",
  },
  {
    key: "director",
    branch: "apps.legal-inquiry.roles.legal-inquiry:director",
    label: "مدیرکل حقوقی",
    group: "staff",
    defaultOrRandId: HQ_OR_RAND,
    defaultOrPath: HQ_OR_PATH,
  },
  {
    key: "auditor",
    branch: "apps.legal-inquiry.roles.legal-inquiry:auditor",
    label: "واحد نظارتی",
    group: "auditor",
    defaultOrRandId: HQ_OR_RAND,
    defaultOrPath: HQ_OR_PATH,
  },
];

const BLOCKED_BRANCH_FRAGMENTS = ["app-manager", "roles.admin"];

export function branchSpec(branch: string): string {
  return String(branch || "")
    .split("@")[0]
    ?.trim()
    .toLowerCase() ?? "";
}

export function isBlockedAdminBranch(branch: string): boolean {
  const spec = branchSpec(branch);
  return BLOCKED_BRANCH_FRAGMENTS.some((frag) => spec === frag || spec.endsWith(`:${frag}`) || spec.endsWith(`.${frag}`) || spec.includes(frag));
}

export function findRoleByKey(key: string): AssignableRoleDef | undefined {
  return ASSIGNABLE_ROLES.find((role) => role.key === key);
}

export function findRoleByBranch(branch: string): AssignableRoleDef | undefined {
  const spec = branchSpec(branch);
  return ASSIGNABLE_ROLES.find((role) => branchSpec(role.branch) === spec);
}

export function labelForBranch(branch: string): string {
  const known = findRoleByBranch(branch);
  if (known) return known.label;
  const spec = branchSpec(branch);
  if (spec.includes("app-manager") || spec === "roles.admin") return "مدیر سامانه";
  return branch;
}

/** یک نقش عمومی + یک نقش ستادی (کارشناس/مدیرکل) مجاز؛ دو تا از یک گروه نه. */
export function assertRoleAssignable(existingBranches: string[], nextBranch: string): void {
  if (isBlockedAdminBranch(nextBranch)) {
    throw Object.assign(new Error("تخصیص نقش مدیر سیستم مجاز نیست"), { status: 403, code: "ADMIN_FORBIDDEN" });
  }
  const next = findRoleByBranch(nextBranch);
  if (!next) {
    throw Object.assign(new Error("نقش قابل تخصیص نیست"), { status: 400, code: "ROLE" });
  }
  const existing = existingBranches
    .map((b) => findRoleByBranch(b))
    .filter((r): r is AssignableRoleDef => Boolean(r));

  if (existing.some((r) => r.branch === next.branch)) {
    throw Object.assign(new Error("این نقش از قبل برای کاربر ثبت شده است"), { status: 409, code: "DUPLICATE" });
  }

  if (next.group === "public" || next.group === "staff") {
    const clash = existing.find((r) => r.group === next.group);
    if (clash) {
      throw Object.assign(
        new Error(
          next.group === "public"
            ? `فقط یک نقش عمومی مجاز است (الان: ${clash.label})`
            : `فقط یکی از کارشناس/مدیرکل مجاز است (الان: ${clash.label})`,
        ),
        { status: 409, code: "EXCLUSIVE" },
      );
    }
  }
}

export function availableRolesFor(existingBranches: string[]): AssignableRoleDef[] {
  return ASSIGNABLE_ROLES.filter((role) => {
    try {
      assertRoleAssignable(existingBranches, role.branch);
      return true;
    } catch {
      return false;
    }
  });
}
