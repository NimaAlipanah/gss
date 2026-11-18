import { DomainError } from "../common/errors";
import {
  ASSIGNABLE_ROLES,
  assertRoleAssignable,
  availableRolesFor,
  findRoleByKey,
  labelForBranch,
} from "./roleAssignPolicy";
import * as be from "./baseEntityRoleClient";

export class RoleAssignService {
  catalog() {
    return {
      roles: ASSIGNABLE_ROLES.map((role) => ({
        key: role.key,
        branch: role.branch,
        label: role.label,
        group: role.group,
        defaultOrPath: role.defaultOrPath,
      })),
      rules: [
        "بین نقش‌های عمومی (فرهنگی / دانش‌آموز) فقط یکی",
        "بین کارشناس ستاد، کارشناس استان و مدیرکل فقط یکی",
        "نقش عمومی و نقش ستادی می‌توانند هم‌زمان باشند",
        "تخصیص مدیر سیستم مجاز نیست",
      ],
    };
  }

  async provinces() {
    try {
      return await be.listProvinceOrgans();
    } catch (err) {
      throw new DomainError(
        err instanceof Error ? err.message : "خواندن استان‌ها از entity ممکن نشد",
        502,
        "ENTITY",
      );
    }
  }

  async listAssignments() {
    try {
      const rows = await be.listLimsAssignments();
      return rows.map((row) => ({
        rowId: row.rowId,
        prRandId: row.prRandId,
        natcode: row.natcode,
        fullName: row.fullName,
        branch: row.branch,
        roleLabel: labelForBranch(row.branch),
        orPath: row.orPath[0] ?? null,
        status: row.status,
        active: row.status === 1,
      }));
    } catch (err) {
      throw new DomainError(
        err instanceof Error ? err.message : "خواندن نقش‌ها از entity ممکن نشد",
        502,
        "ENTITY",
      );
    }
  }

  async lookup(nationalCode: string) {
    const person = await be.findPersonByNatcode(nationalCode);
    if (!person) throw new DomainError("شخصی با این کد ملی در entity یافت نشد", 404, "NOT_FOUND");
    const profiles = await be.listLimsProfilesForPerson(person.randId);
    const branches = profiles.map((p) => p.branch);
    return {
      person,
      profiles: profiles.map((p) => ({
        rowId: p.rowId,
        branch: p.branch,
        roleLabel: labelForBranch(p.branch),
        orPath: p.orPath[0] ?? null,
        status: p.status,
        active: p.status === 1,
      })),
      availableRoles: availableRolesFor(branches).map((role) => ({
        key: role.key,
        label: role.label,
        group: role.group,
        defaultOrPath: role.defaultOrPath,
      })),
    };
  }

  async assign(input: { nationalCode: string; roleKey: string; orRandId?: string; orPath?: string }) {
    const role = findRoleByKey(input.roleKey);
    if (!role) throw new DomainError("نقش معتبر نیست", 400, "VALIDATION");

    const person = await be.findPersonByNatcode(input.nationalCode);
    if (!person) throw new DomainError("شخصی با این کد ملی در entity یافت نشد", 404, "NOT_FOUND");

    const profiles = await be.listLimsProfilesForPerson(person.randId);
    try {
      assertRoleAssignable(
        profiles.map((p) => p.branch),
        role.branch,
      );
    } catch (err) {
      const status = typeof err === "object" && err && "status" in err ? Number((err as { status: number }).status) : 400;
      const code = typeof err === "object" && err && "code" in err ? String((err as { code: string }).code) : "ROLE";
      throw new DomainError(err instanceof Error ? err.message : "نقش مجاز نیست", status, code);
    }

    const wantOr = String(input.orRandId || role.defaultOrRandId).trim();
    const wantPath = String(input.orPath || role.defaultOrPath).trim();
    const organ = await be.resolveOrgan(wantOr, wantPath);
    if (!organ) throw new DomainError("واحد سازمانی برای نقش یافت نشد", 400, "ORGAN");

    try {
      const created = await be.createInternalProfile({
        pr_rand_id: person.randId,
        or_rand_id: organ.orRandId,
        branch: role.branch,
        or_path: [organ.orPath],
      });
      return {
        ok: true,
        person,
        role: { key: role.key, branch: role.branch, label: role.label },
        organ,
        profile: created,
      };
    } catch (err) {
      const status = typeof err === "object" && err && "status" in err ? Number((err as { status: number }).status) : 502;
      throw new DomainError(err instanceof Error ? err.message : "ثبت نقش در entity ناموفق بود", status, "ENTITY");
    }
  }
}
