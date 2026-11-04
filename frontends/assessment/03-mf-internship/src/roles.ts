/**
 * منبع هر نقش در سامانه (هم‌خوان با عکس «ورود یک‌کلیکی نقش»):
 *
 * | پروتوتایپ        | منبع                          | تخصیص |
 * |------------------|-------------------------------|--------|
 * | student          | roles.student@مدرسه           | UPRO (عمومی) |
 * | manager          | roles.admin@مدرسه             | UPRO (عمومی) |
 * | supervisor       | apps.internship.roles.supervisor@مدرسه | IAM — توسط مدیر (hr) |
 * | workshop_expert  | apps.internship.roles.workshop-expert@مدرسه | IAM — توسط مدیر (hr) |
 * | region_expert    | apps.internship.roles.region-expert@منطقه | IAM |
 * | province_expert  | apps.internship.roles.province-expert@استان | IAM |
 * | hq               | apps.internship.roles.hq@IR2O2  | IAM |
 */
export const INTERNSHIP_ROLES = {
  STUDENT: 'student',
  MANAGER: 'manager',
  SUPERVISOR: 'supervisor',
  WORKSHOP_EXPERT: 'workshop_expert',
  REGION_EXPERT: 'region_expert',
  PROVINCE_EXPERT: 'province_expert',
  HQ: 'hq',
} as const;

export type InternshipRole = (typeof INTERNSHIP_ROLES)[keyof typeof INTERNSHIP_ROLES];

export const ROLE_LABELS: Record<string, string> = {
  student: 'هنرجو',
  manager: 'مدیر هنرستان',
  supervisor: 'مربی ناظر',
  workshop_expert: 'سرپرست کارگاه',
  region_expert: 'کارشناس منطقه',
  province_expert: 'کارشناس استان',
  hq: 'کارشناس ستاد',
  app_manager: 'مدیر اپ / مدیر سیستم',
};

/** برچسب دقیق از branch کامل IAM (قبل از @) — از last-segment جلوگیری می‌کند. */
const IAM_BRANCH_LABELS: Record<string, string> = {
  'roles.admin': 'مدیر هنرستان',
  'roles.student': 'هنرجو',
  'apps.internship.roles.region-expert': 'کارشناس منطقه',
  'apps.internship.roles.province-expert': 'کارشناس استان',
  'apps.internship.roles.hq': 'کارشناس ستاد',
  'apps.internship.roles.app-manager': 'مدیر اپ / مدیر سیستم',
  'apps.internship.roles.supervisor': 'مربی ناظر',
  'apps.internship.roles.workshop-expert': 'سرپرست کارگاه',
};

function branchFromNotation(notation: string): string {
  const full = String(notation || '').trim();
  return full.includes('@') ? full.split('@')[0]!.trim() : full;
}

export function roleLabelFromNotation(notation: string): string {
  const branch = branchFromNotation(notation);
  const branchLower = branch.toLowerCase();
  const orgPath = orgPathFromNotation(notation);

  if (branchLower === 'roles.admin' || branchLower.endsWith('.roles.admin')) {
    const tier = orgPathTier(orgPath || '');
    if (tier === 'hq') return 'مدیر اپ / مدیر سیستم';
    if (tier === 'province') return 'مدیر استان';
    if (tier === 'region') return 'مدیر منطقه';
    return ROLE_LABELS.manager;
  }

  const exact =
    IAM_BRANCH_LABELS[branch] ||
    IAM_BRANCH_LABELS[branchLower] ||
    Object.entries(IAM_BRANCH_LABELS).find(([k]) => k.toLowerCase() === branchLower)?.[1];
  if (exact) return exact;

  const key = roleKeyFromNotation(notation);
  return ROLE_LABELS[key] || notation;
}

/** مسیر سازمانی از نوتیشن IAM (بخش بعد از @). */
export function orgPathFromNotation(notation: string): string | null {
  const full = String(notation || '').trim();
  if (!full.includes('@')) return null;
  const path = full
    .split('@')
    .slice(1)
    .join('@')
    .trim()
    .replace(/\u200c/g, '')
    .replace(/\s+/g, '');
  return path || null;
}

function lookupOrganNameInMap(names: Record<string, string>, path: string): string {
  const key = path.replace(/^ir2o2/i, 'IR2O2');
  if (names[path]) return names[path]!;
  if (names[key]) return names[key]!;
  const lower = key.toLowerCase();
  for (const [k, v] of Object.entries(names)) {
    if (k.replace(/^ir2o2/i, 'IR2O2').toLowerCase() === lower) return v;
  }
  return '';
}

/** برچسب سوییچر نقش: «عنوان نقش — نام واحد سازمانی» (مثل pre-register). */
export function roleDisplayLabelFromNotation(
  notation: string,
  organNameByPath: Record<string, string> = {},
): string {
  const title = roleLabelFromNotation(notation);
  const orgPath = orgPathFromNotation(notation);
  if (!orgPath) return title;
  const organName = lookupOrganNameInMap(organNameByPath, orgPath);
  if (organName) return `${title} — ${organName}`;
  return `${title} — ${orgPath.replace(/^ir2o2/i, 'IR2O2')}`;
}

/** عمق مسیر سازمانی (هم‌خوان با UPRO / base-entity / pre-register). */
export function orgPathTier(path: string): 'hq' | 'province' | 'region' | 'school' | 'unknown' {
  const raw = String(path || '')
    .trim()
    .replace(/\u200c/g, '')
    .replace(/\s+/g, '');
  if (!raw) return 'unknown';
  const p = raw.replace(/^ir2o2/i, 'IR2O2');
  if (p === 'IR2O2') return 'hq';
  if (!/^IR2O2/i.test(raw)) return 'unknown';
  const segments = orgPathSegmentsFromNormalized(p);
  const n = segments.length;
  if (n === 1) return 'province';
  if (n === 2) return 'region';
  if (n >= 3) return 'school';
  return 'unknown';
}

function orgPathSegmentsFromNormalized(p: string): string[] {
  if (!p || p === 'IR2O2') return [];
  const tail = p.slice(5);
  const segments: string[] = [];
  const re = /O[a-z0-9]*/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(tail)) !== null) {
    segments.push(match[0]!);
  }
  return segments;
}

/** مسیرهای والد از orgPath کامل (برای پر کردن provincePath/regionPath در پروتوتایپ). */
export function splitOrgPath(orgPath: string | null | undefined): {
  path: string | null;
  provincePath: string | null;
  regionPath: string | null;
} {
  const raw = String(orgPath || '')
    .trim()
    .replace(/\u200c/g, '')
    .replace(/\s+/g, '');
  if (!raw) return { path: null, provincePath: null, regionPath: null };
  const p = raw.replace(/^ir2o2/i, 'IR2O2');
  if (p === 'IR2O2') return { path: p, provincePath: null, regionPath: null };
  const segments = orgPathSegmentsFromNormalized(p);
  const provincePath = segments.length >= 1 ? `IR2O2${segments[0]}` : null;
  const regionPath = segments.length >= 2 ? `IR2O2${segments.slice(0, 2).join('')}` : null;
  return { path: p, provincePath, regionPath };
}

/**
 * از نوتیشن IAM/UPRO کلید نقش پروتوتایپ را برمی‌گرداند.
 * roles.admin / roles.student عمومی‌اند؛ apps.internship.roles.* اختصاصی کارشناسان.
 */
export function roleKeyFromNotation(notation: string): string {
  const full = String(notation || '').trim();
  const lower = full.toLowerCase();
  const spec = lower.includes('@') ? lower.split('@')[0]! : lower;
  const orgPath = full.includes('@')
    ? full
        .split('@')
        .slice(1)
        .join('@')
        .trim()
        .replace(/\u200c/g, '')
        .replace(/\s+/g, '')
    : '';

  if (spec === 'roles.admin' || spec.endsWith('.roles.admin')) {
    return orgPathTier(orgPath) === 'hq' ? 'hq' : 'manager';
  }
  if (spec === 'roles.student' || spec.endsWith('.roles.student')) {
    return 'student';
  }

  if (spec.includes('app-manager') || spec.endsWith('.app-manager')) {
    return 'hq';
  }

  const last = spec.split('.').filter(Boolean).pop() || spec;
  return last.toLowerCase().replace(/-/g, '_');
}
