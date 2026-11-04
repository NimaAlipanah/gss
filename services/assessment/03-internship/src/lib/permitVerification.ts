import crypto from 'node:crypto';

export type InternshipPermitQrPayload = {
  v: 1;
  caseId: string;
  itemId: string;
  permitNumber: string;
  schoolLocalId: string;
  sig: string;
};

const QR_SECRET = String(
  process.env.INTERNSHIP_PERMIT_QR_SECRET ||
    process.env.INTERNSHIP_DB_PASSWORD ||
    'internship-permit-verify-secret',
);

function toAsciiDigits(input: unknown): string {
  return String(input ?? '')
    .replace(/[۰-۹]/g, (ch) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(ch)))
    .replace(/[٠-٩]/g, (ch) => String(ch.charCodeAt(0) - 0x0660));
}

export function normalizePermitNumber(input: unknown): string {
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

function signatureBase(
  caseId: string,
  itemId: string,
  permitNumber: string,
  schoolLocalId: string,
): string {
  return `${caseId}|${itemId}|${permitNumber}|${schoolLocalId}`;
}

export function signPermitComposite(
  caseId: string,
  itemId: string,
  permitNumber: string,
  schoolLocalId: string,
): string {
  return crypto
    .createHmac('sha256', QR_SECRET)
    .update(signatureBase(caseId, itemId, permitNumber, schoolLocalId))
    .digest('hex')
    .slice(0, 24)
    .toUpperCase();
}

export function buildPermitQrPayload(input: {
  caseId: string;
  itemId: string;
  permitNumber: string;
  schoolLocalId: string;
}): InternshipPermitQrPayload {
  const caseId = String(input.caseId || '').trim();
  const itemId = String(input.itemId || '').trim();
  const permitNumber = normalizePermitNumber(input.permitNumber);
  const schoolLocalId = normalizeSchoolLocalId(input.schoolLocalId);
  return {
    v: 1,
    caseId,
    itemId,
    permitNumber,
    schoolLocalId,
    sig: signPermitComposite(caseId, itemId, permitNumber, schoolLocalId),
  };
}

export function verifyPermitQrPayload(payload: Partial<InternshipPermitQrPayload>): boolean {
  const caseId = String(payload.caseId || '').trim();
  const itemId = String(payload.itemId || '').trim();
  const permitNumber = normalizePermitNumber(payload.permitNumber);
  const schoolLocalId = normalizeSchoolLocalId(payload.schoolLocalId);
  const sig = String(payload.sig || '').trim().toUpperCase();
  if (!caseId || !itemId || !permitNumber || !schoolLocalId || !sig) return false;
  return signPermitComposite(caseId, itemId, permitNumber, schoolLocalId) === sig;
}

export function encodePermitQrPayload(payload: InternshipPermitQrPayload): string {
  return JSON.stringify(payload);
}

export function tryParsePermitQrPayload(raw: unknown): InternshipPermitQrPayload | null {
  if (raw == null) return null;
  const text = String(raw).trim();
  if (!text) return null;
  try {
    const obj = JSON.parse(text) as Partial<InternshipPermitQrPayload>;
    if (Number(obj.v) !== 1) return null;
    const caseId = String(obj.caseId || '').trim();
    const itemId = String(obj.itemId || '').trim();
    const permitNumber = normalizePermitNumber(obj.permitNumber);
    const schoolLocalId = normalizeSchoolLocalId(obj.schoolLocalId);
    const sig = String(obj.sig || '').trim().toUpperCase();
    if (!caseId || !itemId || !permitNumber || !schoolLocalId || !sig) return null;
    return { v: 1, caseId, itemId, permitNumber, schoolLocalId, sig };
  } catch {
    return null;
  }
}
