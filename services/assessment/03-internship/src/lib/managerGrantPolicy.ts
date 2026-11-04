import { query } from '../db/index.js';
import {
  DEFAULT_MANAGER_CADRE_GRANT,
  INTERNSHIP_RUNTIME_POLICIES_CONFIG_KEY,
  isManagerCadreGrantOpen,
  mergeInternshipRuntimePoliciesFromDb,
  normalizeManagerCadreGrantParams,
  resolveManagerCadreGrantParams,
  type ManagerCadreGrantParams,
} from './internshipRuntimePolicies.js';

export async function loadManagerCadreGrantParams(): Promise<ManagerCadreGrantParams> {
  try {
    const r = await query<{ config_data: unknown }>(
      `SELECT config_data FROM internship.app_config
       WHERE config_key = $1 AND is_active = true LIMIT 1`,
      [INTERNSHIP_RUNTIME_POLICIES_CONFIG_KEY],
    );
    return resolveManagerCadreGrantParams(mergeInternshipRuntimePoliciesFromDb(r.rows[0]?.config_data));
  } catch {
    return normalizeManagerCadreGrantParams({}, DEFAULT_MANAGER_CADRE_GRANT);
  }
}

export const MANAGER_CADRE_GRANT_DISABLED_MESSAGE_FA =
  'افزودن دستی نیروی انسانی از تنظیمات زمان اجرا غیرفعال است.';

export const MANAGER_CADRE_GRANT_REMOVAL_DISABLED_MESSAGE_FA =
  'حذف نیروی انسانی دستی از تنظیمات زمان اجرا غیرفعال است.';

export const MANAGER_CADRE_GRANT_EDUCATIONAL_DISABLED_MESSAGE_FA =
  'افزودن دستی پرسنل آموزشی در تنظیمات زمان اجرا بسته است.';

export const MANAGER_CADRE_GRANT_ADMINISTRATIVE_DISABLED_MESSAGE_FA =
  'افزودن دستی عامل اداری در تنظیمات زمان اجرا بسته است.';

export function managerCadreGrantKindBlock(
  params: ManagerCadreGrantParams,
  cadreKind: 'educational' | 'administrative',
): string | null {
  if (!isManagerCadreGrantOpen(params)) return MANAGER_CADRE_GRANT_DISABLED_MESSAGE_FA;
  if (cadreKind === 'educational' && params.allowEducational !== true) {
    return MANAGER_CADRE_GRANT_EDUCATIONAL_DISABLED_MESSAGE_FA;
  }
  if (cadreKind === 'administrative' && params.allowAdministrative !== true) {
    return MANAGER_CADRE_GRANT_ADMINISTRATIVE_DISABLED_MESSAGE_FA;
  }
  return null;
}
