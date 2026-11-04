import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { evaluateTimingCaseViewDecision } from './timingCaseViewDecision.js';

const schoolA = 'IR2O2O1O2O3';
const schoolB = 'IR2O2O1O2O9';

describe('evaluateTimingCaseViewDecision', () => {
  it('TC-INT-XCUT-090 — foreign school manager cannot read another manager case', () => {
    const out = evaluateTimingCaseViewDecision({
      userId: 'manager-b',
      isAppManager: false,
      isSchoolStaff: true,
      activeSchoolOrgPath: schoolB,
      caseManagerId: 'manager-a',
      caseStatus: 'draft',
      caseSchoolOrgPath: schoolA,
      hasPermitForActiveSchool: false,
      hasTimingPermissionView: true,
      expertTerritoryOk: false,
      hasKartablView: false,
    });
    assert.equal(out.ok, false);
    if (!out.ok) {
      assert.equal(out.status, 403);
    }
  });

  it('allows case owner in active school scope', () => {
    const out = evaluateTimingCaseViewDecision({
      userId: 'manager-a',
      isAppManager: false,
      isSchoolStaff: true,
      activeSchoolOrgPath: schoolA,
      caseManagerId: 'manager-a',
      caseStatus: 'draft',
      caseSchoolOrgPath: schoolA,
      hasPermitForActiveSchool: false,
      hasTimingPermissionView: true,
      expertTerritoryOk: false,
      hasKartablView: false,
    });
    assert.deepEqual(out, { ok: true });
  });

  it('denies multi-school owner when active school does not match case', () => {
    const out = evaluateTimingCaseViewDecision({
      userId: 'manager-a',
      isAppManager: false,
      isSchoolStaff: true,
      activeSchoolOrgPath: schoolB,
      caseManagerId: 'manager-a',
      caseStatus: 'draft',
      caseSchoolOrgPath: schoolA,
      hasPermitForActiveSchool: false,
      hasTimingPermissionView: true,
      expertTerritoryOk: false,
      hasKartablView: false,
    });
    assert.equal(out.ok, false);
  });

  it('allows expert kartabl in territory', () => {
    const out = evaluateTimingCaseViewDecision({
      userId: 'region-expert',
      isAppManager: false,
      isSchoolStaff: false,
      activeSchoolOrgPath: '',
      caseManagerId: 'manager-a',
      caseStatus: 'in_progress',
      caseSchoolOrgPath: schoolA,
      hasPermitForActiveSchool: false,
      hasTimingPermissionView: false,
      expertTerritoryOk: true,
      hasKartablView: true,
    });
    assert.deepEqual(out, { ok: true });
  });
});
