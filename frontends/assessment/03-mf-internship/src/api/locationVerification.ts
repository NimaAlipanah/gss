import { APP_API_BASE } from './config';
import { toAsciiDigits } from '../utils/persianDigits';

export type InternshipLocationReceiptVerifyResult = {
  verificationStatus: 'VERIFIED' | 'TAMPERED' | 'NOT_FOUND' | 'NOT_APPROVED' | string;
  documentType: 'location_receipt';
  locationReceipt?: {
    registrationId: string;
    approvalCode: string;
    status: string;
    statusFa: string;
    studentName: string;
    nationalId: string;
    school: string;
    province: string;
    region: string;
    schoolLocalId: string | null;
    orgName: string;
    orgTypeFa: string;
    approvalModeFa: string;
    orgAddress: string;
    supervisorName: string;
    managerName: string;
    managerDecisionAt: string | null;
    grade: string;
    major: string;
  };
};

export type InternshipLocationReceiptVerifyHistoryItem = {
  id: string;
  query_type: string;
  approval_code: string | null;
  result_status: string;
  resolved_registration_id: string | null;
  created_at: string;
  location_status: string | null;
  school: string | null;
  student_name: string | null;
};

const BASE = `${APP_API_BASE}/location-receipts`;

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    ...init,
  });
  const body = (await res.json().catch(() => ({}))) as { ok?: boolean; data?: T; message?: string };
  if (!res.ok || body.ok === false) {
    throw new Error(body.message || res.statusText || 'خطا در ارتباط با سرویس');
  }
  return body.data as T;
}

export function isLocationReceiptQrPayload(raw: string): boolean {
  const text = String(raw || '').trim();
  if (!text.startsWith('{')) return false;
  try {
    const obj = JSON.parse(text) as Record<string, unknown>;
    const type = String(obj.type ?? obj.نوع ?? '').trim();
    if (type === 'internship_location' || type === 'رسید_محل_کارورزی') return true;
    if (obj.کد_تایید != null || obj.شناسه != null) return true;
    const code = String(obj.approvalCode ?? '').trim();
    return code.startsWith('LOC-');
  } catch {
    return false;
  }
}

function normalizeReceiptQueryCode(input: unknown): string {
  return toAsciiDigits(input)
    .trim()
    .toUpperCase()
    .replace(/[\u200c\u200f\u202a-\u202e]/g, '')
    .replace(/\s+/g, '');
}

export function isLocationApprovalCode(code: string): boolean {
  return /^LOC-/i.test(normalizeReceiptQueryCode(code));
}

function normalizeVerifyPayload(payload: {
  approvalCode?: string;
  trackingCode?: string;
  permitNumber?: string;
  qrPayload?: string;
}) {
  const next = { ...payload };
  const code = normalizeReceiptQueryCode(
    next.approvalCode || next.trackingCode || next.permitNumber || '',
  );
  if (code) {
    next.approvalCode = code;
    next.trackingCode = code;
    next.permitNumber = code;
  }
  return next;
}

async function fetchVerifyJson<T>(url: string, init?: RequestInit): Promise<T> {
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

export async function verifyInternshipLocationReceipt(payload: {
  approvalCode?: string;
  trackingCode?: string;
  permitNumber?: string;
  qrPayload?: string;
}): Promise<InternshipLocationReceiptVerifyResult> {
  return fetchVerifyJson(`${BASE}/verify`, {
    method: 'POST',
    body: JSON.stringify(normalizeVerifyPayload(payload)),
  });
}

export async function fetchInternshipLocationReceiptVerifyHistory(
  limit = 20,
  offset = 0,
): Promise<{
  items: InternshipLocationReceiptVerifyHistoryItem[];
  meta: { limit: number; offset: number; count: number };
}> {
  const sp = new URLSearchParams({ limit: String(limit), offset: String(offset) });
  return fetchJson(`${BASE}/verify/history?${sp.toString()}`);
}
