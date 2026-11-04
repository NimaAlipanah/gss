import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import {
  assertGuestMembershipHostAccess,
  buildGuestMembershipEventActor,
  isGuestEndConsequencesAcknowledged,
  parseGuestMembershipId,
  sanitizeGuestEndReason,
  stripGuestClientBypassFields,
} from './guestStudentMembershipAccess.js';

function fakeReq(partial: {
  id?: string;
  activeRole?: string;
  ip?: string;
  headers?: Record<string, string>;
  body?: unknown;
}): AuthenticatedRequest {
  return {
    user: {
      id: partial.id || 'user-1',
      roles: [partial.activeRole || 'apps.internship.roles.school-manager@IR2O2OaObOd'],
      activeRole: partial.activeRole || 'apps.internship.roles.school-manager@IR2O2OaObOd',
      role: {
        level: 'school',
        orgPath: ['IR2O2OaObOd'],
      },
    },
    ip: partial.ip || '10.1.2.3',
    headers: partial.headers || {},
    body: partial.body,
  } as AuthenticatedRequest;
}

describe('guestStudentMembershipAccess', () => {
  it('parses membership UUID and rejects garbage', () => {
    assert.equal(parseGuestMembershipId('3fa85f64-5717-4562-b3fc-2c963f66afa6'), '3fa85f64-5717-4562-b3fc-2c963f66afa6');
    assert.equal(parseGuestMembershipId('not-a-uuid'), null);
    assert.equal(parseGuestMembershipId({ id: 'x' }), null);
  });

  it('requires a real reason and ignores client authority fields', () => {
    const stripped = stripGuestClientBypassFields({
      reason: 'اشتباه ثبت شده بود',
      status: 'ended',
      endedByUserId: 'attacker',
      hostSchoolOrgPath: 'IR2O2OaObOz',
      history: [{ action: 'removed' }],
    });
    assert.equal(stripped.status, undefined);
    assert.equal(stripped.endedByUserId, undefined);
    assert.equal(stripped.hostSchoolOrgPath, undefined);
    assert.equal(stripped.reason, 'اشتباه ثبت شده بود');

    const ok = sanitizeGuestEndReason({ reason: 'اشتباه ثبت شده بود', status: 'ended' });
    assert.equal(ok.ok, true);
    if (ok.ok) assert.equal(ok.reason, 'اشتباه ثبت شده بود');

    const missing = sanitizeGuestEndReason({ status: 'ended', reason: true });
    assert.equal(missing.ok, false);
    assert.equal(sanitizeGuestEndReason({ reason: 12345 }).ok, false);
    assert.equal(sanitizeGuestEndReason({ reason: '   ' }).ok, false);

    const tooShort = sanitizeGuestEndReason({ reason: 'نه' });
    assert.equal(tooShort.ok, false);
  });

  it('requires consequencesAcknowledged === true from the client body', () => {
    assert.equal(isGuestEndConsequencesAcknowledged({ consequencesAcknowledged: true }), true);
    assert.equal(isGuestEndConsequencesAcknowledged({ consequencesAcknowledged: 'true' }), false);
    assert.equal(isGuestEndConsequencesAcknowledged({}), false);
  });

  it('builds actor only from gateway session headers, not body', () => {
    const actor = buildGuestMembershipEventActor(
      fakeReq({
        id: 'manager-9',
        activeRole: 'apps.internship.roles.school-manager@IR2O2OaObOd',
        headers: {
          'x-forwarded-for': '203.0.113.9, 10.0.0.1',
          'user-agent': 'Mozilla/5.0',
          'x-request-id': 'req-abc',
        },
        body: { actorUserId: 'forged', ip: '1.1.1.1' },
      }),
    );
    assert.equal(actor.userId, 'manager-9');
    assert.equal(actor.orgPath, 'IR2O2OaObOd');
    assert.equal(actor.ip, '203.0.113.9');
    assert.equal(actor.requestId, 'req-abc');
    assert.notEqual(actor.userId, 'forged');
  });

  it('rejects host IDOR', () => {
    const ok = assertGuestMembershipHostAccess('IR2O2OaObOd', 'IR2O2OaObOd');
    assert.equal(ok.ok, true);
    const denied = assertGuestMembershipHostAccess('IR2O2OaObOc', 'IR2O2OaObOd');
    assert.equal(denied.ok, false);
    if (!denied.ok) assert.equal(denied.status, 403);
  });
});
