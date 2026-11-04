/**
 * تجمیع درختی رصد مجوز کارآموزی — از internship.permit_requests
 */
import { provincePathFromOrgPath, regionPathFromOrgPath } from './orgPath.js';

export type PermitAggRow = {
  school_key: string;
  status: string;
  c: number;
};

export type SchoolBucket = {
  schoolKey: string;
  total: number;
  byStatus: Record<string, number>;
  schoolName?: string | null;
  schoolLocalId?: string | null;
};

export type RegionBucket = {
  regionPath: string;
  total: number;
  byStatus: Record<string, number>;
  schools: SchoolBucket[];
  schoolCount?: number;
  regionName?: string | null;
  regionLocalId?: string | null;
};

export type ProvinceBucket = {
  provincePath: string;
  total: number;
  byStatus: Record<string, number>;
  regions: RegionBucket[];
  provinceName?: string | null;
  provinceLocalId?: string | null;
};

function bump(byStatus: Record<string, number>, status: string, n: number) {
  byStatus[status] = (byStatus[status] ?? 0) + n;
}

/** درخت shell — مدارس خالی، schoolCount برای lazy load */
function nestPermitRowsShell(rows: PermitAggRow[]): ProvinceBucket[] {
  const provMap = new Map<
    string,
    {
      byStatus: Record<string, number>;
      regMap: Map<string, { byStatus: Record<string, number>; schoolKeys: Set<string> }>;
    }
  >();

  for (const r of rows) {
    const sk = String(r.school_key || '').trim();
    if (!sk || sk === 'نامشخص') continue;
    const n = r.c || 0;
    const st = String(r.status || '');
    const prov = provincePathFromOrgPath(sk) || 'نامشخص';
    const regFull = regionPathFromOrgPath(sk);

    let p = provMap.get(prov);
    if (!p) {
      p = { byStatus: {}, regMap: new Map() };
      provMap.set(prov, p);
    }
    bump(p.byStatus, st, n);

    const regKey = regFull || '__direct__';
    let rg = p.regMap.get(regKey);
    if (!rg) {
      rg = { byStatus: {}, schoolKeys: new Set() };
      p.regMap.set(regKey, rg);
    }
    bump(rg.byStatus, st, n);
    rg.schoolKeys.add(sk);
  }

  const out: ProvinceBucket[] = [];
  for (const [provincePath, p] of provMap) {
    const regions: RegionBucket[] = [];
    for (const [regKey, rg] of p.regMap) {
      const regionPath = regKey === '__direct__' ? provincePath : regKey;
      const byStatus = { ...rg.byStatus };
      regions.push({
        regionPath,
        total: Object.values(byStatus).reduce((a, b) => a + b, 0),
        byStatus,
        schoolCount: rg.schoolKeys.size,
        schools: [],
      });
    }
    regions.sort((a, b) => b.total - a.total);
    const byStatus = { ...p.byStatus };
    out.push({
      provincePath,
      total: Object.values(byStatus).reduce((a, b) => a + b, 0),
      byStatus,
      regions,
    });
  }
  out.sort((a, b) => b.total - a.total);
  return out;
}

export function buildPermitTerritoryShells(rows: PermitAggRow[]): { allTracks: ProvinceBucket[] } {
  return { allTracks: nestPermitRowsShell(rows) };
}

export function buildRegionSchoolBuckets(rows: PermitAggRow[], regionPath: string): SchoolBucket[] {
  const regionPrefix = String(regionPath || '').trim();
  if (!regionPrefix) return [];

  const filtered = rows.filter((r) => {
    const sk = String(r.school_key || '').trim();
    if (!sk) return false;
    const regFull = regionPathFromOrgPath(sk);
    const prov = provincePathFromOrgPath(sk);
    const effectiveRegion = regFull || prov || '';
    return effectiveRegion === regionPrefix;
  });

  const schoolMap = new Map<string, { byStatus: Record<string, number> }>();
  for (const r of filtered) {
    const sk = String(r.school_key || '').trim();
    let sch = schoolMap.get(sk);
    if (!sch) {
      sch = { byStatus: {} };
      schoolMap.set(sk, sch);
    }
    bump(sch.byStatus, String(r.status || ''), r.c || 0);
  }

  const schools: SchoolBucket[] = [];
  for (const [schoolKey, s] of schoolMap) {
    const bs = { ...s.byStatus };
    schools.push({
      schoolKey,
      total: Object.values(bs).reduce((a, b) => a + b, 0),
      byStatus: bs,
    });
  }
  schools.sort((a, b) => b.total - a.total);
  return schools;
}

function sqlSchoolKeyUnderTerritoryRegion(paramIndex: number, schoolKeyExpr: string): string {
  return `${schoolKeyExpr} ~* ('^' || $${paramIndex}::text || 'O[a-z0-9]+$')`;
}

export { sqlSchoolKeyUnderTerritoryRegion };
