/**
 * بررسی سطح دسترسی ماژule (read/write) از internship.app_config — هم‌تراز با فرانت.
 */
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { isInternshipAppManager } from './hqAccess.js';
import { query } from '../db/index.js';

export type ModuleAccessLevel = 'none' | 'read' | 'write';
export type ModuleAccessConfig = { byRoleSpec: Record<string, Record<string, ModuleAccessLevel>> };

import type { InternshipReviewStageDto } from './flowSpecCatalog.js';

const TIMING_KARTABL_MODULE_BY_STAGE = {
  region: 'timing_kartabl',
  province: 'timing_kartabl_province',
  hq: 'timing_kartabl_hq',
} as const;

/** defaultReadOnly در کاتالوگ فرانت */
const DEFAULT_READONLY_MODULE_IDS = new Set([
  'manager_timing_kartabl_view',
  'school_internship_monitoring',
  'region_internship_monitoring',
  'province_internship_monitoring',
  'hq_internship_monitoring',
  'permit_verification',
  'region_reports',
  'province_reports',
  'hq_reports',
  'hq_internship_analytics',
  'region_analytics',
  'province_analytics',
  'manager_survey_results',
  'supervisor_survey_results',
  'region_survey_results',
  'province_survey_results',
  'hq_survey_results',
]);

const HQ_OPT_IN_MODULE_IDS = new Set([
  'hq_internship_analytics',
  'hq_runtime',
  'hq_impersonate',
  'hq_role_access',
  'hq_internship_reset',
]);

let cachedConfig: ModuleAccessConfig | null = null;
let cachedAt = 0;
const CACHE_MS = 15_000;

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function parseRoleSpec(notation: string): string {
  const s = str(notation);
  const at = s.indexOf('@');
  return at >= 0 ? s.slice(0, at) : s;
}

function roleNotationsFromRequest(req: AuthenticatedRequest): string[] {
  const fromHeader = str(req.headers['x-user-roles'])
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const active = str(req.user?.activeRole);
  const branch = str(req.user?.role?.branch);
  const parts = [...fromHeader, active, branch].filter(Boolean);
  return [...new Set(parts)];
}

async function loadModuleAccessConfig(): Promise<ModuleAccessConfig> {
  const now = Date.now();
  if (cachedConfig && now - cachedAt < CACHE_MS) return cachedConfig;
  const result = await query<{ config_data: Record<string, unknown> }>(
    `SELECT config_data FROM internship.app_config
     WHERE config_key = 'permissions' AND is_active = true LIMIT 1`,
  );
  const raw = result.rows[0]?.config_data?.moduleAccess;
  const byRoleSpec =
    raw && typeof raw === 'object' && typeof (raw as ModuleAccessConfig).byRoleSpec === 'object'
      ? ((raw as ModuleAccessConfig).byRoleSpec as Record<string, Record<string, ModuleAccessLevel>>)
      : {};
  cachedConfig = { byRoleSpec };
  cachedAt = now;
  return cachedConfig;
}

function resolveLevelForRoleSpec(
  config: ModuleAccessConfig,
  roleSpec: string,
  moduleId: string,
): ModuleAccessLevel | null {
  const roleMap = config.byRoleSpec[roleSpec];
  if (!roleMap) return null;
  const level = roleMap[moduleId];
  if (level === 'none' || level === 'read' || level === 'write') return level;
  return null;
}

function resolveModuleAccessLevel(
  moduleId: string,
  config: ModuleAccessConfig,
  notations: string[],
): ModuleAccessLevel {
  if (!notations.length) return 'none';

  if (moduleId === 'hq_role_access') {
    return notations.some((n) => parseRoleSpec(n).toLowerCase().includes('app-manager')) ? 'write' : 'none';
  }

  if (HQ_OPT_IN_MODULE_IDS.has(moduleId)) {
    return notations.some((n) => parseRoleSpec(n).toLowerCase().includes('app-manager')) ? 'write' : 'none';
  }

  let best: ModuleAccessLevel = 'none';
  let configured = false;

  for (const notation of notations) {
    const roleSpec = parseRoleSpec(notation);
    const level = resolveLevelForRoleSpec(config, roleSpec, moduleId);
    if (level === null) continue;
    configured = true;
    if (level === 'write') return 'write';
    if (level === 'read' && best === 'none') best = 'read';
  }

  if (!configured) {
    if (HQ_OPT_IN_MODULE_IDS.has(moduleId)) return 'none';
    return DEFAULT_READONLY_MODULE_IDS.has(moduleId) ? 'read' : 'write';
  }
  return best;
}

export function canWriteModuleServer(
  moduleId: string,
  config: ModuleAccessConfig,
  notations: string[],
): boolean {
  if (notations.some((n) => parseRoleSpec(n).toLowerCase().includes('app-manager'))) return true;
  return resolveModuleAccessLevel(moduleId, config, notations) === 'write';
}

export const MODULE_ACCESS_READ_ONLY_MESSAGE_FA =
  'دسترسی شما به این بخش فقط مشاهده است و امکان ثبت یا تغییر وجود ندارد.';

export const TIMING_KARTABL_WRITE_DENIED_MESSAGE_FA =
  'دسترسی شما به کارتابل مجوز فقط مشاهده است و امکان تأیید یا رد وجود ندارد.';

export async function assertModuleWriteAccess(
  req: AuthenticatedRequest,
  moduleId: string,
  message = MODULE_ACCESS_READ_ONLY_MESSAGE_FA,
): Promise<{ ok: true } | { ok: false; status: number; message: string }> {
  if (isInternshipAppManager(req)) return { ok: true };

  const config = await loadModuleAccessConfig();
  const notations = roleNotationsFromRequest(req);
  if (canWriteModuleServer(moduleId, config, notations)) return { ok: true };

  return { ok: false, status: 403, message };
}

export async function assertModuleViewAccess(
  req: AuthenticatedRequest,
  moduleId: string,
  message = 'دسترسی به این بخش برای شما فعال نیست.',
): Promise<{ ok: true } | { ok: false; status: number; message: string }> {
  if (isInternshipAppManager(req)) return { ok: true };

  const config = await loadModuleAccessConfig();
  const notations = roleNotationsFromRequest(req);
  const level = resolveModuleAccessLevel(moduleId, config, notations);
  if (level === 'read' || level === 'write') return { ok: true };
  return { ok: false, status: 403, message };
}

export async function assertTimingKartablWriteAccess(
  req: AuthenticatedRequest,
  reviewStage: InternshipReviewStageDto,
): Promise<{ ok: true } | { ok: false; status: number; message: string }> {
  const legacy = reviewStage.legacyKey;
  const moduleId =
    reviewStage.kartablModuleId ||
    (legacy ? TIMING_KARTABL_MODULE_BY_STAGE[legacy] : undefined) ||
    'timing_kartabl';
  return assertModuleWriteAccess(req, moduleId, TIMING_KARTABL_WRITE_DENIED_MESSAGE_FA);
}
