/**
 * فرم مرجع رضایت‌نامه محل کارورزی (ستاد) — متادیتای فایل روی fava در app_config.
 */
import { query } from '../db/index.js';

export const INTERNSHIP_CONSENT_LOCATION_TEMPLATE_CONFIG_KEY =
  'hq_internship_consent_location_template';

export type InternshipConsentLocationTemplate = {
  name: string;
  size: number;
  mimeType: string;
  url: string;
  storageKey?: string;
  favaDrivePath?: string;
  updatedAt?: string;
  updatedBy?: string;
};

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export function mergeConsentLocationTemplateFromDb(
  raw: unknown,
): InternshipConsentLocationTemplate | null {
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as Record<string, unknown>;
  const url = str(row.url);
  if (!url) return null;
  return {
    name: str(row.name) || 'consent.pdf',
    size: Number(row.size) || 0,
    mimeType: str(row.mimeType) || str(row.type) || 'application/pdf',
    url,
    storageKey: str(row.storageKey) || undefined,
    favaDrivePath: str(row.favaDrivePath) || undefined,
    updatedAt: str(row.updatedAt) || undefined,
    updatedBy: str(row.updatedBy) || undefined,
  };
}

export function parseConsentLocationTemplatePayload(
  body: unknown,
  updatedBy?: string,
): InternshipConsentLocationTemplate | null {
  if (body === null) return null;
  if (!body || typeof body !== 'object') {
    throw new Error('بدنهٔ نامعتبر برای فرم مرجع رضایت‌نامه.');
  }
  const row = body as Record<string, unknown>;
  const url = str(row.url);
  if (!url) {
    throw new Error('آدرس فایل فرم مرجع الزامی است.');
  }
  const mimeType = str(row.mimeType) || str(row.type) || 'application/pdf';
  if (mimeType.toLowerCase() !== 'application/pdf') {
    throw new Error('فرم مرجع رضایت‌نامه باید PDF باشد.');
  }
  return {
    name: str(row.name) || 'consent.pdf',
    size: Math.max(0, Number(row.size) || 0),
    mimeType,
    url,
    storageKey: str(row.storageKey) || undefined,
    favaDrivePath: str(row.favaDrivePath) || undefined,
    updatedAt: new Date().toISOString(),
    updatedBy: str(row.updatedBy) || str(updatedBy) || undefined,
  };
}

export async function saveConsentLocationTemplateToDb(
  payload: InternshipConsentLocationTemplate,
): Promise<void> {
  await query(
    `INSERT INTO internship.app_config (config_key, config_data, description, is_active)
     VALUES ($1, $2::jsonb, $3, true)
     ON CONFLICT (config_key)
     DO UPDATE SET config_data = EXCLUDED.config_data, updated_at = NOW(), is_active = true`,
    [
      INTERNSHIP_CONSENT_LOCATION_TEMPLATE_CONFIG_KEY,
      JSON.stringify(payload),
      'فرم مرجع رضایت‌نامه محل کارورزی (ستاد)',
    ],
  );
}

export async function deleteConsentLocationTemplateFromDb(): Promise<void> {
  await query(
    `UPDATE internship.app_config
     SET is_active = false, updated_at = NOW()
     WHERE config_key = $1`,
    [INTERNSHIP_CONSENT_LOCATION_TEMPLATE_CONFIG_KEY],
  );
}
