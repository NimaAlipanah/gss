import type { AuthenticatedRequest } from '../middleware/auth.js';
import type { LocationRegistrationRow } from './locationRegistrationsRepo.js';
import { resolveManagerWorkplaceScope } from './internshipFormDataNormalize.js';
import { resolveSchoolWorkplaceSnapshot } from './schoolWorkplaceSnapshot.js';
import { fetchPersonBriefsByRandIds } from './entityContactLookup.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function fdStr(row: LocationRegistrationRow, key: string): string {
  const fd = row.form_data && typeof row.form_data === 'object' ? row.form_data : {};
  return str((fd as Record<string, unknown>)[key]);
}

export type WorkplaceLocationScope = 'inside_school' | 'outside_school';

export function resolveWorkplaceLocationScope(row: LocationRegistrationRow): WorkplaceLocationScope {
  return resolveManagerWorkplaceScope({
    workplaceLocationScope: fdStr(row, 'workplaceLocationScope'),
    placementMode: fdStr(row, 'placementMode'),
    orgType: row.org_type || fdStr(row, 'orgType'),
  });
}

export function isInsideSchoolLocation(row: LocationRegistrationRow): boolean {
  return resolveWorkplaceLocationScope(row) === 'inside_school';
}

export function locationApprovalModeFa(row: LocationRegistrationRow): string {
  return isInsideSchoolLocation(row) ? 'داخل هنرستان' : 'خارج هنرستان';
}

export function locationOrgTypeFa(row: LocationRegistrationRow): string {
  if (isInsideSchoolLocation(row)) return 'دولتی';
  const orgType = str(row.org_type || fdStr(row, 'orgType')).toLowerCase();
  if (orgType === 'governmental' || orgType === 'public') return 'دولتی';
  if (orgType === 'private') return 'خصوصی';
  if (orgType === 'school') return 'دولتی';
  return orgType ? orgType : '—';
}

function sanitizeOrgAddress(raw: string): string {
  const text = str(raw);
  if (!text) return '—';
  if (text.length > 280 || /Error:|removeChild|node_modules/i.test(text)) return '—';
  return text;
}

export async function resolveLocationOrgAddressForDisplay(
  row: LocationRegistrationRow,
  opts?: { req?: AuthenticatedRequest },
): Promise<string> {
  const inside = isInsideSchoolLocation(row);
  let address = fdStr(row, 'orgAddress');

  if (inside) {
    if (!address && opts?.req && row.school_org_path) {
      const snap = await resolveSchoolWorkplaceSnapshot(opts.req, row.school_org_path);
      address = str(snap?.orgAddress);
    }
    if (!address) {
      const territory = [row.province, row.region].filter(Boolean).join(' — ');
      address = [row.school ? `هنرستان ${row.school}` : row.school, territory].filter(Boolean).join('، ');
    }
  }

  return sanitizeOrgAddress(address);
}

export async function resolveManagerDisplayName(
  managerUserId: string,
  hints?: { managerName?: string },
): Promise<string> {
  const hinted = str(hints?.managerName);
  if (hinted) return hinted;
  const id = str(managerUserId);
  if (!id) return '';
  try {
    const briefs = await fetchPersonBriefsByRandIds([id]);
    return str(briefs.get(id)?.displayName);
  } catch {
    return '';
  }
}

export async function resolveLocationManagerName(row: LocationRegistrationRow): Promise<string> {
  const fromForm = fdStr(row, 'managerName');
  if (fromForm) return fromForm;
  return resolveManagerDisplayName(str(row.manager_decision_by || ''));
}
