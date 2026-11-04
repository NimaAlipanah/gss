/**
 * ساخت و تجزیهٔ نوتیشن نقش برای قوانین دسترسی.
 * فرمت: role_spec@organ_path#tag
 * role_spec: نقش ساده | apps.{App}.roles.{Role} | packages.{Pack}.{Role} | apps.{App}.packages.{Pack}.{Role}
 */

export type NotationType = 'simple' | 'app' | 'package' | 'app_package';

export type OrganPathMode = 'none' | 'exact' | 'pattern';

export interface RoleNotationFields {
  type: NotationType;
  app: string;
  package: string;
  role: string;
  organPath: string;
  organPathMode: OrganPathMode;
  levelN: number;
  tag: string;
}

const DEFAULT_FIELDS: RoleNotationFields = {
  type: 'simple',
  app: '',
  package: '',
  role: '',
  organPath: '',
  organPathMode: 'none',
  levelN: 1,
  tag: '',
};

function trim(s: string): string {
  return (s ?? '').trim();
}

/**
 * ساخت رشتهٔ role_spec از نوع و فیلدها
 */
function buildRoleSpec(f: RoleNotationFields): string {
  const role = trim(f.role);
  if (!role) return '';

  switch (f.type) {
    case 'simple':
      return role;
    case 'app': {
      const app = trim(f.app);
      if (!app) return role;
      return `apps.${app}.roles.${role}`;
    }
    case 'package': {
      const pack = trim(f.package);
      if (!pack) return role;
      return `packages.${pack}.${role}`;
    }
    case 'app_package': {
      const app = trim(f.app);
      const pack = trim(f.package);
      if (!app || !pack) return role;
      return `apps.${app}.packages.${pack}.${role}`;
    }
    default:
      return role;
  }
}

/**
 * ساخت مسیر سازمان: حالت exact و pattern هر دو مقدار organPath را بدون تغییر برمی‌گردانند.
 */
function buildOrganPath(f: RoleNotationFields): string {
  const path = trim(f.organPath);
  if (!path || f.organPathMode === 'none') return '';
  return path;
}

/**
 * ساخت رشتهٔ کامل نوتیشن از فیلدها
 */
export function buildNotation(f: RoleNotationFields): string {
  const roleSpec = buildRoleSpec(f);
  if (!roleSpec) return '';

  const organPath = buildOrganPath(f);
  const tag = trim(f.tag);

  let out = roleSpec;
  if (organPath) out += `@${organPath}`;
  if (tag) out += `#${tag}`;
  return out;
}

/**
 * تجزیهٔ رشتهٔ نوتیشن به فیلدها (به‌صورت تقریبی برای پیش‌پر کردن ادیتور)
 */
export function parseNotation(notation: string): Partial<RoleNotationFields> {
  const s = trim(notation);
  if (!s) return { ...DEFAULT_FIELDS };

  let roleSpec = s;
  let organPath = '';
  let tag = '';

  const hashIdx = s.indexOf('#');
  if (hashIdx >= 0) {
    tag = trim(s.slice(hashIdx + 1));
    roleSpec = s.slice(0, hashIdx).trim();
  }

  const atIdx = roleSpec.indexOf('@');
  if (atIdx >= 0) {
    organPath = roleSpec.slice(atIdx + 1).trim();
    roleSpec = roleSpec.slice(0, atIdx).trim();
  }

  if (!roleSpec) return { ...DEFAULT_FIELDS, tag: tag || undefined };

  let type: NotationType = 'simple';
  let app = '';
  let packagePath = '';
  let role = roleSpec;

  if (roleSpec.startsWith('apps.') && roleSpec.includes('.packages.')) {
    type = 'app_package';
    const afterApps = roleSpec.slice(5);
    const pkgIdx = afterApps.indexOf('.packages.');
    if (pkgIdx >= 0) {
      app = afterApps.slice(0, pkgIdx);
      const afterPack = afterApps.slice(pkgIdx + 10);
      const lastDot = afterPack.lastIndexOf('.');
      if (lastDot >= 0) {
        packagePath = afterPack.slice(0, lastDot);
        role = afterPack.slice(lastDot + 1);
      } else {
        role = afterPack;
      }
    }
  } else if (roleSpec.startsWith('apps.') && roleSpec.includes('.roles.')) {
    type = 'app';
    const afterApps = roleSpec.slice(5);
    const rolesIdx = afterApps.indexOf('.roles.');
    if (rolesIdx >= 0) {
      app = afterApps.slice(0, rolesIdx);
      role = afterApps.slice(rolesIdx + 7);
    }
  } else if (roleSpec.startsWith('packages.')) {
    type = 'package';
    const rest = roleSpec.slice(9);
    const lastDot = rest.lastIndexOf('.');
    if (lastDot >= 0) {
      packagePath = rest.slice(0, lastDot);
      role = rest.slice(lastDot + 1);
    } else {
      role = rest;
    }
  }

  let organPathMode: OrganPathMode = 'none';
  if (organPath) {
    organPathMode = /[*()]/.test(organPath) ? 'pattern' : 'exact';
  }

  return {
    type,
    app,
    package: packagePath,
    role,
    organPath,
    organPathMode,
    levelN: 1,
    tag: tag || undefined,
  };
}

export function getDefaultFields(): RoleNotationFields {
  return { ...DEFAULT_FIELDS };
}

export function mergeParsedIntoFields(
  parsed: Partial<RoleNotationFields>,
  base: RoleNotationFields = getDefaultFields()
): RoleNotationFields {
  return {
    ...base,
    ...parsed,
    type: parsed.type ?? base.type,
    organPathMode: parsed.organPathMode ?? base.organPathMode,
    levelN: parsed.levelN ?? base.levelN,
  };
}
