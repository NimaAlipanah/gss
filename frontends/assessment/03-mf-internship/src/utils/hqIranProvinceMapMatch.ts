import type { HqInternshipProvinceMapMetricRow } from '../api/hqAnalytics';
import { IRAN_PROVINCE_ORG_UNITS } from '../config/iranProvinceOrgUnits';
import { provinceFaFromGadmName } from '../pages/hq/hqIranMapMacroZones';
import iranProvincesGadm from '../assets/maps/iran-provinces-gadm41.json';

const ORG_GENERAL_PREFIX_RE =
  /^اداره\s+کل(?:\s+آ\.?\s*پ\.?|(?:\s+آموزش\s+و\s+پرورش)?)\s+/u;

const ORG_REGION_PREFIX_RE =
  /^اداره\s+(?:کل\s+)?(?:آ\.?\s*پ\.?|آموزش\s+و\s+پرورش)\s+(?:ناحیه|منطقه)\s+/u;

const PROVINCE_SPELLING_REPLACEMENTS: Array<[RegExp, string]> = [
  [/کهکیلویه/g, 'کهگیلویه'],
];

export const GADM_PROVINCE_FA_NAMES: string[] = (
  iranProvincesGadm as { features: Array<{ properties: { NAME_1: string } }> }
).features
  .map((f) => provinceFaFromGadmName(f.properties.NAME_1))
  .sort((a, b) => a.localeCompare(b, 'fa'));

export function normalizeProvinceLabel(raw: string): string {
  let s = raw
    .trim()
    .replace(/\u064a/g, '\u06cc')
    .replace(/\u0643/g, '\u06a9')
    .replace(/\u200c/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\s+و(\S)/g, ' و $1');

  for (const [re, rep] of PROVINCE_SPELLING_REPLACEMENTS) {
    s = s.replace(re, rep);
  }
  return s;
}

export function stripLeadingOstan(s: string): string {
  return normalizeProvinceLabel(s).replace(/^استان\s+/u, '');
}

export function canonicalTerritoryDisplayName(raw: string): string {
  let s = normalizeProvinceLabel(raw);
  s = s.replace(ORG_REGION_PREFIX_RE, '');
  s = s.replace(ORG_GENERAL_PREFIX_RE, '');
  return stripLeadingOstan(s);
}

export function canonicalGeoName(geoName: string): string {
  return canonicalTerritoryDisplayName(geoName);
}

export function compactProvinceKey(raw: string): string {
  return canonicalGeoName(raw).replace(/\s+/g, '');
}

export function normalizeProvincePath(path: string | null | undefined): string {
  const p = String(path ?? '').trim();
  if (!p) return '';
  return p.replace(/^ir2o2/i, 'IR2O2');
}

export function provincePathsForGeoFa(geoNameFa: string): string[] {
  const canon = canonicalGeoName(geoNameFa);
  const compact = compactProvinceKey(geoNameFa);
  return IRAN_PROVINCE_ORG_UNITS.filter((u) => {
    const uCanon = canonicalGeoName(u.name);
    return uCanon === canon || compactProvinceKey(u.name) === compact;
  }).map((u) => u.path);
}

export type ProvinceMetricLookups = {
  byName: Map<string, HqInternshipProvinceMapMetricRow>;
  byCompact: Map<string, HqInternshipProvinceMapMetricRow>;
  byPath: Map<string, HqInternshipProvinceMapMetricRow>;
  byLocalId: Map<string, HqInternshipProvinceMapMetricRow>;
};

export function buildProvinceMetricLookups(metrics: HqInternshipProvinceMapMetricRow[]): ProvinceMetricLookups {
  const byName = new Map<string, HqInternshipProvinceMapMetricRow>();
  const byCompact = new Map<string, HqInternshipProvinceMapMetricRow>();
  const byPath = new Map<string, HqInternshipProvinceMapMetricRow>();
  const byLocalId = new Map<string, HqInternshipProvinceMapMetricRow>();

  const indexName = (key: string, row: HqInternshipProvinceMapMetricRow) => {
    const k = key.trim();
    if (!k) return;
    byName.set(k, row);
    byCompact.set(compactProvinceKey(k), row);
  };

  for (const row of metrics) {
    const path = normalizeProvincePath(row.provincePath);
    if (path) byPath.set(path, row);

    const lid = String(row.provinceLocalId ?? '').trim();
    if (lid) byLocalId.set(lid, row);

    const raw = row.provinceName ? normalizeProvinceLabel(row.provinceName) : '';
    if (raw) {
      indexName(raw, row);
      indexName(canonicalGeoName(raw), row);
      indexName(stripLeadingOstan(raw), row);
    }
  }

  return { byName, byCompact, byPath, byLocalId };
}

export function lookupMetricRowForGeo(
  geoName: string,
  lookups: ProvinceMetricLookups,
  metrics: HqInternshipProvinceMapMetricRow[],
): HqInternshipProvinceMapMetricRow | undefined {
  const geoCanon = canonicalGeoName(geoName);
  const geoCompact = compactProvinceKey(geoName);

  for (const path of provincePathsForGeoFa(geoName)) {
    const byPath = lookups.byPath.get(path);
    if (byPath) return byPath;
  }

  const direct = lookups.byName.get(geoCanon) ?? lookups.byCompact.get(geoCompact);
  if (direct) return direct;

  for (const row of metrics) {
    if (!row.provinceName) continue;
    const core = canonicalGeoName(row.provinceName);
    if (core && (core === geoCanon || compactProvinceKey(core) === geoCompact)) return row;

    const pn = normalizeProvinceLabel(row.provinceName);
    if (
      pn === geoCanon
      || pn.endsWith(` ${geoCanon}`)
      || pn.endsWith(geoCanon)
      || compactProvinceKey(pn) === geoCompact
    ) {
      return row;
    }
  }

  return undefined;
}
