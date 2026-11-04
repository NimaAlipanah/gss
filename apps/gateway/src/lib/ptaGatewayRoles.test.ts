import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ensurePtaImpersonationGatewayRoles,
  ptaImpersonationActiveRole,
  resolvePtaGatewayRoles,
} from './ptaGatewayRoles';

test('pta impersonation keeps parent school role for gateway', () => {
  const session = {
    impersonation: {
      app: 'parent-teacher-association',
      activeRole: 'roles.parent@IR2O2O8OhO8s',
      target: { roles: ['roles.parent@IR2O2O8OhO8s'] },
    },
  };
  const roles = ensurePtaImpersonationGatewayRoles(['roles.student'], session);
  assert.ok(roles.includes('roles.parent@IR2O2O8OhO8s'));
  assert.equal(ptaImpersonationActiveRole(session), 'roles.parent@IR2O2O8OhO8s');
});

test('resolvePtaGatewayRoles prefers activeRoleByApp over stale impersonation.activeRole', () => {
  const session = {
    impersonation: {
      app: 'parent-teacher-association',
      activeRole: 'roles.parent@IR2O2O8OhO8s',
      target: {
        roles: ['roles.parent@IR2O2O8OhO8s', 'roles.admin@IR2O2O8OhO8s'],
      },
    },
  };
  const { roles, activeRole } = resolvePtaGatewayRoles(
    ['roles.parent@IR2O2O8OhO8s'],
    'roles.admin@IR2O2O8OhO8s',
    session,
  );
  assert.equal(activeRole, 'roles.admin@IR2O2O8OhO8s');
  assert.ok(roles.includes('roles.admin@IR2O2O8OhO8s'));
});

test('other apps are left unchanged', () => {
  const roles = ['roles.student'];
  assert.equal(
    ensurePtaImpersonationGatewayRoles(roles, { impersonation: { app: 'pre-register' } }),
    roles,
  );
});
