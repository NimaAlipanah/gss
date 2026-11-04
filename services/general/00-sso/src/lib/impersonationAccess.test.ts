import test from 'node:test';
import assert from 'node:assert/strict';
import {
  actorMatchesAllowed,
  actorMayImpersonateParentTeacherAssociation,
  isSelfImpersonation,
  isUsableImpersonationNationalId,
  resolveImpersonationActiveRole,
  rolesForParentTeacherAssociationImpersonation,
  rolesForPreRegisterImpersonation,
  sanitizeImpersonationAllowedActorBranches,
  sessionClaimsForbiddenStaffPrivilege,
} from './impersonationAccess';

const ALLOWED = [
  'apps.pre-register.roles.app-manager',
  'apps.pre-register.roles.shahed-sys-manager',
  'roles.admin',
  'roles.student', // باید حذف شود
];

test('sanitizeImpersonationAllowedActorBranches drops roles.student', () => {
  const out = sanitizeImpersonationAllowedActorBranches(ALLOWED);
  assert.ok(out.includes('apps.pre-register.roles.app-manager'));
  assert.ok(!out.includes('roles.student'));
});

test('actorMatchesAllowed: HQ app-manager@IR2O2 passes', () => {
  const r = actorMatchesAllowed(
    ['apps.pre-register.roles.app-manager@IR2O2', 'roles.student'],
    ALLOWED,
    'IR2O2',
  );
  assert.equal(r.ok, true);
  assert.equal(r.matchedRole, 'apps.pre-register.roles.app-manager@IR2O2');
});

test('actorMatchesAllowed: pure UPRO student fails even if session polluted later checked via authoritative', () => {
  const r = actorMatchesAllowed(
    ['roles.student@IR2O2OiOaO56'],
    ALLOWED,
    'IR2O2',
  );
  assert.equal(r.ok, false);
});

test('actorMatchesAllowed: polluted session roles would pass but authoritative student fails (pair)', () => {
  const polluted = actorMatchesAllowed(
    ['apps.pre-register.roles.app-manager@IR2O2', 'roles.student@IR2O2OiOaO56'],
    ALLOWED,
    'IR2O2',
  );
  assert.equal(polluted.ok, true);
  const authoritative = actorMatchesAllowed(
    ['roles.student@IR2O2OiOaO56'],
    ALLOWED,
    'IR2O2',
  );
  assert.equal(authoritative.ok, false);
  assert.equal(
    sessionClaimsForbiddenStaffPrivilege({
      sessionRoles: ['apps.pre-register.roles.app-manager@IR2O2', 'roles.student@IR2O2OiOaO56'],
      authoritativeRoles: ['roles.student@IR2O2OiOaO56'],
      allowedActorBranches: ALLOWED,
      requiredOrgPath: 'IR2O2',
    }),
    true,
  );
});

test('rolesForPreRegisterImpersonation parentMode is student-only', () => {
  assert.deepEqual(
    rolesForPreRegisterImpersonation(
      ['roles.student@IR2O2OiOaO56', 'apps.pre-register.roles.app-manager@IR2O2'],
      true,
    ),
    ['roles.student'],
  );
});

test('rolesForPreRegisterImpersonation staff target keeps UPRO staff roles', () => {
  const out = rolesForPreRegisterImpersonation(
    ['apps.pre-register.roles.region-expert@IR2O2O8Oh'],
    false,
  );
  assert.ok(out.includes('apps.pre-register.roles.region-expert@IR2O2O8Oh'));
  assert.ok(out.includes('roles.student'));
});

test('resolveImpersonationActiveRole never injects role absent from targetRoles', () => {
  const active = resolveImpersonationActiveRole({
    parentMode: false,
    requestedActiveRole: 'apps.pre-register.roles.app-manager@IR2O2',
    targetRoles: ['roles.student@IR2O2OiOaO56', 'roles.student'],
    pickDefault: () => 'roles.student@IR2O2OiOaO56',
  });
  assert.equal(active, 'roles.student@IR2O2OiOaO56');
});

test('resolveImpersonationActiveRole accepts requested role when in targetRoles', () => {
  const role = 'apps.pre-register.roles.principal@IR2O2O8OhO1a';
  const active = resolveImpersonationActiveRole({
    parentMode: false,
    requestedActiveRole: role,
    targetRoles: [role, 'roles.student'],
    pickDefault: () => null,
  });
  assert.equal(active, role);
});

test('resolveImpersonationActiveRole parentMode forces null', () => {
  assert.equal(
    resolveImpersonationActiveRole({
      parentMode: true,
      requestedActiveRole: 'apps.pre-register.roles.app-manager@IR2O2',
      targetRoles: ['roles.student'],
      pickDefault: () => 'roles.student',
    }),
    null,
  );
});

test('isUsableImpersonationNationalId rejects all-zero and short ids', () => {
  assert.equal(isUsableImpersonationNationalId('0000000000'), false);
  assert.equal(isUsableImpersonationNationalId('9990006032'), true);
  assert.equal(isUsableImpersonationNationalId('123'), false);
  assert.equal(isUsableImpersonationNationalId('49400099197'), true);
  assert.equal(isUsableImpersonationNationalId('123456789012'), true);
});

test('pta app-manager without organ path may impersonate', () => {
  assert.equal(
    actorMayImpersonateParentTeacherAssociation(
      ['apps.parent-teacher-association.roles.pta:app-manager'],
      'IR2O2',
    ),
    true,
  );
  assert.equal(
    actorMayImpersonateParentTeacherAssociation(['apps.final.roles.app-manager@IR2O2'], 'IR2O2'),
    true,
  );
  assert.equal(actorMayImpersonateParentTeacherAssociation(['roles.parent@IR2O2O8OhO8s'], 'IR2O2'), false);
});

test('pta parent impersonation pins school role in session only', () => {
  const built = rolesForParentTeacherAssociationImpersonation(['roles.student@IR2O2O8OhO8s'], {
    schoolOrgPath: 'IR2O2O8OhO8s',
    requestedActiveRole: 'roles.parent@IR2O2O8OhO8s',
  });
  assert.equal(built.error, undefined);
  assert.equal(built.activeRole, 'roles.parent@IR2O2O8OhO8s');
  assert.ok(built.roles.includes('roles.parent@IR2O2O8OhO8s'));
});

test('pta parent impersonation without a school still opens a parent session', () => {
  const built = rolesForParentTeacherAssociationImpersonation([], {
    requestedActiveRole: 'roles.parent',
  });
  assert.equal(built.error, undefined);
  assert.equal(built.activeRole, 'roles.parent');
  assert.deepEqual(built.roles, ['roles.parent']);
});

test('pta parent impersonation keeps an owned school path when none is requested', () => {
  const built = rolesForParentTeacherAssociationImpersonation(['roles.parent@IR2O2O8OhO8s'], {
    requestedActiveRole: 'roles.parent',
  });
  assert.equal(built.error, undefined);
  assert.equal(built.activeRole, 'roles.parent@IR2O2O8OhO8s');
  assert.equal(built.roles.filter((role) => role.startsWith('roles.parent')).length, 1);
});

test('pta impersonation without a request keeps a real admin role', () => {
  const built = rolesForParentTeacherAssociationImpersonation(['roles.admin@IR2O2O8OhO8s'], {});
  assert.equal(built.error, undefined);
  assert.equal(built.activeRole, 'roles.admin@IR2O2O8OhO8s');
  assert.equal(built.roles.includes('roles.parent'), false);
});

test('pta impersonation of a person with no roles defaults to parent', () => {
  const built = rolesForParentTeacherAssociationImpersonation(['roles.student@IR2O2O8'], {});
  assert.equal(built.error, undefined);
  assert.equal(built.activeRole, 'roles.parent');
  assert.ok(built.roles.includes('roles.student@IR2O2O8'));
  assert.ok(built.roles.includes('roles.parent'));
});

test('pta impersonation refuses a staff role the person does not have', () => {
  const built = rolesForParentTeacherAssociationImpersonation(['roles.parent@IR2O2O8OhO8s'], {
    schoolOrgPath: 'IR2O2',
    requestedActiveRole: 'apps.parent-teacher-association.roles.pta:hq@IR2O2',
  });
  assert.equal(built.activeRole, null);
  assert.match(built.error || '', /ثبت نشده/);
});

test('isSelfImpersonation', () => {
  assert.equal(isSelfImpersonation('sda:1', 'sda:1'), true);
  assert.equal(isSelfImpersonation('sda:1', 'mdm:2'), false);
});
