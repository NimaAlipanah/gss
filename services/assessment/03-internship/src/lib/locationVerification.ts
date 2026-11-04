import crypto from 'node:crypto';

export type InternshipLocationQrPayload = {
  v: 1;
  registrationId: string;
  approvalCode: string;
  schoolLocalId: string;
  sig: string;
};

const QR_SECRET = String(
  process.env.INTERNSHIP_LOCATION_QR_SECRET ||
    process.env.INTERNSHIP_PERMIT_QR_SECRET ||
    process.env.INTERNSHIP_DB_PASSWORD ||
    'internship-location-verify-secret',
);

function toAsciiDigits(input: unknown): string {
  return String(input ?? '')
    .replace(/[۰-۹]/g, (ch) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(ch)))
    .replace(/[٠-٩]/g, (ch) => String(ch.charCodeAt(0) - 0x0660));
}

export function normalizeApprovalCode(input: unknown): string {
  return toAsciiDigits(input)
    .trim()
    .toUpperCase()
    .replace(/[\u200c\u200f\u202a-\u202e]/g, '')
    .replace(/\s+/g, '');
}

export function normalizeSchoolLocalId(input: unknown): string {
  return String(input ?? '')
    .replace(/[۰-۹]/g, (ch) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(ch)))
    .replace(/[٠-٩]/g, (ch) => String(ch.charCodeAt(0) - 0x0660))
    .replace(/\D/g, '');
}

function signatureBase(registrationId: string, approvalCode: string, schoolLocalId: string): string {
  return `${registrationId}|${approvalCode}|${schoolLocalId}`;
}

export function signLocationComposite(
  registrationId: string,
  approvalCode: string,
  schoolLocalId: string,
): string {
  return crypto
    .createHmac('sha256', QR_SECRET)
    .update(signatureBase(registrationId, approvalCode, schoolLocalId))
    .digest('hex')
    .slice(0, 24)
    .toUpperCase();
}

export function buildLocationQrPayload(input: {
  registrationId: string;
  approvalCode: string;
  schoolLocalId: string;
}): InternshipLocationQrPayload {
  const registrationId = String(input.registrationId || '').trim();
  const approvalCode = normalizeApprovalCode(input.approvalCode);
  const schoolLocalId = normalizeSchoolLocalId(input.schoolLocalId);
  return {
    v: 1,
    registrationId,
    approvalCode,
    schoolLocalId,
    sig: signLocationComposite(registrationId, approvalCode, schoolLocalId),
  };
}

export function verifyLocationQrPayload(payload: Partial<InternshipLocationQrPayload>): boolean {
  const registrationId = String(payload.registrationId || '').trim();
  const approvalCode = normalizeApprovalCode(payload.approvalCode);
  const schoolLocalId = normalizeSchoolLocalId(payload.schoolLocalId);
  const sig = String(payload.sig || '').trim().toUpperCase();
  if (!registrationId || !approvalCode || !schoolLocalId || !sig) return false;
  return signLocationComposite(registrationId, approvalCode, schoolLocalId) === sig;
}

/** QR با کلیدهای فارسی برای چاپ رسید */
export function encodeLocationQrPayload(payload: InternshipLocationQrPayload): string {
  return JSON.stringify({
    نسخه: payload.v,
    نوع: 'رسید_محل_کارورزی',
    شناسه: payload.registrationId,
    کد_تایید: payload.approvalCode,
    کد_مدرسه: payload.schoolLocalId,
    امضا: payload.sig,
  });
}

type LegacyLocationQr = {
  type?: string;
  id?: string;
  code?: string;
};

function readLegacyQr(obj: Record<string, unknown>): LegacyLocationQr | null {
  const type = String(obj.type ?? obj.نوع ?? '').trim();
  const id = String(obj.id ?? obj.شناسه ?? '').trim();
  const code = normalizeApprovalCode(obj.code ?? obj.کد_تایید);
  if (type === 'internship_location' || type === 'رسید_محل_کارورزی') {
    if (!id && !code) return null;
    return { type, id, code };
  }
  return null;
}

export function tryParseLocationQrPayload(raw: unknown): InternshipLocationQrPayload | null {
  if (raw == null) return null;
  const text = String(raw).trim();
  if (!text) return null;
  try {
    const obj = JSON.parse(text) as Record<string, unknown>;
    const legacy = readLegacyQr(obj);
    if (legacy) {
      const registrationId = String(legacy.id || '').trim();
      const approvalCode = normalizeApprovalCode(legacy.code);
      if (!registrationId && !approvalCode) return null;
      return {
        v: 1,
        registrationId,
        approvalCode,
        schoolLocalId: '',
        sig: '',
      };
    }

    const v = Number(obj.v ?? obj.نسخه);
    if (v !== 1) return null;
    const registrationId = String(obj.registrationId ?? obj.شناسه ?? '').trim();
    const approvalCode = normalizeApprovalCode(obj.approvalCode ?? obj.کد_تایید);
    const schoolLocalId = normalizeSchoolLocalId(obj.schoolLocalId ?? obj.کد_مدرسه);
    const sig = String(obj.sig ?? obj.امضا ?? '').trim().toUpperCase();
    if (!registrationId || !approvalCode) return null;
    return { v: 1, registrationId, approvalCode, schoolLocalId, sig };
  } catch {
    return null;
  }
}

export function isLegacyUnsignedLocationQr(payload: InternshipLocationQrPayload): boolean {
  return !payload.sig && !payload.schoolLocalId;
}
