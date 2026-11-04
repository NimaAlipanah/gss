/**
 * نوع مدرسه و جنسیت مرکز برای ویو HRM — از organ سرور، نه از کلاینت.
 */
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { fetchOrganDetailsByPathsMap } from './baseEntityClient.js';
import { normalizeOrgPath } from './orgPath.js';
import {
  schoolStudentGenderFromOrganDetails,
  type SchoolStudentGenderCode,
} from './schoolOrganGender.js';
import {
  schoolOwnershipFromOrgan,
  type SchoolOwnership,
} from './schoolOrganizationOwnership.js';

export type SchoolHrmExportSnapshot = {
  schoolOwnership: SchoolOwnership;
  organizationTypeId: number | null;
  schoolGender: SchoolStudentGenderCode | '';
};

export async function resolveSchoolHrmExportSnapshot(
  req: AuthenticatedRequest,
  schoolOrgPath: string,
): Promise<SchoolHrmExportSnapshot | null> {
  const path = normalizeOrgPath(schoolOrgPath);
  if (!path) return null;
  try {
    const details = await fetchOrganDetailsByPathsMap(req, [path]);
    const organ = details[path] || details[normalizeOrgPath(path)];
    if (!organ || typeof organ !== 'object') return null;
    const ownership = schoolOwnershipFromOrgan(organ);
    return {
      schoolOwnership: ownership.schoolOwnership,
      organizationTypeId: ownership.organizationTypeId,
      schoolGender: schoolStudentGenderFromOrganDetails(organ) || '',
    };
  } catch (err) {
    console.warn('[school-hrm-export] organ snapshot failed', {
      path,
      err: err instanceof Error ? err.message : String(err),
    });
    return null;
  }
}
