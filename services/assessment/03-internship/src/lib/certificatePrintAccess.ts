/**
 * منطق خالص دسترسی چاپ گواهی — بدون import از DB/service تا تست واحد شکننده نشود.
 */

export type CertificatePrintAccessDecisionInput = {
  userId: string;
  certificateStudentUserId: string;
  certificateStatus: string;
  isSchoolStaff: boolean;
  activeSchoolOrgPath: string;
  certificateSchoolOrgPath: string;
  monitoringCoversSchool: boolean;
};

/** منطق خالص دسترسی چاپ/print-data — برای تست IDOR بدون DB. */
export function evaluateCertificatePrintAccessDecision(
  input: CertificatePrintAccessDecisionInput,
): { ok: true } | { ok: false; status: number; code: string; message: string } {
  if (!input.userId) {
    return { ok: false, status: 401, code: 'UNAUTHENTICATED', message: 'عدم احراز هویت' };
  }
  if (input.certificateStatus !== 'issued') {
    return {
      ok: false,
      status: 409,
      code: 'CERTIFICATE_NOT_ISSUED',
      message: 'گواهی صادر نشده یا باطل شده است.',
    };
  }

  if (input.certificateStudentUserId === input.userId) return { ok: true };

  if (
    input.isSchoolStaff &&
    input.activeSchoolOrgPath &&
    input.activeSchoolOrgPath === input.certificateSchoolOrgPath
  ) {
    return { ok: true };
  }

  if (input.monitoringCoversSchool) return { ok: true };

  return { ok: false, status: 403, code: 'FORBIDDEN', message: 'دسترسی به گواهی مجاز نیست.' };
}
