import assert from 'node:assert/strict';
import test from 'node:test';
import {
  assertInternshipTerritoryPathsAllowed,
  assertTerritoryReportScopeUsable,
  resolveTerritoryReportScope,
  userCanViewInternshipAnalytics,
} from '../lib/internshipTerritoryReportAccess.js';
import type { AuthenticatedRequest } from '../middleware/auth.js';

function mockReq(roles: string[]): AuthenticatedRequest {
  return {
    user: {
      id: 'u1',
      roles,
    },
  } as unknown as AuthenticatedRequest;
}

test('overview territory — province expert cannot widen past organ', () => {
  const req = mockReq(['apps.internship.roles.province-expert@IR2O2O8']);
  const ok = assertInternshipTerritoryPathsAllowed(req, { provincePath: 'IR2O2O8' });
  assert.equal(ok.ok, true);
  const bad = assertInternshipTerritoryPathsAllowed(req, { provincePath: 'IR2O2O9' });
  assert.equal(bad.ok, false);
  if (!bad.ok) assert.equal(bad.status, 403);
});

test('overview territory — region expert accepts parent province IR2O2O8', () => {
  const req = mockReq(['apps.internship.roles.region-expert@IR2O2O8Oh']);
  const ok = assertInternshipTerritoryPathsAllowed(req, {
    provincePath: 'IR2O2O8',
    regionPath: 'IR2O2O8Oh',
  });
  assert.equal(ok.ok, true);
  const bad = assertInternshipTerritoryPathsAllowed(req, {
    provincePath: 'IR2O2O9',
    regionPath: 'IR2O2O9Ox',
  });
  assert.equal(bad.ok, false);
  if (!bad.ok) assert.equal(bad.status, 403);
});

test('overview territory — HQ can select any province', () => {
  const req = mockReq(['apps.internship.roles.hq@IR2O2']);
  const ok = assertInternshipTerritoryPathsAllowed(req, { provincePath: 'IR2O2O8' });
  assert.equal(ok.ok, true);
});

test('overview schoolCode bypass — empty province + foreign school → 403', () => {
  const req = mockReq(['apps.internship.roles.province-expert@IR2O2O8']);
  const bypass = assertInternshipTerritoryPathsAllowed(req, {
    provincePath: '',
    regionPath: '',
    schoolCode: 'IR2O2O9OxOabc',
  });
  assert.equal(bypass.ok, false);
  if (!bypass.ok) assert.equal(bypass.status, 403);
});

test('overview schoolCode — in-scope school path allowed', () => {
  const req = mockReq(['apps.internship.roles.region-expert@IR2O2O8Oh']);
  const ok = assertInternshipTerritoryPathsAllowed(req, {
    schoolCode: 'IR2O2O8OhO3w',
  });
  assert.equal(ok.ok, true);
});

test('resolveTerritoryReportScope — no HQ fallback for unknown path', () => {
  const req = mockReq(['apps.internship.roles.province-expert@NOT_AN_ORG']);
  const scope = resolveTerritoryReportScope(req);
  assert.equal(scope.actor, 'denied');
});

test('resolveTerritoryReportScope — کارشناس ستاد بدون @ هم HQ است', () => {
  const req = mockReq(['apps.internship.roles.hq']);
  const scope = resolveTerritoryReportScope(req);
  assert.equal(scope.actor, 'hq');
  assert.equal(assertTerritoryReportScopeUsable(req).ok, true);
  assert.equal(userCanViewInternshipAnalytics(req), true);
});

test('resolveTerritoryReportScope — hq-expert@IR2O2 هم HQ است', () => {
  const req = mockReq(['apps.internship.roles.hq-expert@IR2O2']);
  const scope = resolveTerritoryReportScope(req);
  assert.equal(scope.actor, 'hq');
});

test('assertTerritoryReportScopeUsable — denied school path blocks analytics gate', () => {
  const req = mockReq(['apps.internship.roles.region-expert@IR2O2O8OhO3w']);
  const gate = assertTerritoryReportScopeUsable(req);
  assert.equal(gate.ok, false);
  if (!gate.ok) assert.equal(gate.status, 403);
});
