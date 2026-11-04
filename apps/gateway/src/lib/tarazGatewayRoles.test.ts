import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isTarazServicePath,
  pickTarazGatewayActiveRole,
  resolveTarazGatewayRoles,
  tarazSessionMayAccessApis,
} from './tarazGatewayRoles.js';

describe('resolveTarazGatewayRoles', () => {
  it('treats /api/v1/taraz/lookup as taraz service path', () => {
    assert.equal(isTarazServicePath('/api/v1/taraz/lookup'), true);
    assert.equal(isTarazServicePath('/api/v1/sso/me/taraz'), false);
    assert.equal(isTarazServicePath('/taraz/hq/users'), true);
  });

  it('picks tech-expert over graduate target bag when stored in activeRoleByApp', () => {
    const resolved = resolveTarazGatewayRoles(
      ['roles.student', 'apps.taraz.roles.graduate@IR2O2'],
      'apps.taraz.roles.tech-expert@IR2O2',
      null,
    );
    assert.equal(resolved.activeRole, 'apps.taraz.roles.tech-expert@IR2O2');
    assert.ok(resolved.roles.includes('apps.taraz.roles.tech-expert@IR2O2'));
  });

  it('uses impersonation activeRole for taraz demo when not in target upro', () => {
    const resolved = resolveTarazGatewayRoles(
      ['apps.taraz.roles.graduate@IR2O2'],
      null,
      {
        impersonation: {
          app: 'taraz',
          activeRole: 'apps.taraz.roles.tech-expert@IR2O2',
          target: { roles: ['apps.taraz.roles.graduate@IR2O2'] },
        },
      },
    );
    assert.equal(resolved.activeRole, 'apps.taraz.roles.tech-expert@IR2O2');
  });

  it('picks improvement province staff for taraz gateway', () => {
    assert.equal(
      pickTarazGatewayActiveRole([
        'apps.improvement.roles.province-sanjesh-itexpert@IR2O2O8',
        'apps.taraz.roles.graduate@IR2O2',
      ]),
      'apps.improvement.roles.province-sanjesh-itexpert@IR2O2O8',
    );
  });

  it('allows taraz API when session has taraz staff role', () => {
    assert.equal(
      tarazSessionMayAccessApis(
        ['roles.student', 'apps.taraz.roles.tech-expert@IR2O2'],
        '/api/v1/taraz/lookup',
      ),
      true,
    );
  });
});
