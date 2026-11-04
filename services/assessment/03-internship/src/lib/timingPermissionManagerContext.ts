import type { AuthenticatedRequest } from '../middleware/auth.js';
import { fetchOrganNamesByPathsMap } from './baseEntityClient.js';
import { expertOrgPathFromRequest } from './internshipExpertTerritory.js';
import { resolveManagerDisplayName } from './locationApprovalPresentation.js';
import {
  normalizeOrgPath,
  provincePathFromOrgPath,
  regionPathFromOrgPath,
} from './orgPath.js';
import { activeSchoolOrgPath, isSchoolLevelStaffSession } from './schoolRoster.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export type TimingPermissionManagerContext = {
  managerName: string;
  school: string;
  region: string;
  province: string;
  schoolOrgPath: string;
};

/**
 * فیلدهای نمایشی/territory مدیر — فقط از session و org path سرور.
 * body.client (managerName/school/region/province) نادیده گرفته می‌شود.
 * برای مدیر مدرسه همان مسیر فعالِ scope=mine (`activeSchoolOrgPath`) استفاده می‌شود.
 */
export async function resolveTimingPermissionManagerContext(
  req: AuthenticatedRequest,
): Promise<TimingPermissionManagerContext> {
  const schoolOrgPath = isSchoolLevelStaffSession(req)
    ? activeSchoolOrgPath(req) || expertOrgPathFromRequest(req)
    : expertOrgPathFromRequest(req);
  const managerUserId = str(req.user?.id);
  const managerName = await resolveManagerDisplayName(managerUserId, {
    managerName: str(req.headers['x-user-name']),
  });

  let school = '';
  let region = '';
  let province = '';

  if (schoolOrgPath) {
    const regionPath = regionPathFromOrgPath(schoolOrgPath);
    const provincePath = provincePathFromOrgPath(schoolOrgPath);
    const lookupPaths = [
      schoolOrgPath,
      ...(regionPath ? [regionPath] : []),
      ...(provincePath ? [provincePath] : []),
    ];
    const names = await fetchOrganNamesByPathsMap(req, lookupPaths);
    school = str(names[schoolOrgPath]);
    if (regionPath) region = str(names[regionPath]);
    if (provincePath) province = str(names[provincePath]);
  }

  return {
    managerName,
    school,
    region,
    province,
    schoolOrgPath: normalizeOrgPath(schoolOrgPath),
  };
}
