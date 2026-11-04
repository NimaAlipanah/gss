import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import {
  assertInternshipTerritoryPathsAllowed,
  buildSessionAndDrillTerritorySql,
  resolveTerritoryReportScope,
} from './internshipTerritoryReportAccess.js';
import { SQL_LR_SCHOOL_KEY } from './hqLocationAnalyticsQuery.js';
import { SQL_SCHOOL_KEY } from './hqInternshipAnalyticsQuery.js';

function requestWithRole(role: string): AuthenticatedRequest {
  return {
    headers: {},
    user: { id: 'location-export-security', roles: [role] },
  } as unknown as AuthenticatedRequest;
}

describe('location nationwide export territory (IDOR)', () => {
  it('rejects provincePath outside province expert scope (route assert parity with permit)', () => {
    const req = requestWithRole('apps.internship.roles.province-expert@IR2O2O8');
    const bad = assertInternshipTerritoryPathsAllowed(req, { provincePath: 'IR2O2O9' });
    assert.equal(bad.ok, false);
    if (!bad.ok) assert.equal(bad.status, 403);

    const ok = assertInternshipTerritoryPathsAllowed(req, { provincePath: 'IR2O2O8' });
    assert.equal(ok.ok, true);
  });

  it('rejects foreign provincePath for region expert', () => {
    const req = requestWithRole('apps.internship.roles.region-expert@IR2O2O8Oh');
    const bad = assertInternshipTerritoryPathsAllowed(req, { provincePath: 'IR2O2O9' });
    assert.equal(bad.ok, false);
  });

  it('accepts parent province and mistaken region-as-provincePath for region expert', () => {
    const req = requestWithRole('apps.internship.roles.region-expert@IR2O2O8Oh');
    assert.equal(assertInternshipTerritoryPathsAllowed(req, { provincePath: 'IR2O2O8' }).ok, true);
    // کلاینت قدیمی گاهی مسیر منطقه را به‌عنوان provincePath می‌فرستاد
    assert.equal(assertInternshipTerritoryPathsAllowed(req, { provincePath: 'IR2O2O8Oh' }).ok, true);
  });

  it('SQL keeps session prefix when client sends another provinceOrgPath (AND, not replace)', () => {
    const session = resolveTerritoryReportScope(
      requestWithRole('apps.internship.roles.province-expert@IR2O2O8'),
    ).orgPrefix;
    assert.equal(session, 'IR2O2O8');

    const terr = buildSessionAndDrillTerritorySql(
      SQL_LR_SCHOOL_KEY,
      { territoryOrgPrefix: session, provinceOrgPath: 'IR2O2O9' },
      1,
    );
    assert.deepEqual(terr.params, ['IR2O2O8', 'IR2O2O9']);
    assert.match(terr.sql, /ILIKE \(\$1::text \|\| '%'\).*ILIKE \(\$2::text \|\| '%'/s);
    assert.equal(terr.nextParam, 3);
  });

  it('SQL for province expert drilling own province uses a single session clause', () => {
    const terr = buildSessionAndDrillTerritorySql(
      SQL_LR_SCHOOL_KEY,
      { territoryOrgPrefix: 'IR2O2O8', provinceOrgPath: 'IR2O2O8' },
      2,
    );
    assert.deepEqual(terr.params, ['IR2O2O8']);
    assert.equal((terr.sql.match(/ILIKE/g) || []).length, 1);
  });

  it('HQ with province drill only filters by drill path', () => {
    const terr = buildSessionAndDrillTerritorySql(
      SQL_SCHOOL_KEY,
      { territoryOrgPrefix: null, provinceOrgPath: 'IR2O2O8' },
      1,
    );
    assert.deepEqual(terr.params, ['IR2O2O8']);
    assert.equal((terr.sql.match(/ILIKE/g) || []).length, 1);
  });

  it('region expert session is never dropped when provinceOrgPath is parent province', () => {
    const scope = resolveTerritoryReportScope(
      requestWithRole('apps.internship.roles.region-expert@IR2O2O8Oh'),
    );
    assert.equal(scope.orgPrefix, 'IR2O2O8Oh');
    const terr = buildSessionAndDrillTerritorySql(
      SQL_LR_SCHOOL_KEY,
      { territoryOrgPrefix: scope.orgPrefix, provinceOrgPath: 'IR2O2O8' },
      1,
    );
    assert.deepEqual(terr.params, ['IR2O2O8Oh', 'IR2O2O8']);
  });
});
