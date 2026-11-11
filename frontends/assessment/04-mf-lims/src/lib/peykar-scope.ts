import type { Inquiry, PeykarSyncLog, PeykarSyncStatus } from "@/types";

const ERROR_STATUSES: PeykarSyncStatus[] = ["FAILED", "INCOMPLETE_INPUT"];

export function isPeykarErrorStatus(status: PeykarSyncStatus): boolean {
  return ERROR_STATUSES.includes(status);
}

/**
 * دامنه کارشناس برای خطاهای پرگار:
 * — پرونده تخصیص‌یافته به خودش
 * — یا بدون مسئول در استان حوزه
 * — لاگ بدون inquiry متناظر: fail-closed (مخفی)
 */
export function isPeykarLogInExpertScope(
  log: PeykarSyncLog,
  inquiries: Inquiry[],
  expertId: string,
  expertProvince?: string,
): boolean {
  if (!isPeykarErrorStatus(log.status) || log.manually_handled) return false;
  const inquiry = inquiries.find((i) => i.id === log.inquiry_id);
  if (!inquiry || inquiry.is_archived) return false;
  if (inquiry.assigned_expert_id === expertId) return true;
  if (!inquiry.assigned_expert_id) {
    if (expertProvince && inquiry.province !== expertProvince) return false;
    return true;
  }
  return false;
}

export function filterPeykarLogsForExpert(
  logs: PeykarSyncLog[],
  inquiries: Inquiry[],
  expertId: string,
  expertProvince?: string,
): PeykarSyncLog[] {
  return logs.filter((log) =>
    isPeykarLogInExpertScope(log, inquiries, expertId, expertProvince),
  );
}

/** پرچم غیرمسدودکننده روی ردیف کارتابل */
export function inquiryHasPeykarError(inquiry: Inquiry): boolean {
  return isPeykarErrorStatus(inquiry.peykar_sync_status);
}
