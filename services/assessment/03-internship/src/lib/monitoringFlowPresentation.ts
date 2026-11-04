import {
  fetchOrganLocalIdsByPaths,
  fetchOrganNamesByPaths,
  fetchPersonBriefsByRandIds,
  type PersonBrief,
} from './entityContactLookup.js';
import { orgPathFromRoleNotation, orgPathTier } from './orgPath.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

const BRANCH_LABEL_FA: Record<string, string> = {
  'roles.admin': 'مدیر هنرستان',
  'roles.student': 'هنرجو',
  'apps.internship.roles.region-expert': 'کارشناس منطقه',
  'apps.internship.roles.province-expert': 'کارشناس استان',
  'apps.internship.roles.hq': 'کارشناس ستاد',
  'apps.internship.roles.app-manager': 'مدیر اپ — کارورزی و کارآموزی',
  'apps.internship.roles.supervisor': 'مربی ناظر',
  'apps.internship.roles.workshop-expert': 'سرپرست کارگاه',
  school_manager: 'مدیر هنرستان',
  region_expert: 'کارشناس منطقه',
  province_expert: 'کارشناس استان',
  hq_expert: 'کارشناس ستاد',
  system: 'سامانه',
};

const FLOW_ACTION_FA: Record<string, string> = {
  start: 'شروع فرآیند',
  advance: 'انتقال به مرحله بعد',
  continue: 'ادامه بررسی',
  auto_advance: 'انتقال خودکار',
  submit: 'ارسال برای بررسی',
  approve: 'تأیید مرحله',
  approved: 'تأیید مرحله',
  reject: 'رد درخواست',
  rejected: 'رد درخواست',
  return: 'بازگشت برای اصلاح',
  return_for_correction: 'بازگشت برای اصلاح',
  next: 'مرحله بعد',
  save: 'ذخیره',
  save_draft: 'ذخیره پیش‌نویس',
  cancel: 'لغو',
  region_approve: 'تأیید کارشناس منطقه',
  region_reject: 'رد کارشناس منطقه',
  region_return: 'بازگشت کارشناس منطقه',
  province_approve: 'تأیید کارشناس استان',
  province_reject: 'رد کارشناس استان',
  province_return: 'بازگشت کارشناس استان',
  hq_approve: 'تأیید کارشناس ستاد',
  hq_reject: 'رد کارشناس ستاد',
  hq_return: 'بازگشت کارشناس ستاد',
};

export function faMonitoringFlowAction(action: string | null | undefined): string {
  const raw = str(action);
  if (!raw) return 'ثبت اقدام';
  const key = raw.toLowerCase().replace(/-/g, '_');
  if (FLOW_ACTION_FA[key]) return FLOW_ACTION_FA[key]!;
  const upper = raw.toUpperCase().replace(/-/g, '_');
  if (FLOW_ACTION_FA[upper.toLowerCase()]) return FLOW_ACTION_FA[upper.toLowerCase()]!;
  if (upper.includes('APPROVE')) return 'تأیید مرحله';
  if (upper.includes('REJECT')) return 'رد درخواست';
  if (upper.includes('RETURN')) return 'بازگشت برای اصلاح';
  if (upper.includes('SUBMIT')) return 'ارسال برای بررسی';
  return FLOW_ACTION_FA[key] || 'ثبت اقدام';
}

function branchFromNotation(notation: string): string {
  const full = str(notation);
  return full.includes('@') ? full.split('@')[0]!.trim() : full;
}

export function faMonitoringRoleBranch(branch: string): string {
  const b = str(branch);
  if (!b) return '';
  const lower = b.toLowerCase();
  const exact =
    BRANCH_LABEL_FA[b] ||
    BRANCH_LABEL_FA[lower] ||
    Object.entries(BRANCH_LABEL_FA).find(([k]) => k.toLowerCase() === lower)?.[1];
  if (exact) return exact;
  const last = b.split('.').filter(Boolean).pop() || b;
  const lastKey = last.toLowerCase().replace(/-/g, '_');
  if (BRANCH_LABEL_FA[lastKey]) return BRANCH_LABEL_FA[lastKey]!;
  return last.replace(/-/g, ' ').replace(/_/g, ' ');
}

function isRoleNotation(value: string): boolean {
  const s = str(value);
  if (!s) return false;
  if (s.includes('@')) return true;
  return s.startsWith('roles.') || s.includes('internship.roles') || s.includes('apps.internship');
}

function isLikelyPersonId(value: string): boolean {
  const s = str(value);
  if (!s || isRoleNotation(s) || s === 'system') return false;
  return true;
}

export type MonitoringCaseActorContext = {
  managerName?: string;
  managerId?: string;
  schoolName?: string;
  schoolLocalId?: string;
  schoolOrgPath?: string;
};

function normalizeOrgPath(path: string | null | undefined): string {
  return str(path).replace(/^ir2o2/i, 'IR2O2');
}

function formatOrgPart(
  orgPath: string | null | undefined,
  ctx: MonitoringCaseActorContext,
  organNames: Map<string, string>,
  organLocalIds: Map<string, string>,
): string {
  const path = normalizeOrgPath(orgPath || ctx.schoolOrgPath || '');
  const tier = orgPathTier(path);

  if (tier === 'school') {
    const name = (path ? organNames.get(path) : '') || str(ctx.schoolName);
    const code = (path ? organLocalIds.get(path) : '') || str(ctx.schoolLocalId);
    const parts: string[] = [];
    if (name) parts.push(name);
    if (code) parts.push(`کد ${code}`);
    return parts.join(' · ');
  }
  if (tier === 'region' || tier === 'province') {
    return path ? organNames.get(path) || '' : '';
  }
  if (tier === 'hq') return 'ستاد وزارت آموزش و پرورش';
  return '';
}

export function resolveMonitoringActorDisplaySync(
  actorId: string | null | undefined,
  actorRole: string | null | undefined,
  ctx: MonitoringCaseActorContext,
  personBriefs: Map<string, PersonBrief>,
  organNames: Map<string, string>,
  organLocalIds: Map<string, string>,
): string {
  const id = str(actorId);
  const role = str(actorRole);

  if ((!id && !role) || id === 'system' || role === 'system') return 'سامانه';

  let notation = '';
  if (isRoleNotation(id)) notation = id;
  else if (isRoleNotation(role)) notation = role;

  let personName = '';
  const personId = isLikelyPersonId(id) ? id : isLikelyPersonId(role) ? role : '';
  if (personId) {
    personName = str(personBriefs.get(personId)?.displayName);
  }

  const branch = notation
    ? branchFromNotation(notation)
    : role.includes('_') || role.includes('.')
      ? role
      : role.toUpperCase();
  const roleTitle = faMonitoringRoleBranch(branch);

  if (!personName && notation.toLowerCase().includes('roles.admin')) {
    personName = str(ctx.managerName);
  }

  const orgPath = notation ? orgPathFromRoleNotation(notation) : null;
  const orgPart = formatOrgPart(orgPath, ctx, organNames, organLocalIds);

  const parts = [personName, roleTitle, orgPart].filter(Boolean);
  if (parts.length) return parts.join(' · ');
  if (notation) return faMonitoringRoleBranch(branchFromNotation(notation)) || notation;
  if (roleTitle) return roleTitle;
  if (personId) return personName || 'کاربر سامانه';
  return 'سامانه';
}

export async function enrichMonitoringActionHistory(
  rows: Array<{
    actorId: string;
    actorRole: string;
    action: string;
    stage: number | null;
    comment: string | null;
    createdAt: string | null;
  }>,
  ctx: MonitoringCaseActorContext,
): Promise<
  Array<{
    actorId: string;
    actorRole: string;
    action: string;
    actionFa: string;
    actorDisplayFa: string;
    stage: number | null;
    comment: string | null;
    createdAt: string | null;
  }>
> {
  if (!rows.length) return [];
  const personIds = new Set<string>();
  const orgPaths = new Set<string>();
  const schoolPath = normalizeOrgPath(ctx.schoolOrgPath);
  if (schoolPath) orgPaths.add(schoolPath);
  for (const row of rows) {
    if (isLikelyPersonId(row.actorId)) personIds.add(row.actorId);
    if (isRoleNotation(row.actorRole)) {
      const p = orgPathFromRoleNotation(row.actorRole);
      if (p) orgPaths.add(normalizeOrgPath(p));
    }
  }
  if (str(ctx.managerId)) personIds.add(str(ctx.managerId));
  const [personBriefs, organNames, organLocalIds] = await Promise.all([
    fetchPersonBriefsByRandIds([...personIds]),
    fetchOrganNamesByPaths([...orgPaths]),
    fetchOrganLocalIdsByPaths([...orgPaths]),
  ]);
  return rows.map((row) => ({
    ...row,
    actionFa: faMonitoringFlowAction(row.action),
    actorDisplayFa: resolveMonitoringActorDisplaySync(
      row.actorId,
      row.actorRole,
      ctx,
      personBriefs,
      organNames,
      organLocalIds,
    ),
  }));
}

export async function enrichMonitoringFlowHistory(
  history: Array<Record<string, unknown>>,
  ctx: MonitoringCaseActorContext,
): Promise<Array<Record<string, unknown>>> {
  if (!history.length) return history;

  const personIds = new Set<string>();
  const orgPaths = new Set<string>();
  const schoolPath = normalizeOrgPath(ctx.schoolOrgPath);
  if (schoolPath) orgPaths.add(schoolPath);

  for (const row of history) {
    const id = str(row.actorId);
    const role = str(row.actorRole);
    if (isLikelyPersonId(id)) personIds.add(id);
    if (isLikelyPersonId(role)) personIds.add(role);
    if (isRoleNotation(id)) {
      const p = orgPathFromRoleNotation(id);
      if (p) orgPaths.add(normalizeOrgPath(p));
    }
    if (isRoleNotation(role)) {
      const p = orgPathFromRoleNotation(role);
      if (p) orgPaths.add(normalizeOrgPath(p));
    }
  }
  if (str(ctx.managerId)) personIds.add(str(ctx.managerId));

  const [personBriefs, organNames, organLocalIds] = await Promise.all([
    fetchPersonBriefsByRandIds([...personIds]),
    fetchOrganNamesByPaths([...orgPaths]),
    fetchOrganLocalIdsByPaths([...orgPaths]),
  ]);

  return history.map((row) => ({
    ...row,
    actionFa: faMonitoringFlowAction(str(row.action)),
    actorDisplayFa: resolveMonitoringActorDisplaySync(
      row.actorId as string | null | undefined,
      row.actorRole as string | null | undefined,
      ctx,
      personBriefs,
      organNames,
      organLocalIds,
    ),
  }));
}
