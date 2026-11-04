import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { evaluateGuestAssignGate } from './guestStudentAssignGate.js';

describe('evaluateGuestAssignGate', () => {
  const base = {
    nationalId: '0012345678',
    personId: 'person-1',
    originSchoolOrgPath: 'IR2O2OaObOc',
    hostSchoolOrgPath: 'IR2O2OaObOd',
    grade: 11,
    activeGuestHostPath: null as string | null,
    hasLocationRegistration: false,
    hasActiveClassMembership: false,
    studentGender: null as 'male' | 'female' | null,
    hostSchoolGender: null as 'male' | 'female' | 'both' | null,
  };

  it('allows eligible guest assign', () => {
    const r = evaluateGuestAssignGate(base);
    assert.equal(r.ok, true);
  });

  it('rejects same school', () => {
    const r = evaluateGuestAssignGate({
      ...base,
      hostSchoolOrgPath: base.originSchoolOrgPath,
    });
    assert.equal(r.ok, false);
    if (!r.ok) assert.equal(r.reason, 'same_school');
  });

  it('rejects ineligible grade', () => {
    const r = evaluateGuestAssignGate({ ...base, grade: 10 });
    assert.equal(r.ok, false);
    if (!r.ok) assert.equal(r.reason, 'ineligible_grade');
  });

  it('rejects existing location registration', () => {
    const r = evaluateGuestAssignGate({ ...base, hasLocationRegistration: true });
    assert.equal(r.ok, false);
    if (!r.ok) assert.equal(r.reason, 'has_location_registration');
  });

  it('rejects active class membership', () => {
    const r = evaluateGuestAssignGate({ ...base, hasActiveClassMembership: true });
    assert.equal(r.ok, false);
    if (!r.ok) assert.equal(r.reason, 'has_active_class');
  });

  it('rejects guest already at other host', () => {
    const r = evaluateGuestAssignGate({
      ...base,
      activeGuestHostPath: 'IR2O2OaObOe',
    });
    assert.equal(r.ok, false);
    if (!r.ok) assert.equal(r.reason, 'already_guest_other_host');
  });

  it('marks already guest at this host', () => {
    const r = evaluateGuestAssignGate({
      ...base,
      activeGuestHostPath: base.hostSchoolOrgPath,
    });
    assert.equal(r.ok, false);
    if (!r.ok) assert.equal(r.reason, 'already_guest_this_host');
  });

  it('rejects gender mismatch when both known', () => {
    const r = evaluateGuestAssignGate({
      ...base,
      studentGender: 'female',
      hostSchoolGender: 'male',
    });
    assert.equal(r.ok, false);
    if (!r.ok) assert.equal(r.reason, 'gender_mismatch');
  });

  it('allows gender when host is both', () => {
    const r = evaluateGuestAssignGate({
      ...base,
      studentGender: 'female',
      hostSchoolGender: 'both',
    });
    assert.equal(r.ok, true);
  });

  it('rejects when territory policy blocks geo scope', () => {
    const r = evaluateGuestAssignGate({
      ...base,
      hostSchoolOrgPath: 'IR2O2O9OhO3w',
      territoryPolicy: {
        geographicScope: 'same_province',
        originExport: { mode: 'allow_all', paths: [] },
        hostImport: { mode: 'allow_all', paths: [] },
      },
    });
    assert.equal(r.ok, false);
    if (!r.ok) assert.equal(r.reason, 'geo_scope_province');
  });
});
