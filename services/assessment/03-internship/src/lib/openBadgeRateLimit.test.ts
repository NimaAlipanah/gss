import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  createOpenBadgeRateLimiter,
  openBadgeClientKey,
} from './openBadgeRateLimit.js';

describe('openBadgeRateLimit', () => {
  it('memory store blocks after max within window', async () => {
    const limiter = createOpenBadgeRateLimiter({ store: 'memory', max: 3, windowMs: 60_000 });
    assert.equal(await limiter.isLimited('ip-a'), false);
    assert.equal(await limiter.isLimited('ip-a'), false);
    assert.equal(await limiter.isLimited('ip-a'), false);
    assert.equal(await limiter.isLimited('ip-a'), true);
    assert.equal(await limiter.isLimited('ip-b'), false);
    limiter.reset();
    assert.equal(await limiter.isLimited('ip-a'), false);
  });

  it('client key uses X-Forwarded-For only when peer is private', () => {
    const privatePeer = {
      socket: { remoteAddress: '10.0.0.5' },
      headers: { 'x-forwarded-for': '203.0.113.9, 10.0.0.5' },
      ip: '10.0.0.5',
    } as unknown as import('express').Request;
    assert.equal(openBadgeClientKey(privatePeer), '203.0.113.9');

    const publicPeer = {
      socket: { remoteAddress: '203.0.113.50' },
      headers: { 'x-forwarded-for': '198.51.100.1' },
      ip: '203.0.113.50',
    } as unknown as import('express').Request;
    assert.equal(openBadgeClientKey(publicPeer), '203.0.113.50');
  });
});
