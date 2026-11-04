import type { ProductRoleTitleEntry } from '../../types';

/** همان قرارداد legacy PreRegRoleSwitcher — active-role با role خالی. */
export const SHELL_PARENT_ROLE_PICK = '__PARENT__';

/** نوتیشن نقش والد در اسپک محصول (`roles.student`). */
const PARENT_ROLE_NOTATION = 'roles.student';

export type ShellRoleSwitcherItem = {
  notation: string;
  title: string;
  subtitle: string;
  isActive: boolean;
};

function roleBranch(notation: string): string {
  const full = String(notation || '').trim();
  if (!full) return '';
  return full.includes('@') ? full.split('@')[0]!.trim() : full;
}

function rolePath(notation: string): string {
  const full = String(notation || '').trim();
  if (!full.includes('@')) return '';
  return full.split('@').slice(1).join('@').trim();
}

/** مسیر سازمان از نوتیشن نقش (بخش بعد از `@`). */
export function roleOrganPathFromNotation(notation: string): string {
  return rolePath(notation);
}

/** مسیرهای یکتا برای `GET /organs/by-paths` از لیست نقش‌های سشن. */
export function extractOrgPathsFromRoleNotations(roles: string[]): string[] {
  const paths = new Set<string>();
  for (const role of roles) {
    const path = rolePath(String(role || '').trim());
    if (path) paths.add(path);
  }
  return [...paths];
}

function resolveOrganSubtitle(
  roleNotation: string,
  organNameByPath: Record<string, string> | null | undefined,
): string {
  const path = rolePath(roleNotation);
  if (!path) return '';
  const name = String(organNameByPath?.[path] ?? '').trim();
  return name || path;
}

/** ورودی خام `values.product_roles` یا آرایهٔ `roles` در product.json. */
export function normalizeProductRoleEntries(raw: unknown): ProductRoleTitleEntry[] {
  if (!Array.isArray(raw)) return [];
  const out: ProductRoleTitleEntry[] = [];
  for (const row of raw) {
    if (!row || typeof row !== 'object') continue;
    const r = row as Record<string, unknown>;
    const notation = String(r.notation ?? r.role_notation ?? '').trim();
    const title = String(r.title ?? r.role_title ?? '').trim();
    if (!notation || !title) continue;
    out.push({ notation, title });
  }
  return out;
}

function parsePrebuiltShellRoleItems(raw: unknown): ShellRoleSwitcherItem[] {
  if (!Array.isArray(raw)) return [];
  const out: ShellRoleSwitcherItem[] = [];
  for (const row of raw) {
    if (!row || typeof row !== 'object') continue;
    const r = row as Record<string, unknown>;
    const notation = String(r.notation ?? '').trim();
    const title = String(r.title ?? '').trim();
    const subtitle = String(r.subtitle ?? '').trim();
    if (!notation || !title) continue;
    out.push({
      notation,
      title,
      subtitle,
      isActive: r.isActive === true,
    });
  }
  return out;
}

function buildProductTitleLookup(productRoles: ProductRoleTitleEntry[] | null | undefined) {
  const exact = new Map<string, string>();
  const byBranch = new Map<string, string>();
  for (const row of productRoles ?? []) {
    const notation = typeof row?.notation === 'string' ? row.notation.trim() : '';
    const title = typeof row?.title === 'string' ? row.title.trim() : '';
    if (!notation || !title) continue;
    exact.set(notation, title);
    const at = notation.indexOf('@');
    const branch = (at === -1 ? notation : notation.slice(0, at)).trim();
    if (branch && !byBranch.has(branch)) byBranch.set(branch, title);
  }
  return { exact, byBranch };
}

function lookupProductRoleTitle(
  roleNotation: string,
  productRoles: ProductRoleTitleEntry[] | null | undefined,
): string {
  const role = String(roleNotation || '').trim();
  if (!role) return '';
  const branch = roleBranch(role);
  const { exact, byBranch } = buildProductTitleLookup(productRoles);
  return exact.get(role) ?? byBranch.get(branch) ?? '';
}

/** عنوان نمایشی — فقط از `products[].roles[]` در اسپک محصول (`role_notation` / `role_title`). */
export function resolveShellRoleTitle(
  roleNotation: string,
  productRoles: ProductRoleTitleEntry[] | null | undefined,
): string {
  if (roleNotation === SHELL_PARENT_ROLE_PICK) {
    return lookupProductRoleTitle(PARENT_ROLE_NOTATION, productRoles);
  }
  return lookupProductRoleTitle(roleNotation, productRoles);
}

export function resolveShellRoleDisplayParts(
  roleNotation: string,
  productRoles: ProductRoleTitleEntry[] | null | undefined,
  organNameByPath?: Record<string, string> | null,
): { title: string; subtitle: string } {
  if (roleNotation === SHELL_PARENT_ROLE_PICK) {
    return {
      title: resolveShellRoleTitle(SHELL_PARENT_ROLE_PICK, productRoles),
      subtitle: '',
    };
  }
  return {
    title: resolveShellRoleTitle(roleNotation, productRoles),
    subtitle: resolveOrganSubtitle(roleNotation, organNameByPath),
  };
}

/** فهرست گزینه‌های سوییچر — فیلتر roles.student@ به گزینهٔ والد؛ حذف branch تکراری بدون @. */
export function buildShellRoleSwitcherItems(
  roles: string[],
  activeRole: string | null | undefined,
  productRoles: ProductRoleTitleEntry[] | null | undefined,
  organNameByPath?: Record<string, string> | null,
): ShellRoleSwitcherItem[] {
  const normalized = roles.map((r) => String(r || '').trim()).filter(Boolean);
  const stripped = normalized.filter((s) => {
    if (s.includes('@')) return true;
    const branch = s;
    return !normalized.some((x) => x !== s && x.startsWith(`${branch}@`));
  });

  const hasParentRole = stripped.some((r) => roleBranch(r) === PARENT_ROLE_NOTATION);
  const staffRoles = stripped.filter((r) => roleBranch(r) !== PARENT_ROLE_NOTATION);

  const items: ShellRoleSwitcherItem[] = [];
  const active = activeRole?.trim() || '';

  if (hasParentRole) {
    const { title, subtitle } = resolveShellRoleDisplayParts(
      SHELL_PARENT_ROLE_PICK,
      productRoles,
      organNameByPath,
    );
    items.push({
      notation: SHELL_PARENT_ROLE_PICK,
      title,
      subtitle,
      isActive: !active,
    });
  }

  for (const notation of staffRoles) {
    const { title, subtitle } = resolveShellRoleDisplayParts(notation, productRoles, organNameByPath);
    items.push({
      notation,
      title,
      subtitle,
      isActive: active === notation,
    });
  }

  const seen = new Set<string>();
  return items.filter((item) => {
    if (seen.has(item.notation)) return false;
    seen.add(item.notation);
    return true;
  });
}

function readOrganNamesByPath(values: Record<string, unknown>): Record<string, string> {
  const app = values.app;
  if (!app || typeof app !== 'object' || Array.isArray(app)) return {};
  const raw = (app as Record<string, unknown>).organNamesByPath;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const key = String(k ?? '').trim();
    const name = String(v ?? '').trim();
    if (key && name) out[key] = name;
  }
  return out;
}

function resolveProductRolesForView(
  values: Record<string, unknown>,
  override: ProductRoleTitleEntry[] | null | undefined,
): ProductRoleTitleEntry[] {
  const app = values.app;
  const fromValues = normalizeProductRoleEntries(
    values.product_roles ??
      (app && typeof app === 'object' && !Array.isArray(app)
        ? (app as Record<string, unknown>).productRoles
        : null),
  );
  if (fromValues.length > 0) return fromValues;
  return normalizeProductRoleEntries(override);
}

/** نقش‌های ازپیش‌محاسبه‌شده در فوتر (`app.user.roles`) یا ساخت از سشن + اسپک محصول. */
export function resolveShellRoleSwitcherItemsForView(
  values: Record<string, unknown>,
  sessionRoles: string[],
  activeRole: string | null | undefined,
  productRolesOverride?: ProductRoleTitleEntry[] | null | undefined,
): ShellRoleSwitcherItem[] {
  const productRoles = resolveProductRolesForView(values, productRolesOverride);
  const organNameByPath = readOrganNamesByPath(values);

  const app = values.app;
  const appUser =
    app && typeof app === 'object' && !Array.isArray(app)
      ? (app as Record<string, unknown>).user
      : null;
  const fromFooter = parsePrebuiltShellRoleItems(
    appUser && typeof appUser === 'object' ? (appUser as Record<string, unknown>).roles : null,
  );
  if (fromFooter.length >= 2) {
    const enriched = fromFooter.map((item) => {
      const title = item.title.trim() || resolveShellRoleTitle(item.notation, productRoles);
      const subtitle =
        resolveOrganSubtitle(item.notation, organNameByPath) || item.subtitle.trim();
      return { ...item, title, subtitle };
    });
    if (enriched.some((i) => i.title.trim())) return enriched;
  }

  return buildShellRoleSwitcherItems(sessionRoles, activeRole, productRoles, organNameByPath);
}
