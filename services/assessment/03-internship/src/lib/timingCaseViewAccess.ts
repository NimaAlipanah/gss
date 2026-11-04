import type { AuthenticatedRequest } from '../middleware/auth.js';
import { query } from '../db/index.js';
import { assertExpertTerritoryAllowed, resolveSchoolOrgPathForSubject } from './internshipExpertTerritory.js';
import { assertModuleViewAccess } from './internshipModuleAccess.js';
import { isInternshipAppManager } from './hqAccess.js';
import { activeSchoolOrgPath, isSchoolLevelStaffSession } from './schoolRoster.js';
import { isSchoolOrgPath } from './orgPath.js';
import { evaluateTimingCaseViewDecision } from './timingCaseViewDecision.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

const KARTABL_VIEW_MODULES = [
  'timing_kartabl',
  'timing_kartabl_province',
  'timing_kartabl_hq',
] as const;

async function caseHasPermitForSchool(caseId: string, schoolOrgPath: string): Promise<boolean> {
  const r = await query<{ ok: number }>(
    `SELECT 1 AS ok
     FROM internship.permit_requests pr
     WHERE pr.case_id = $1::uuid
       AND COALESCE(
         NULLIF(BTRIM(pr.form_data->>'schoolOrgPath'), ''),
         NULLIF(BTRIM(pr.form_data->>'school_org_path'), ''),
         ''
       ) = $2
     LIMIT 1`,
    [caseId, schoolOrgPath],
  );
  return r.rows.length > 0;
}

export async function assertTimingCaseViewAccess(
  req: AuthenticatedRequest,
  caseId: string,
  itemId?: string,
): Promise<{ ok: true } | { ok: false; status: number; message: string }> {
  if (isInternshipAppManager(req)) return { ok: true };

  const caseRes = await query<{
    manager_id: string;
    status: string;
    school_org_path: string | null;
    items: Array<{ id?: string; flowInstanceId?: string }>;
  }>(
    `SELECT manager_id, status, school_org_path, items
     FROM internship.timing_permission_cases
     WHERE id = $1 LIMIT 1`,
    [caseId],
  );
  const caseRow = caseRes.rows[0];
  if (!caseRow) {
    return { ok: false, status: 404, message: 'پرونده یافت نشد' };
  }

  const items = Array.isArray(caseRow.items) ? caseRow.items : [];
  const targetItem =
    items.find((it) => str(it.id) === str(itemId)) ||
    items[0];
  const resolvedItemId = str(targetItem?.id);
  const instanceId = targetItem?.flowInstanceId ? str(targetItem.flowInstanceId) : undefined;

  let schoolOrgPath = '';
  if (resolvedItemId) {
    schoolOrgPath = await resolveSchoolOrgPathForSubject(caseId, resolvedItemId, instanceId);
  }
  const caseSchoolOrgPath = str(caseRow.school_org_path) || schoolOrgPath;

  const userId = str(req.user?.id);
  const activePath = isSchoolLevelStaffSession(req) ? activeSchoolOrgPath(req) : '';
  const hasPermitForActiveSchool =
    activePath && isSchoolOrgPath(activePath)
      ? await caseHasPermitForSchool(caseId, activePath)
      : false;

  const timingView = await assertModuleViewAccess(req, 'timing_permission');
  const hasTimingPermissionView = timingView.ok;

  let expertTerritoryOk = false;
  for (const stage of ['region', 'province', 'hq'] as const) {
    if (caseSchoolOrgPath && assertExpertTerritoryAllowed(caseSchoolOrgPath, stage, req).ok) {
      expertTerritoryOk = true;
      break;
    }
  }

  let hasKartablView = false;
  if (expertTerritoryOk) {
    for (const moduleId of KARTABL_VIEW_MODULES) {
      const kartabl = await assertModuleViewAccess(req, moduleId);
      if (kartabl.ok) {
        hasKartablView = true;
        break;
      }
    }
  }

  return evaluateTimingCaseViewDecision({
    userId,
    isAppManager: false,
    isSchoolStaff: isSchoolLevelStaffSession(req),
    activeSchoolOrgPath: activePath,
    caseManagerId: str(caseRow.manager_id),
    caseStatus: str(caseRow.status),
    caseSchoolOrgPath,
    hasPermitForActiveSchool,
    hasTimingPermissionView,
    expertTerritoryOk,
    hasKartablView,
  });
}
