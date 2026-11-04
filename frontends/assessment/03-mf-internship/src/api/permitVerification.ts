import { APP_API_BASE } from './config';
import { toAsciiDigits } from '../utils/persianDigits';

export type InternshipPermitPrintApproval = {
  stage: 'region' | 'province' | 'hq';
  stageLabelFa: string;
  reviewerName: string;
  decidedAt: string;
};

export type InternshipPermitPrintData = {
  caseId: string;
  itemId: string;
  permitNumber: string;
  issuedAt: string;
  status: string;
  caseTitle: string;
  caseDescription: string;
  managerName: string;
  school: string;
  province: string;
  region: string;
  schoolLocalId: string;
  schoolStageTypeLabel: string | null;
  academicYear: string;
  periodType: string;
  periodTypeFa: string;
  locationScope: string;
  locationScopeFa: string;
  courseRoute: string;
  major: string;
  majorBranch: string;
  grade: string;
  courseHours: number | null;
  planTitle: string;
  planDescription: string;
  planStartDate: string;
  planEndDate: string;
  qrPayload: string;
  verifyPagePath: string;
  approvals?: InternshipPermitPrintApproval[];
};

export type InternshipPermitVerifyResult = {
  verificationStatus: 'VERIFIED' | 'TAMPERED' | 'NOT_FOUND' | 'NOT_ISSUED' | string;
  permit?: {
    permitNumber: string | null;
    caseId: string;
    itemId: string;
    instanceId: string;
    status: string;
    school: string;
    province: string;
    region: string;
    periodType: string | null;
    periodTypeFa: string;
    locationScope: string | null;
    locationScopeFa: string;
    issuedAt: string | null;
    schoolLocalId: string | null;
    planTitle: string;
    grade: string;
    major: string;
  };
};

export type InternshipPermitVerifyHistoryItem = {
  id: string;
  query_type: string;
  permit_number: string | null;
  result_status: string;
  resolved_case_id: string | null;
  resolved_item_id: string | null;
  created_at: string;
  permit_status: string | null;
  school: string | null;
};

const BASE = `${APP_API_BASE}/permits`;

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    ...init,
  });
  const body = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    data?: T;
    message?: string;
  };
  if (res.ok && body.ok !== false) return body.data as T;
  if (body.data && typeof body.data === 'object' && 'verificationStatus' in body.data) {
    return body.data as T;
  }
  throw new Error(body.message || res.statusText || 'خطا در ارتباط با سرویس');
}

export async function fetchInternshipPermitPrintData(params: {
  caseId: string;
  itemId: string;
}): Promise<InternshipPermitPrintData> {
  const sp = new URLSearchParams({
    caseId: params.caseId,
    itemId: params.itemId,
  });
  return fetchJson(`${BASE}/print-data?${sp.toString()}`);
}

export async function verifyInternshipPermit(payload: {
  permitNumber?: string;
  trackingCode?: string;
  qrPayload?: string;
}): Promise<InternshipPermitVerifyResult> {
  const permitNumber = payload.permitNumber
    ? normalizePermitQueryCode(payload.permitNumber)
    : undefined;
  const trackingCode = payload.trackingCode
    ? normalizePermitQueryCode(payload.trackingCode)
    : undefined;
  return fetchJson(`${BASE}/verify`, {
    method: 'POST',
    body: JSON.stringify({
      ...payload,
      ...(permitNumber ? { permitNumber } : {}),
      ...(trackingCode ? { trackingCode } : {}),
    }),
  });
}

function normalizePermitQueryCode(input: string): string {
  return toAsciiDigits(input)
    .trim()
    .toUpperCase()
    .replace(/[\u200c\u200f\u202a-\u202e]/g, '')
    .replace(/\s+/g, '');
}

export async function fetchInternshipPermitVerifyHistory(
  limit = 20,
  offset = 0,
): Promise<{ items: InternshipPermitVerifyHistoryItem[]; meta: { limit: number; offset: number; count: number } }> {
  const sp = new URLSearchParams({ limit: String(limit), offset: String(offset) });
  return fetchJson(`${BASE}/verify/history?${sp.toString()}`);
}

export const PERMIT_VERIFICATION_MODULE_ID = 'permit_verification';

export function openInternshipPermitPrint(params: { caseId: string; itemId: string }) {
  window.dispatchEvent(
    new CustomEvent('internship:open-permit-print', {
      detail: { caseId: String(params.caseId), itemId: String(params.itemId) },
    }),
  );
}
