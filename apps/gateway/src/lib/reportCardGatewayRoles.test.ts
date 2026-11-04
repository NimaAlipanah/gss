import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isReportCardServicePath,
  pickReportCardGatewayActiveRole,
  reportCardSessionMayAccessApis,
  resolveReportCardGatewayRoles,
} from './reportCardGatewayRoles.js';

describe('resolveReportCardGatewayRoles', () => {
  it('picks report-card app-manager over injected parent roles.student', () => {
    const resolved = resolveReportCardGatewayRoles(
      [
        'roles.student',
        'apps.report-card.roles.app-manager@IR2O2',
        'apps.improvement.roles.graduate@IR2O2',
      ],
      'roles.student',
    );
    assert.equal(resolved.activeRole, 'apps.report-card.roles.app-manager@IR2O2');
    assert.ok(resolved.roles.includes('apps.report-card.roles.app-manager@IR2O2'));
    assert.equal(resolved.roles.includes('roles.student'), false);
  });

  it('keeps stored report-card app-manager active role', () => {
    const resolved = resolveReportCardGatewayRoles(
      ['roles.student', 'apps.report-card.roles.app-manager@IR2O2'],
      'apps.report-card.roles.app-manager@IR2O2',
    );
    assert.equal(resolved.activeRole, 'apps.report-card.roles.app-manager@IR2O2');
  });

  it('keeps a real student@org when that is the only product role', () => {
    const resolved = resolveReportCardGatewayRoles(
      ['roles.student', 'roles.student@IR2O2O8OhO3w'],
      'roles.student',
    );
    assert.equal(resolved.activeRole, 'roles.student@IR2O2O8OhO3w');
  });

  it('uses improvement graduate for a tarmim candidate', () => {
    assert.equal(
      pickReportCardGatewayActiveRole(['apps.improvement.roles.graduate@IR2O2']),
      'apps.improvement.roles.graduate@IR2O2',
    );
  });

  it('picks HQ / province / region / school over injected parent roles.student', () => {
    assert.equal(
      resolveReportCardGatewayRoles(
        ['roles.student', 'apps.report-card.roles.hq@IR2O2'],
        'roles.student',
      ).activeRole,
      'apps.report-card.roles.hq@IR2O2',
    );
    assert.equal(
      resolveReportCardGatewayRoles(
        ['roles.student', 'apps.report-card.roles.province-sanjesh-expert@IR2O2O8'],
        'roles.student',
      ).activeRole,
      'apps.report-card.roles.province-sanjesh-expert@IR2O2O8',
    );
    assert.equal(
      resolveReportCardGatewayRoles(
        ['roles.student', 'apps.report-card.roles.region-sanjesh@IR2O2O8Oh'],
        'roles.student',
      ).activeRole,
      'apps.report-card.roles.region-sanjesh@IR2O2O8Oh',
    );
    assert.equal(
      resolveReportCardGatewayRoles(
        ['roles.student', 'apps.improvement.roles.province-sanjesh-expert@IR2O2O8'],
        'roles.student',
      ).activeRole,
      'apps.improvement.roles.province-sanjesh-expert@IR2O2O8',
    );
    assert.equal(
      resolveReportCardGatewayRoles(
        ['roles.student', 'apps.improvement.roles.region-sanjesh@IR2O2O8Oh'],
        'roles.student',
      ).activeRole,
      'apps.improvement.roles.region-sanjesh@IR2O2O8Oh',
    );
    assert.equal(
      resolveReportCardGatewayRoles(
        ['roles.student', 'roles.admin@IR2O2O8OhO3w'],
        'roles.student',
      ).activeRole,
      'roles.admin@IR2O2O8OhO3w',
    );
  });

  it('keeps a real UPRO student@org for grade 11/12/adult', () => {
    const resolved = resolveReportCardGatewayRoles(
      ['roles.student', 'roles.student@IR2O2O8OhO3w'],
      'roles.student@IR2O2O8OhO3w',
    );
    assert.equal(resolved.activeRole, 'roles.student@IR2O2O8OhO3w');
  });

  it('treats /api/v1/report-card/hq/dashboard as the report-card service', () => {
    assert.equal(isReportCardServicePath('/api/v1/report-card/hq/dashboard'), true);
    assert.equal(isReportCardServicePath('/my-profile/hq/published-flows'), true);
    assert.equal(isReportCardServicePath('/report-card/hq/published-flows'), true);
    assert.equal(isReportCardServicePath('/api/v1/sso/me/report-card'), false);
    assert.equal(isReportCardServicePath('/myprofile/admin'), false);
    assert.equal(
      reportCardSessionMayAccessApis(
        ['roles.student', 'apps.report-card.roles.app-manager@IR2O2'],
        '/api/v1/report-card/hq/dashboard',
      ),
      true,
    );
  });

  it('ignores stored injected roles.student and still picks app-manager', () => {
    const resolved = resolveReportCardGatewayRoles(
      ['roles.student', 'apps.report-card.roles.app-manager@IR2O2', 'apps.improvement.roles.graduate@IR2O2'],
      'roles.student',
    );
    assert.equal(resolved.activeRole, 'apps.report-card.roles.app-manager@IR2O2');
  });

  it('uses stored report-card app-manager when it is not in the session role bag', () => {
    const resolved = resolveReportCardGatewayRoles(
      ['roles.student', 'apps.improvement.roles.graduate@IR2O2'],
      'apps.report-card.roles.app-manager@IR2O2',
    );
    assert.equal(resolved.activeRole, 'apps.report-card.roles.app-manager@IR2O2');
    assert.deepEqual(resolved.roles, [
      'apps.improvement.roles.graduate@IR2O2',
      'apps.report-card.roles.app-manager@IR2O2',
    ]);
  });
});
