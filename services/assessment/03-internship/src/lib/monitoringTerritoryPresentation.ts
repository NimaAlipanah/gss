import type { AuthenticatedRequest } from '../middleware/auth.js';
import { fetchOrganLocalIdsByPathsMap, fetchOrganNamesByPathsMap } from './baseEntityClient.js';
import type { ProvinceBucket } from './internshipMonitoringAggregate.js';
import { provincePathFromOrgPath, regionPathFromOrgPath } from './orgPath.js';

const ORG_GENERAL_PREFIX_RE =
  /^اداره\s+کل(?:\s+آ\.?\s*پ\.?|(?:\s+آموزش\s+و\s+پرورش)?)\s+/u;
const ORG_REGION_PREFIX_RE =
  /^اداره\s+(?:کل\s+)?(?:آ\.?\s*پ\.?|آموزش\s+و\s+پرورش)\s+(?:ناحیه|منطقه)\s+/u;

function normalizeTerritoryLabel(raw: string): string {
  return String(raw || '')
    .trim()
    .replace(/\u064a/g, '\u06cc')
    .replace(/\u0643/g, '\u06a9')
    .replace(/\u200c/g, ' ')
    .replace(/\s+/g, ' ');
}

/** عنوان نمایشی استان/منطقه — هم‌تراز با organTerritoryTitle در فرانت */
export function territoryDisplayTitle(name?: string | null, fallback = '—'): string {
  const n = String(name ?? '').trim();
  if (!n) return fallback;
  let s = normalizeTerritoryLabel(n);
  s = s.replace(ORG_REGION_PREFIX_RE, '');
  s = s.replace(ORG_GENERAL_PREFIX_RE, '');
  s = s.replace(/^استان\s+/u, '');
  return s.trim() || n;
}

export function schoolStageTypeLabelFa(stagetypeId: number | null | undefined): string | null {
  if (stagetypeId === 12) return 'فنی‌حرفه‌ای';
  if (stagetypeId === 15) return 'کاردانش';
  if (stagetypeId === 37) return 'هنرستان (۳۷)';
  return null;
}

export function parseStagetypeIdFromOrganPayload(organ: unknown): number | null {
  if (!organ || typeof organ !== 'object') return null;
  const o = organ as Record<string, unknown>;
  const sida2 =
    (o.sida2 && typeof o.sida2 === 'object' ? o.sida2 : null) ??
    ((o.metadata as Record<string, unknown> | undefined)?.sida2 ?? null);
  if (!sida2 || typeof sida2 !== 'object') return null;
  const v = Number(String((sida2 as Record<string, unknown>).stagetype_id ?? '').trim());
  return Number.isFinite(v) ? v : null;
}

export function territoryPathsFromSchoolKey(schoolKey: string): {
  provincePath: string | null;
  regionPath: string | null;
} {
  const key = String(schoolKey || '').trim();
  if (!key || key === 'نامشخص') return { provincePath: null, regionPath: null };
  return {
    provincePath: provincePathFromOrgPath(key),
    regionPath: regionPathFromOrgPath(key),
  };
}

export function resolveTerritoryLabels(
  schoolKey: string,
  nameByPath: Record<string, string>,
): {
  provincePath: string | null;
  regionPath: string | null;
  provinceName: string | null;
  regionName: string | null;
} {
  const { provincePath, regionPath } = territoryPathsFromSchoolKey(schoolKey);
  const provinceName = provincePath ? territoryDisplayTitle(nameByPath[provincePath], '') || null : null;
  const regionName = regionPath ? territoryDisplayTitle(nameByPath[regionPath], '') || null : null;
  return { provincePath, regionPath, provinceName, regionName };
}

/**
 * پر کردن نام و کد واحد استان/منطقه روی درخت رصد.
 * بدون این، فرانت فقط orgPath را به‌عنوان عنوان نشان می‌دهد.
 */
export async function enrichProvinceTerritoryTracks(
  req: AuthenticatedRequest,
  tracks: ProvinceBucket[],
  extraOrgToken?: string,
): Promise<{ nameByPath: Record<string, string>; localIdByPath: Record<string, string | null> }> {
  const pathList: string[] = [];
  const collect = (paths: string[]) => {
    for (const p of paths) {
      if (p && p !== 'نامشخص' && !pathList.includes(p)) pathList.push(p);
    }
  };
  for (const prov of tracks) {
    collect([prov.provincePath]);
    for (const reg of prov.regions) collect([reg.regionPath]);
  }
  const orgTok = String(extraOrgToken ?? '').trim();
  if (orgTok && !pathList.includes(orgTok)) pathList.push(orgTok);

  const territoryPaths = pathList.filter((p) => {
    if (!p || p === 'نامشخص') return false;
    const prov = provincePathFromOrgPath(p);
    const reg = regionPathFromOrgPath(p);
    return p === prov || p === reg;
  });

  const [nameByPath, localIdByPath] = await Promise.all([
    fetchOrganNamesByPathsMap(req, territoryPaths),
    fetchOrganLocalIdsByPathsMap(req, territoryPaths),
  ]);

  for (const prov of tracks) {
    prov.provinceName = territoryDisplayTitle(nameByPath[prov.provincePath], '') || null;
    prov.provinceLocalId = localIdByPath[prov.provincePath] ?? null;
    for (const reg of prov.regions) {
      reg.regionName = territoryDisplayTitle(nameByPath[reg.regionPath], '') || null;
      reg.regionLocalId = localIdByPath[reg.regionPath] ?? null;
    }
  }

  return { nameByPath, localIdByPath };
}
