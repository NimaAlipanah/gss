import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveGradeActorRole } from './classGradeFlowService.js';

test('resolveGradeActorRole recognizes school manager via roles.admin', () => {
  const role = resolveGradeActorRole({
    user: {
      activeRole: 'roles.admin@IR2O2O8OhO3w',
      roles: ['roles.admin@IR2O2O8OhO3w'],
    },
  });
  assert.equal(role, 'manager');
});

test('resolveGradeActorRole prefers active school manager over supervisor in role list', () => {
  const role = resolveGradeActorRole({
    user: {
      activeRole: 'roles.admin@IR2O2O8OhO3w',
      roles: [
        'roles.admin@IR2O2O8OhO3w',
        'apps.internship.roles.supervisor@IR2O2O8OhO3w',
      ],
    },
  });
  assert.equal(role, 'manager');
});

test('resolveGradeActorRole recognizes internship supervisor branch', () => {
  const role = resolveGradeActorRole({
    user: {
      activeRole: 'apps.internship.roles.supervisor@IR2O2O8OhO3w',
      roles: ['apps.internship.roles.supervisor@IR2O2O8OhO3w'],
    },
  });
  assert.equal(role, 'supervisor');
});

test('resolveGradeActorRole recognizes workshop expert branch', () => {
  const role = resolveGradeActorRole({
    user: {
      activeRole: 'apps.internship.roles.workshop-expert@IR2O2O8OhO3w',
      roles: ['apps.internship.roles.workshop-expert@IR2O2O8OhO3w'],
    },
  });
  assert.equal(role, 'workshop_expert');
});
