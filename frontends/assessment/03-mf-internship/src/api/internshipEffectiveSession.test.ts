import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildFilteredSwitcherRoles,
  isInternshipSwitcherRoleNotation,
  pickInternshipSwitcherActiveRole,
} from './internshipEffectiveSessionMerge.ts';

describe('buildFilteredSwitcherRoles', () => {
  it('returns null when effective is empty — switcher stays unfilled', () => {
    assert.equal(buildFilteredSwitcherRoles(['roles.admin@A'], []), null);
  });

  it('keeps SSO non-admin and only eligible admins from effective', () => {
    const sso = [
      'roles.admin@IR2O2O9OcOamini',
      'roles.admin@IR2O2O9OcOvelayat',
      'apps.internship.roles.region-expert@IR2O2O9Oc',
    ];
    const effective = ['roles.admin@IR2O2O9OcOvelayat'];
    assert.deepEqual(buildFilteredSwitcherRoles(sso, effective)?.sort(), [
      'apps.internship.roles.region-expert@IR2O2O9Oc',
      'roles.admin@IR2O2O9OcOvelayat',
    ].sort());
  });

  it('adds recovered admin from effective not in SSO', () => {
    const sso = ['roles.admin@IR2O2O9OcOineligible'];
    const effective = ['roles.admin@IR2O2O9OcOeligible'];
    assert.deepEqual(buildFilteredSwitcherRoles(sso, effective), [
      'roles.admin@IR2O2O9OcOeligible',
    ]);
  });

  it('never includes parent/padafand even if SSO has them', () => {
    const sso = [
      'roles.parent@IR2O2O9OcOho',
      'roles.admin@IR2O2O9OcOaa',
    ];
    const effective = ['roles.admin@IR2O2O9OcOaa'];
    assert.deepEqual(buildFilteredSwitcherRoles(sso, effective), ['roles.admin@IR2O2O9OcOaa']);
  });

  it('filters student roles by effective eligibility', () => {
    const sso = ['roles.student@SchoolA', 'roles.student@SchoolB'];
    const effective = ['roles.student@SchoolB'];
    assert.deepEqual(buildFilteredSwitcherRoles(sso, effective), ['roles.student@SchoolB']);
  });
});

describe('pickInternshipSwitcherActiveRole', () => {
  it('never picks active role outside filtered list', () => {
    assert.equal(
      pickInternshipSwitcherActiveRole({
        ssoActive: 'roles.admin@Amini',
        filteredRoles: ['roles.admin@Velayat'],
        effectiveActive: 'roles.admin@Velayat',
      }),
      'roles.admin@Velayat',
    );
  });

  it('keeps SSO active when it passed filter', () => {
    const roles = ['roles.admin@A', 'roles.admin@B'];
    assert.equal(
      pickInternshipSwitcherActiveRole({
        ssoActive: 'roles.admin@B',
        filteredRoles: roles,
        effectiveActive: 'roles.admin@A',
      }),
      'roles.admin@B',
    );
  });
});

describe('isInternshipSwitcherRoleNotation', () => {
  it('accepts internship-relevant and rejects other apps', () => {
    assert.equal(isInternshipSwitcherRoleNotation('roles.admin@IR2O2O9OcOaa'), true);
    assert.equal(isInternshipSwitcherRoleNotation('roles.parent@IR2O2O9OcOho'), false);
    assert.equal(
      isInternshipSwitcherRoleNotation('apps.internship.roles.region-expert@IR2O2O9Oc'),
      true,
    );
    assert.equal(
      isInternshipSwitcherRoleNotation('apps.pre-register.roles.hq-manager@IR202'),
      false,
    );
    assert.equal(
      isInternshipSwitcherRoleNotation('apps.improvement.roles.graduate@IR202'),
      false,
    );
    assert.equal(
      isInternshipSwitcherRoleNotation('apps.outsourcing.roles.hq-expert@IR202'),
      false,
    );
    assert.equal(
      isInternshipSwitcherRoleNotation('apps.orgpm.roles.orgpm:report_viewer@IR202'),
      false,
    );
    assert.equal(isInternshipSwitcherRoleNotation('apps.neshan.roles.10000540@IR202'), false);
  });
});

describe('foreign app roles never enter switcher', () => {
  it('drops SSO/Gateway foreign roles even when effective is polluted', () => {
    const foreign = [
      'apps.pre-register.roles.hq-manager@IR202',
      'apps.improvement.roles.graduate@IR202',
      'apps.outsourcing.roles.hq-expert@IR202',
      'apps.orgpm.roles.orgpm:report_viewer@IR202',
      'apps.neshan.roles.10000540@IR202',
      'apps.rahbaran.roles.10000540@IR202',
      'apps.namad.roles@IR202',
      'apps.soha.roles.hrm_users@IR202',
    ];
    const sso = [
      ...foreign,
      'apps.internship.roles.region-expert@IR2O2O9Oc',
      'apps.internship.roles.hq@IR2O2',
      'roles.admin@IR2O2O9OcOvelayat',
    ];
    const effective = ['roles.admin@IR2O2O9OcOvelayat', ...foreign];
    const out = buildFilteredSwitcherRoles(sso, effective);
    assert.ok(out);
    for (const r of foreign) assert.equal(out!.includes(r), false);
    assert.deepEqual(out!.sort(), [
      'apps.internship.roles.hq@IR2O2',
      'apps.internship.roles.region-expert@IR2O2O9Oc',
      'roles.admin@IR2O2O9OcOvelayat',
    ].sort());
  });
});
