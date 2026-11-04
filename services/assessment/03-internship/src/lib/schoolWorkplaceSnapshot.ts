import type { AuthenticatedRequest } from '../middleware/auth.js';
import { fetchOrganDetailsByPathsMap, fetchOrganNamesByPathsMap } from './baseEntityClient.js';
import { normalizeOrgPath, provincePathFromOrgPath, regionPathFromOrgPath } from './orgPath.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function extractOrganContactFields(organ: Record<string, unknown>): {
  address: string;
  phone: string;
  localId: string;
  principalName: string;
} {
  const md = (organ.metadata && typeof organ.metadata === 'object'
    ? organ.metadata
    : {}) as Record<string, unknown>;
  const metaObj = (md.meta && typeof md.meta === 'object' ? md.meta : {}) as Record<string, unknown>;
  const contact = (md.contact && typeof md.contact === 'object' ? md.contact : {}) as Record<string, unknown>;
  const location = (contact.location && typeof contact.location === 'object'
    ? contact.location
    : {}) as Record<string, unknown>;
  const sida2 = ((organ.sida2 && typeof organ.sida2 === 'object'
    ? organ.sida2
    : md.sida2 && typeof md.sida2 === 'object'
      ? md.sida2
      : {}) as Record<string, unknown>);
  const sida = ((organ.sida && typeof organ.sida === 'object' ? organ.sida : {}) as Record<string, unknown>);
  const hrm = ((organ.hrm && typeof organ.hrm === 'object' ? organ.hrm : {}) as Record<string, unknown>);

  const address =
    str(sida2.address) ||
    str(sida.Address) ||
    str(hrm.address) ||
    str(location.addressText) ||
    str(metaObj.address) ||
    str(md.address) ||
    str(md.street);

  const phone =
    str(contact.phone ?? contact.mobile ?? contact.tel ?? contact.telephone) ||
    str(md.phone ?? md.schoolPhone ?? md.telephone ?? md.mobile ?? metaObj.phone) ||
    str(sida2.phone ?? sida2.tel ?? sida2.mobile ?? sida.Phone ?? sida.Mobile ?? sida.Tel) ||
    str(hrm.phone ?? hrm.mobile ?? hrm.telephone);

  const localId = str(organ.localId ?? organ.local_id);
  const principalName = str(
    md.principalName ??
      md.principalFullName ??
      md.schoolPrincipalName ??
      md.managerName ??
      metaObj.principalName ??
      metaObj.principalFullName ??
      hrm.principalName ??
      hrm.managerName ??
      sida2.manager_name ??
      sida2.principalName ??
      sida2.PrincipalName,
  );

  return { address, phone, localId, principalName };
}

function buildMapLinkFromAddress(address: string): string {
  const q = str(address);
  if (!q || q.length < 8) return '';
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

export type SchoolWorkplaceSnapshot = {
  schoolOrgPath: string;
  schoolName: string;
  province: string;
  region: string;
  orgAddress: string;
  orgPhone: string;
  orgIdentifier: string;
  mapLink: string;
  principalName: string;
};

/** آدرس، تلفن و شناسه واحد آموزشی از organ مدرسه — برای کلاس‌بندی داخل هنرستان */
export async function resolveSchoolWorkplaceSnapshot(
  req: AuthenticatedRequest,
  schoolOrgPath: string,
): Promise<SchoolWorkplaceSnapshot | null> {
  const path = normalizeOrgPath(schoolOrgPath);
  if (!path) return null;

  const provincePath = provincePathFromOrgPath(path) || '';
  const regionPath = regionPathFromOrgPath(path) || '';
  const namePaths = [path, regionPath, provincePath].filter(Boolean);

  const [organDetails, organNames] = await Promise.all([
    fetchOrganDetailsByPathsMap(req, [path]),
    fetchOrganNamesByPathsMap(req, namePaths),
  ]);

  const organ = organDetails[path];
  const contact = organ
    ? extractOrganContactFields(organ)
    : { address: '', phone: '', localId: '', principalName: '' };

  const schoolName = str(organNames[path] || organ?.name);
  const province = provincePath ? str(organNames[provincePath]) : '';
  const region = regionPath ? str(organNames[regionPath]) : '';
  const orgAddress = contact.address || schoolName;

  return {
    schoolOrgPath: path,
    schoolName,
    province,
    region,
    orgAddress,
    orgPhone: contact.phone,
    orgIdentifier: contact.localId,
    mapLink: buildMapLinkFromAddress(orgAddress),
    principalName: contact.principalName,
  };
}
