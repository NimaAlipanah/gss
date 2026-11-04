import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import {
  assertInternshipTerritoryPathsAllowed,
  resolveTerritoryReportScope,
} from './internshipTerritoryReportAccess.js';
import { buildTerritoryOrgPrefixSql } from './hqProcessAnalyticsQuery.js';

function requestWithRole(role: string): AuthenticatedRequest {
  return {
    headers: {},
    user: { id: 'security-test-user', roles: [role] },
  } as unknown as AuthenticatedRequest;
}

describe('process analytics territory enforcement', () => {
  it('derives a mandatory prefix even when a province user sends no query paths', () => {
    const req = requestWithRole('apps.internship.roles.province-expert@IR2O2O8');

    assert.deepEqual(assertInternshipTerritoryPathsAllowed(req, {}), { ok: true });
    assert.equal(resolveTerritoryReportScope(req).orgPrefix, 'IR2O2O8');

    const scopeSql = buildTerritoryOrgPrefixSql(
      'oc.school_org_path',
      resolveTerritoryReportScope(req).orgPrefix,
      1,
    );
    assert.deepEqual(scopeSql.params, ['IR2O2O8']);
    assert.match(scopeSql.sql, /school_org_path/);
    assert.equal(scopeSql.nextParam, 2);
  });

  it('rejects an explicitly requested territory outside the actor scope', () => {
    const req = requestWithRole('apps.internship.roles.region-expert@IR2O2O8Oh');
    const result = assertInternshipTerritoryPathsAllowed(req, {
      provincePath: 'IR2O2O9',
      regionPath: 'IR2O2O9Ox',
    });

    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.status, 403);
  });

  it('does not create a scope clause for HQ', () => {
    const req = requestWithRole('apps.internship.roles.hq@IR2O2');
    const scope = resolveTerritoryReportScope(req);
    const scopeSql = buildTerritoryOrgPrefixSql('oc.school_org_path', scope.orgPrefix, 4);

    assert.equal(scope.actor, 'hq');
    assert.deepEqual(scopeSql, { sql: '', params: [], nextParam: 4 });
  });

  it('fail-closed: school-level path does not elevate to HQ', () => {
    const req = requestWithRole('apps.internship.roles.province-expert@IR2O2O8OhO3w');
    const scope = resolveTerritoryReportScope(req);
    assert.equal(scope.actor, 'denied');
    assert.equal(scope.orgPrefix, null);

    const access = assertInternshipTerritoryPathsAllowed(req, {});
    assert.equal(access.ok, false);
    if (!access.ok) assert.equal(access.status, 403);
  });

  it('fail-closed: unknown / empty role path does not elevate to HQ', () => {
    const req = requestWithRole('apps.internship.roles.region-expert@');
    const scope = resolveTerritoryReportScope(req);
    assert.equal(scope.actor, 'denied');
    const access = assertInternshipTerritoryPathsAllowed(req, { provincePath: 'IR2O2O8' });
    assert.equal(access.ok, false);
  });

  it('rejects schoolCode outside province expert orgPrefix', () => {
    const req = requestWithRole('apps.internship.roles.province-expert@IR2O2O8');
    const ok = assertInternshipTerritoryPathsAllowed(req, {
      schoolCode: 'IR2O2O8OhO3w',
    });
    assert.equal(ok.ok, true);

    const bad = assertInternshipTerritoryPathsAllowed(req, {
      schoolCode: 'IR2O2O9OxO1a',
    });
    assert.equal(bad.ok, false);
    if (!bad.ok) assert.equal(bad.status, 403);
  });

  it('rejects schoolCode outside region expert orgPrefix even with empty provincePath', () => {
    const req = requestWithRole('apps.internship.roles.region-expert@IR2O2O8Oh');
    const bypass = assertInternshipTerritoryPathsAllowed(req, {
      provincePath: '',
      regionPath: '',
      schoolCode: 'IR2O2O9OxO1a',
    });
    assert.equal(bypass.ok, false);
    if (!bypass.ok) assert.equal(bypass.status, 403);
  });
});
