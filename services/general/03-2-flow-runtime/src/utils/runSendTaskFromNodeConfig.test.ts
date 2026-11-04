import assert from 'node:assert/strict';
import test from 'node:test';
import { buildSendTaskHeaders } from './runSendTaskFromNodeConfig.js';

test('buildSendTaskHeaders — includes internal secret when configured', () => {
  const prev = process.env.FLOW_RUNTIME_INTERNAL_SECRET;
  process.env.FLOW_RUNTIME_INTERNAL_SECRET = 'callback-secret-test';
  try {
    const headers = buildSendTaskHeaders();
    assert.equal(headers['x-internal-secret'], 'callback-secret-test');
    assert.equal(headers['Content-Type'], 'application/json');
  } finally {
    if (prev) process.env.FLOW_RUNTIME_INTERNAL_SECRET = prev;
    else delete process.env.FLOW_RUNTIME_INTERNAL_SECRET;
  }
});

test('buildSendTaskHeaders — omits secret header when unset', () => {
  const prev = process.env.FLOW_RUNTIME_INTERNAL_SECRET;
  delete process.env.FLOW_RUNTIME_INTERNAL_SECRET;
  try {
    const headers = buildSendTaskHeaders();
    assert.equal(headers['x-internal-secret'], undefined);
  } finally {
    if (prev) process.env.FLOW_RUNTIME_INTERNAL_SECRET = prev;
  }
});
