import { isSchoolOrgPath } from './orgPath.js';
import { timingCaseVisibleInSchoolMineScope } from './timingPermissionMineSchoolScope.js';

export type TimingCaseViewDecisionInput = {
  userId: string;
  isAppManager: boolean;
  isSchoolStaff: boolean;
  activeSchoolOrgPath: string;
  caseManagerId: string;
  caseStatus: string;
  caseSchoolOrgPath: string;
  hasPermitForActiveSchool: boolean;
  hasTimingPermissionView: boolean;
  expertTerritoryOk: boolean;
  hasKartablView: boolean;
};

/** منطق خالص دسترسی خواندن پروندهٔ timing — برای تست امنیتی (مثلاً TC-INT-XCUT-090). */
export function evaluateTimingCaseViewDecision(
  input: TimingCaseViewDecisionInput,
): { ok: true } | { ok: false; status: number; message: string } {
  if (input.isAppManager) return { ok: true };

  if (input.userId && input.userId === input.caseManagerId && input.hasTimingPermissionView) {
    if (input.isSchoolStaff && input.activeSchoolOrgPath && isSchoolOrgPath(input.activeSchoolOrgPath)) {
      if (
        timingCaseVisibleInSchoolMineScope({
          status: input.caseStatus,
          schoolOrgPath: input.caseSchoolOrgPath,
          activeSchoolOrgPath: input.activeSchoolOrgPath,
          hasPermitForActiveSchool: input.hasPermitForActiveSchool,
        })
      ) {
        return { ok: true };
      }
    } else if (!input.isSchoolStaff) {
      return { ok: true };
    }
  }

  if (input.expertTerritoryOk && input.hasKartablView) {
    return { ok: true };
  }

  return { ok: false, status: 403, message: 'دسترسی به این پرونده مجاز نیست.' };
}
