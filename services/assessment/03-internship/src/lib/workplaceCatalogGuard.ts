/**
 * Sanitize / status برای CRUD کاتالوگ بانک مراکز — بدون اعتماد به status کلاینت.
 */
export type WorkplaceCatalogStatus = 'active' | 'inactive';
export type WorkplaceCatalogStatusAction = 'ACTIVATE' | 'DEACTIVATE';

const NAME_MAX = 200;
const TEXT_MAX = 500;
const ADDRESS_MAX = 1000;
const PHONE_MAX = 40;

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export function resolveWorkplaceStatusAction(
  body: Record<string, unknown>,
): WorkplaceCatalogStatusAction | null {
  const raw = str(body.action || body.decision || body.statusAction).toUpperCase();
  if (raw === 'ACTIVATE' || raw === 'ENABLE' || raw === 'ACTIVE') return 'ACTIVATE';
  if (raw === 'DEACTIVATE' || raw === 'DISABLE' || raw === 'INACTIVE') return 'DEACTIVATE';
  const status = str(body.status).toLowerCase();
  if (status === 'active') return 'ACTIVATE';
  if (status === 'inactive') return 'DEACTIVATE';
  return null;
}

export function statusFromWorkplaceAction(action: WorkplaceCatalogStatusAction): WorkplaceCatalogStatus {
  return action === 'ACTIVATE' ? 'active' : 'inactive';
}

export function canTransitionWorkplaceStatus(
  fromStatus: string,
  toStatus: WorkplaceCatalogStatus,
): boolean {
  const from = str(fromStatus).toLowerCase() || 'active';
  if (from === toStatus) return true;
  if (from === 'active' && toStatus === 'inactive') return true;
  if (from === 'inactive' && toStatus === 'active') return true;
  // full_capacity و سایر وضعیت‌های قدیمی → فقط فعال/غیرفعال مجاز
  if (toStatus === 'active' || toStatus === 'inactive') return true;
  return false;
}

export type SanitizedWorkplaceWrite = {
  name: string;
  orgType: string;
  activityField: string;
  province: string;
  region: string;
  address: string;
  phone: string;
  orgIdentifier: string;
  mapLink: string;
  mapLat: string;
  mapLng: string;
  supervisorFirstName: string;
  supervisorLastName: string;
  supervisorNationalId: string;
  supervisorPhone: string;
  supervisorRole: string;
  majors: string[];
  capacityTotal: number;
  schoolOrgPathHint: string;
  ignoredClientStatus: unknown;
  ignoredBypass: unknown;
};

function cleanMajors(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const v = str(item).slice(0, 80);
    if (!v || seen.has(v)) continue;
    seen.add(v);
    out.push(v);
    if (out.length >= 20) break;
  }
  return out;
}

function normalizeOrgType(raw: unknown): string {
  const v = str(raw).toLowerCase();
  if (v === 'private' || v === 'خصوصی') return 'private';
  if (v === 'public' || v === 'governmental' || v === 'دولتی' || v === 'government') return 'public';
  return v || 'private';
}

export function sanitizeWorkplaceWriteBody(body: Record<string, unknown>): SanitizedWorkplaceWrite {
  const capacityRaw = Number(body.capacityTotal ?? body.capacity_total ?? 1);
  const capacityTotal =
    Number.isFinite(capacityRaw) && capacityRaw > 0 ? Math.min(Math.trunc(capacityRaw), 9999) : 1;

  return {
    name: str(body.name || body.orgName).slice(0, NAME_MAX),
    orgType: normalizeOrgType(body.orgType || body.org_type),
    activityField: str(body.activityField || body.activity_field).slice(0, TEXT_MAX),
    province: str(body.province).slice(0, TEXT_MAX),
    region: str(body.region).slice(0, TEXT_MAX),
    address: str(body.address || body.orgAddress).slice(0, ADDRESS_MAX),
    phone: str(body.phone || body.orgPhone).slice(0, PHONE_MAX),
    orgIdentifier: str(body.orgIdentifier || body.org_identifier).slice(0, TEXT_MAX),
    mapLink: str(body.mapLink || body.map_link).slice(0, TEXT_MAX),
    mapLat: str(body.mapLat || body.map_lat).slice(0, 40),
    mapLng: str(body.mapLng || body.map_lng).slice(0, 40),
    supervisorFirstName: str(body.supervisorFirstName || body.supervisor_first_name).slice(0, TEXT_MAX),
    supervisorLastName: str(body.supervisorLastName || body.supervisor_last_name).slice(0, TEXT_MAX),
    supervisorNationalId: str(
      body.supervisorNationalId || body.supervisor_national_id,
    ).slice(0, 20),
    supervisorPhone: str(body.supervisorPhone || body.supervisor_phone).slice(0, PHONE_MAX),
    supervisorRole: str(body.supervisorRole || body.supervisor_role).slice(0, TEXT_MAX),
    majors: cleanMajors(body.majors),
    capacityTotal,
    schoolOrgPathHint: str(body.schoolOrgPath || body.school_org_path),
    ignoredClientStatus: body.status,
    ignoredBypass: body._bypass ?? body.gateOk ?? body.isLocked,
  };
}

export function validateWorkplaceWriteRequired(
  clean: SanitizedWorkplaceWrite,
): { ok: true } | { ok: false; message: string } {
  if (!clean.name) return { ok: false, message: 'نام مرکز الزامی است.' };
  if (!clean.province) return { ok: false, message: 'استان الزامی است.' };
  if (!clean.region) return { ok: false, message: 'منطقه الزامی است.' };
  return { ok: true };
}
