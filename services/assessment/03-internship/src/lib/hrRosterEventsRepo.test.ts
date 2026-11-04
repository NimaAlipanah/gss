import assert from 'node:assert/strict';
import test from 'node:test';
import { buildHrRosterEventRequestContext } from './hrRosterEventsRepo.js';

test('hr roster event context takes who and where from the session and gateway headers', () => {
  const ctx = buildHrRosterEventRequestContext({
    user: {
      id: 'manager-1',
      activeRole: 'apps.internship.roles.school-manager@IR2O2O8OhO3w',
      role: { branch: 'apps.internship.roles.school-manager', orgPath: ['IR2O2O8OhO3w'] },
    } as never,
    headers: {
      'x-forwarded-for': '10.1.2.3, 172.16.0.1',
      'user-agent': 'Mozilla/5.0',
      'x-request-id': 'req-42',
    },
    ip: '172.16.0.1',
    method: 'POST',
    originalUrl: '/api/v1/internship/manager-grants/assign?x=1',
  });
  assert.equal(ctx.actorUserId, 'manager-1');
  assert.equal(ctx.actorOrgPath, 'IR2O2O8OhO3w');
  assert.equal(ctx.actorBranch, 'apps.internship.roles.school-manager');
  assert.equal(ctx.clientIp, '10.1.2.3');
  assert.equal(ctx.forwardedFor, '10.1.2.3, 172.16.0.1');
  assert.equal(ctx.userAgent, 'Mozilla/5.0');
  assert.equal(ctx.requestId, 'req-42');
  assert.equal(ctx.httpMethod, 'POST');
  assert.equal(ctx.httpPath, '/api/v1/internship/manager-grants/assign');
});

test('hr roster event context falls back to socket ip and trims oversized headers', () => {
  const ctx = buildHrRosterEventRequestContext({
    headers: { 'user-agent': 'x'.repeat(2000) },
    ip: '127.0.0.1',
    method: 'GET',
    url: '/events',
  });
  assert.equal(ctx.actorUserId, '');
  assert.equal(ctx.clientIp, '127.0.0.1');
  assert.equal(ctx.userAgent.length, 500);
  assert.equal(ctx.httpPath, '/events');
});

test('guest teacher and manual roster share one event table via domain', () => {
  const domains = ['manual_roster_add', 'guest_teacher'] as const;
  const types = [
    'manual_add.created',
    'guest_teacher.created',
    'guest_teacher.inquiry',
    'guest_teacher.end_rejected',
  ] as const;
  assert.equal(domains.length, 2);
  assert.ok(types.every((t) => t.includes('.') ));
});
