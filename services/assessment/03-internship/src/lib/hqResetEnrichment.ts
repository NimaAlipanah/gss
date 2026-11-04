/**
 * غنی‌سازی فهرست ریست HQ — نام/کد ملی مدیر و کد/نام مدرسه از base-entity.
 */
import type { AuthenticatedRequest } from '../middleware/auth.js';
import {
  fetchOrganLocalIdsByPaths,
  fetchOrganNamesByPaths,
  fetchPersonBriefsByRandIds,
  resolveSchoolOrgPathsForManagers,
} from './entityContactLookup.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function schoolOrgPathFromRow(row: Record<string, unknown>): string {
  return str(row.school_org_path);
}

function managerIdFromRow(row: Record<string, unknown>): string {
  return str(row.manager_user_id) || str(row.manager_id);
}

async function buildSchoolMetaIndex(rows: Record<string, unknown>[]) {
  const managerIds = rows.map(managerIdFromRow).filter(Boolean);
  const managerSchoolPaths = await resolveSchoolOrgPathsForManagers(managerIds);

  const orgPaths = new Set<string>();
  for (const row of rows) {
    const fromForm = schoolOrgPathFromRow(row);
    if (fromForm) orgPaths.add(fromForm);
    const mid = managerIdFromRow(row);
    const fromManager = mid ? managerSchoolPaths.get(mid) : '';
    if (fromManager) orgPaths.add(fromManager);
  }

  const pathList = [...orgPaths];
  const [localIdByPath, nameByPath] = await Promise.all([
    fetchOrganLocalIdsByPaths(pathList),
    fetchOrganNamesByPaths(pathList),
  ]);

  return { managerSchoolPaths, localIdByPath, nameByPath };
}

function resolveSchoolOrgPathForRow(
  row: Record<string, unknown>,
  managerSchoolPaths: Map<string, string>,
): string {
  const fromForm = schoolOrgPathFromRow(row);
  if (fromForm) return fromForm;
  const mid = managerIdFromRow(row);
  return mid ? str(managerSchoolPaths.get(mid)) : '';
}

export async function enrichHqResetPermitRows(
  _req: AuthenticatedRequest,
  rows: Record<string, unknown>[],
): Promise<void> {
  if (!rows.length) return;

  const managerIds = rows.map((r) => str(r.manager_user_id)).filter(Boolean);
  const personBriefs = await fetchPersonBriefsByRandIds(managerIds);
  const { managerSchoolPaths, localIdByPath, nameByPath } = await buildSchoolMetaIndex(rows);

  for (const row of rows) {
    const mid = str(row.manager_user_id);
    const brief = mid ? personBriefs.get(mid) : undefined;
    if (brief) {
      row.manager_name = brief.displayName;
      row.manager_national_code = brief.nationalCode;
    } else if (mid && !str(row.manager_name)) {
      row.manager_name = mid;
    }

    const orgPath = resolveSchoolOrgPathForRow(row, managerSchoolPaths);
    if (orgPath) {
      row.school_org_path = orgPath;
      if (!str(row.school_code_display)) {
        row.school_code_display = localIdByPath.get(orgPath) || row.school_code_display;
      }
      if (!str(row.school)) {
        row.school = nameByPath.get(orgPath) || row.school;
      }
    }
  }
}

export async function enrichHqResetCaseRows(
  _req: AuthenticatedRequest,
  rows: Record<string, unknown>[],
): Promise<void> {
  if (!rows.length) return;

  const managerIds = rows.map((r) => str(r.manager_id)).filter(Boolean);
  const personBriefs = await fetchPersonBriefsByRandIds(managerIds);
  const { managerSchoolPaths, localIdByPath, nameByPath } = await buildSchoolMetaIndex(rows);

  for (const row of rows) {
    const mid = str(row.manager_id);
    const brief = mid ? personBriefs.get(mid) : undefined;
    if (brief) {
      row.manager_name = brief.displayName;
      row.manager_national_code = brief.nationalCode;
    } else if (mid && !str(row.manager_name)) {
      row.manager_name = mid;
    }

    const orgPath = resolveSchoolOrgPathForRow(row, managerSchoolPaths);
    if (orgPath) {
      row.school_org_path = orgPath;
      if (!str(row.school_code_display)) {
        row.school_code_display = localIdByPath.get(orgPath) || row.school_code_display;
      }
      if (!str(row.school)) {
        row.school = nameByPath.get(orgPath) || row.school;
      }
    }
  }
}
