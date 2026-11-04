import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { timingCaseVisibleInSchoolMineScope } from './timingPermissionMineSchoolScope.js';

const school = '/IR/2/1/3/';

describe('timingCaseVisibleInSchoolMineScope', () => {
  it('shows draft matched by school_org_path without permit_requests', () => {
    assert.equal(
      timingCaseVisibleInSchoolMineScope({
        status: 'draft',
        schoolOrgPath: school,
        activeSchoolOrgPath: school,
        hasPermitForActiveSchool: false,
      }),
      true,
    );
  });

  it('hides draft belonging to another school path', () => {
    assert.equal(
      timingCaseVisibleInSchoolMineScope({
        status: 'draft',
        schoolOrgPath: '/IR/2/1/9/',
        activeSchoolOrgPath: school,
        hasPermitForActiveSchool: false,
      }),
      false,
    );
  });

  it('shows submitted case via permit_requests schoolOrgPath', () => {
    assert.equal(
      timingCaseVisibleInSchoolMineScope({
        status: 'in_progress',
        schoolOrgPath: '',
        activeSchoolOrgPath: school,
        hasPermitForActiveSchool: true,
      }),
      true,
    );
  });

  it('shows legacy draft without path column (recovery)', () => {
    assert.equal(
      timingCaseVisibleInSchoolMineScope({
        status: 'draft',
        schoolOrgPath: '',
        activeSchoolOrgPath: school,
        hasPermitForActiveSchool: false,
      }),
      true,
    );
  });

  it('hides in_progress without path/permit match', () => {
    assert.equal(
      timingCaseVisibleInSchoolMineScope({
        status: 'in_progress',
        schoolOrgPath: '',
        activeSchoolOrgPath: school,
        hasPermitForActiveSchool: false,
      }),
      false,
    );
  });
});
