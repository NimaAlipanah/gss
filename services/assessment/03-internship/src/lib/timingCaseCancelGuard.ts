import { query } from '../db/index.js';
import type { PermissionItem } from './workflow.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export type TimingCaseCancelGuardResult = { ok: true } | { ok: false; message: string };

/** بررسی سریع روی آیتم‌های پرونده — بدون DB */
export function evaluateTimingCaseCancelBlocked(
  items: PermissionItem[],
  caseStatus?: string,
): TimingCaseCancelGuardResult {
  const status = str(caseStatus).toLowerCase();
  if (status === 'approved') {
    return { ok: false, message: 'پروندهٔ تأییدشده قابل لغو نیست.' };
  }

  for (const item of items) {
    if (str(item.state) === 'approved_final') {
      return { ok: false, message: 'حداقل یک مجوز صادر شده است و پرونده قابل لغو نیست.' };
    }
    if (item.isLocked && str(item.permitNumber)) {
      return { ok: false, message: 'مجوز صادرشده در این پرونده وجود دارد و لغو مجاز نیست.' };
    }
  }

  return { ok: true };
}

export async function assertTimingCaseCancelAllowed(input: {
  caseId: string;
  items: PermissionItem[];
  caseStatus?: string;
}): Promise<TimingCaseCancelGuardResult> {
  const local = evaluateTimingCaseCancelBlocked(input.items, input.caseStatus);
  if (!local.ok) return local;

  const issued = await query<{ c: number }>(
    `SELECT COUNT(*)::int AS c FROM internship.permit_requests
     WHERE case_id = $1::uuid AND UPPER(BTRIM(status)) = 'ISSUED'`,
    [input.caseId],
  );
  if ((issued.rows[0]?.c ?? 0) > 0) {
    return { ok: false, message: 'حداقل یک مجوز با وضعیت صادرشده ثبت شده و لغو مجاز نیست.' };
  }

  return { ok: true };
}
