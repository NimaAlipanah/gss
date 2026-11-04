import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { AuthenticatedRequest } from '../middleware/auth.js';

/**
 * قبل از import ماژول‌هایی که ممکن است DB را لمس کنند — stub مثل readWriteRoute.test.ts
 * منطق decision در certificatePrintAccess.ts خالص است و DB نمی‌کشد.
 */
process.env.INTERNSHIP_DATABASE_READ_URL ||= 'postgresql://reader:p@127.0.0.1:5432/internship';
process.env.INTERNSHIP_DATABASE_WRITE_URL ||= 'postgresql://writer:p@127.0.0.1:5432/internship';
process.env.NODE_ENV ||= 'test';

const { evaluateCertificatePrintAccessDecision } = await import('./certificatePrintAccess.js');
const { monitoringActorCoversSchoolOrgPath } = await import('./internshipMonitoringScope.js');
const { orgPathWithinScope } = await import('./orgPath.js');

describe('evaluateCertificatePrintAccessDecision', () => {
  const base = {
    userId: 'mgr-a',
    certificateStudentUserId: 'stu-1',
    certificateStatus: 'issued',
    isSchoolStaff: true,
    activeSchoolOrgPath: 'IR2O2O8OhOs1',
    certificateSchoolOrgPath: 'IR2O2O8OhOs1',
    monitoringCoversSchool: false,
  };

  it('allows the certificate student', () => {
    const d = evaluateCertificatePrintAccessDecision({
      ...base,
      userId: 'stu-1',
      isSchoolStaff: false,
      activeSchoolOrgPath: '',
    });
    assert.equal(d.ok, true);
  });

  it('allows school staff for matching school_org_path', () => {
    const d = evaluateCertificatePrintAccessDecision(base);
    assert.equal(d.ok, true);
  });

  it('denies cross-school manager without monitoring cover (IDOR)', () => {
    const d = evaluateCertificatePrintAccessDecision({
      ...base,
      activeSchoolOrgPath: 'IR2O2O8OhOs1',
      certificateSchoolOrgPath: 'IR2O2O8OhOs2',
      monitoringCoversSchool: false,
    });
    assert.equal(d.ok, false);
    if (!d.ok) {
      assert.equal(d.status, 403);
      assert.equal(d.code, 'FORBIDDEN');
    }
  });

  it('allows territory/monitoring when school is in scope', () => {
    const d = evaluateCertificatePrintAccessDecision({
      ...base,
      isSchoolStaff: false,
      activeSchoolOrgPath: '',
      certificateSchoolOrgPath: 'IR2O2O8OhOs9',
      monitoringCoversSchool: true,
    });
    assert.equal(d.ok, true);
  });

  it('rejects non-issued certificates', () => {
    const d = evaluateCertificatePrintAccessDecision({
      ...base,
      certificateStatus: 'revoked',
    });
    assert.equal(d.ok, false);
    if (!d.ok) assert.equal(d.status, 409);
  });
});

describe('orgPathWithinScope segment boundary', () => {
  it('rejects sibling prefix trap O1 vs O12', () => {
    assert.equal(orgPathWithinScope('IR2O2O12', 'IR2O2O1'), false);
    assert.equal(orgPathWithinScope('IR2O2O1O3', 'IR2O2O1'), true);
    assert.equal(orgPathWithinScope('IR2O2O8OhOs1', 'IR2O2O8Oh'), true);
    assert.equal(orgPathWithinScope('IR2O2O8OhOs1', 'IR2O2O8OhOs1'), true);
  });
});

describe('monitoringActorCoversSchoolOrgPath', () => {
  function req(partial: {
    id?: string;
    level?: string;
    orgPath?: string[];
    rolesHeader?: string;
    branch?: string;
    roles?: string[];
  }): AuthenticatedRequest {
    return {
      user: partial.id
        ? {
            id: partial.id,
            roles: partial.roles || (partial.rolesHeader ? [partial.rolesHeader] : []),
            activeRole: partial.rolesHeader || partial.roles?.[0] || null,
            role: {
              level: partial.level as 'school' | 'district' | 'province' | 'hq' | undefined,
              orgPath: partial.orgPath || [],
              branch: partial.branch || '',
            },
          }
        : undefined,
      headers: partial.rolesHeader ? { 'x-user-roles': partial.rolesHeader } : {},
    } as AuthenticatedRequest;
  }

  it('app-manager covers any school path', () => {
    const r = req({
      id: 'hq-1',
      roles: ['apps.internship.roles.app-manager@IR2O2'],
      orgPath: ['IR2O2'],
    });
    assert.equal(monitoringActorCoversSchoolOrgPath(r, 'IR2O2O9O9Os9'), true);
  });

  it('region expert covers only own territory prefix', () => {
    const r = req({
      id: 'exp-1',
      level: 'region',
      rolesHeader: 'apps.internship.roles.region-expert@medu',
      orgPath: ['IR2O2O8Oh'],
    });
    assert.equal(monitoringActorCoversSchoolOrgPath(r, 'IR2O2O8OhOs1'), true);
    assert.equal(monitoringActorCoversSchoolOrgPath(r, 'IR2O2O8OiOs1'), false);
  });

  it('school manager does not cover another school', () => {
    const r = req({
      id: 'mgr-1',
      level: 'school',
      rolesHeader: 'apps.internship.roles.manager@medu',
      orgPath: ['IR2O2O8OhOs1'],
    });
    assert.equal(monitoringActorCoversSchoolOrgPath(r, 'IR2O2O8OhOs1'), true);
    assert.equal(monitoringActorCoversSchoolOrgPath(r, 'IR2O2O8OhOs2'), false);
  });

  it('rejects O1 scope covering O12 school (prefix trap)', () => {
    const r = req({
      id: 'exp-2',
      level: 'region',
      rolesHeader: 'apps.internship.roles.region-expert@medu',
      orgPath: ['IR2O2O1'],
    });
    assert.equal(monitoringActorCoversSchoolOrgPath(r, 'IR2O2O12Os1'), false);
  });
});
