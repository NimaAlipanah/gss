import { query } from '../db/index.js';
import { normalizeCertificateNumber } from './certificateVerification.js';

export type OpenBadgePublicCertificate = {
  certificateId: string;
  certificateNumber: string;
  studentName: string;
  school: string;
  province: string;
  region: string;
  issuedAt: string;
  status: string;
  recipientSecret: string;
};

function str(v: unknown): string {
  return String(v ?? '').trim();
}

type LookupRow = {
  id: string;
  certificate_number: string;
  issued_at: string | Date;
  status: string;
  student_user_id: string;
  meta: Record<string, unknown> | null;
  student_name: string | null;
  school: string | null;
  province: string | null;
  region: string | null;
};

const PUBLIC_LOOKUP_SELECT = `SELECT c.id::text,
            c.certificate_number,
            c.issued_at,
            c.status,
            c.student_user_id,
            c.meta,
            g.student_name,
            oc.school,
            oc.province,
            oc.region
     FROM internship.student_internship_certificates c
     LEFT JOIN internship.class_student_grades g
       ON g.profile_id = c.profile_id
      AND g.student_user_id = c.student_user_id
     LEFT JOIN internship.operational_classes oc
       ON oc.id = c.operational_class_id`;

function mapLookupRow(row: LookupRow): OpenBadgePublicCertificate {
  const meta = row.meta && typeof row.meta === 'object' ? row.meta : {};
  return {
    certificateId: row.id,
    certificateNumber: str(row.certificate_number),
    studentName: str(row.student_name) || str(meta.studentName) || '—',
    school: str(row.school) || '—',
    province: str(row.province) || '—',
    region: str(row.region) || '—',
    issuedAt:
      row.issued_at instanceof Date
        ? row.issued_at.toISOString()
        : str(row.issued_at),
    status: str(row.status),
    /** فقط برای هش گیرنده Open Badge؛ در HTML عمومی نمایش داده نمی‌شود. */
    recipientSecret: str(row.student_user_id),
  };
}

export async function findOpenBadgePublicCertificate(
  certificateId: string,
): Promise<OpenBadgePublicCertificate | null> {
  const id = str(certificateId);
  if (!id) return null;
  const found = await query<LookupRow>(
    `${PUBLIC_LOOKUP_SELECT}
     WHERE c.id = $1::uuid
     LIMIT 1`,
    [id],
  );
  const row = found.rows[0];
  return row ? mapLookupRow(row) : null;
}

export async function findOpenBadgePublicCertificateByNumber(
  certificateNumber: string,
): Promise<OpenBadgePublicCertificate | null> {
  const num = normalizeCertificateNumber(certificateNumber);
  if (!num) return null;
  const found = await query<LookupRow>(
    `${PUBLIC_LOOKUP_SELECT}
     WHERE c.certificate_number = $1
     LIMIT 1`,
    [num],
  );
  const row = found.rows[0];
  return row ? mapLookupRow(row) : null;
}
