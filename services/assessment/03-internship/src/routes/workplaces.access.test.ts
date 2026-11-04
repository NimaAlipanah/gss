import assert from 'node:assert/strict';
import test from 'node:test';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import {
  canManageCentersCatalog,
  resolveManagedSchoolOrgPath,
  resolveWorkplacesListStatus,
} from './workplaces.js';
import {
  assertTerritoryReportScopeUsable,
  resolveTerritoryReportScope,
} from '../lib/internshipTerritoryReportAccess.js';

function mockReq(opts: {
  roles: string[];
  activeRole?: string;
  level?: string;
}): AuthenticatedRequest {
  return {
    user: {
      id: 'test-user-1',
      userId: 'test-user-1',
      roles: opts.roles,
      activeRole: opts.activeRole || opts.roles[0],
      role: opts.level ? { level: opts.level, branch: opts.roles[0] } : undefined,
    },
    headers: {},
    query: {},
    params: {},
    body: {},
  } as unknown as AuthenticatedRequest;
}

test('resolveWorkplacesListStatus — nationwide forces active for expert', () => {
  const req = mockReq({ roles: ['apps.internship.roles.province-expert@IR2O2O8'] });
  assert.equal(resolveWorkplacesListStatus(req, 'nationwide', 'any'), 'active');
  assert.equal(resolveWorkplacesListStatus(req, 'nationwide', 'inactive'), 'active');
  assert.equal(resolveWorkplacesListStatus(req, 'nationwide', ''), 'active');
});

test('resolveWorkplacesListStatus — HQ may request inactive nationwide', () => {
  const req = mockReq({ roles: ['apps.internship.roles.hq@IR2O2'] });
  assert.equal(resolveWorkplacesListStatus(req, 'nationwide', 'inactive'), 'inactive');
  assert.equal(resolveWorkplacesListStatus(req, 'nationwide', ''), 'active');
});

test('resolveWorkplacesListStatus — school bank expert defaults to any', () => {
  const req = mockReq({ roles: ['apps.internship.roles.region-expert@IR2O2O8Oh'] });
  assert.equal(resolveWorkplacesListStatus(req, 'school', ''), 'any');
  assert.equal(resolveWorkplacesListStatus(req, 'school', 'active'), 'active');
});

test('resolveManagedSchoolOrgPath — expert without school hint rejected', () => {
  const req = mockReq({ roles: ['apps.internship.roles.province-expert@IR2O2O8'] });
  const gate = resolveManagedSchoolOrgPath(req, '');
  assert.equal(gate.ok, false);
});

test('resolveManagedSchoolOrgPath — expert province/region path rejected', () => {
  const req = mockReq({ roles: ['apps.internship.roles.province-expert@IR2O2O8'] });
  const gate = resolveManagedSchoolOrgPath(req, 'IR2O2O8');
  assert.equal(gate.ok, false);
  const regionAsSchool = resolveManagedSchoolOrgPath(
    mockReq({ roles: ['apps.internship.roles.region-expert@IR2O2O8Oh'] }),
    'IR2O2O8Oh',
  );
  assert.equal(regionAsSchool.ok, false);
});

test('resolveManagedSchoolOrgPath — expert in-scope school accepted', () => {
  const req = mockReq({ roles: ['apps.internship.roles.province-expert@IR2O2O8'] });
  const gate = resolveManagedSchoolOrgPath(req, 'IR2O2O8OhO3w');
  assert.equal(gate.ok, true);
  if (gate.ok) assert.equal(gate.path, 'IR2O2O8OhO3w');
});

test('resolveManagedSchoolOrgPath — expert out-of-scope school rejected', () => {
  const req = mockReq({ roles: ['apps.internship.roles.region-expert@IR2O2O8Oh'] });
  const gate = resolveManagedSchoolOrgPath(req, 'IR2O2O9OxO1a');
  assert.equal(gate.ok, false);
});

test('canManageCentersCatalog — school manager cannot create centers', () => {
  const managerReq = mockReq({
    roles: ['school_manager'],
    level: 'school',
  });
  assert.equal(canManageCentersCatalog(managerReq), false);
});

test('assertTerritoryReportScopeUsable — school-tier expert denied (not HQ null)', () => {
  const req = mockReq({ roles: ['apps.internship.roles.province-expert@IR2O2O8OhO3w'] });
  assert.equal(resolveTerritoryReportScope(req).actor, 'denied');
  const gate = assertTerritoryReportScopeUsable(req);
  assert.equal(gate.ok, false);
  if (!gate.ok) assert.equal(gate.status, 403);
});

test('assertTerritoryReportScopeUsable — HQ ok', () => {
  const req = mockReq({ roles: ['apps.internship.roles.hq@IR2O2'] });
  const gate = assertTerritoryReportScopeUsable(req);
  assert.equal(gate.ok, true);
});
