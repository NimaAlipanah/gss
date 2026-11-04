/**
 * Regression: secret middleware must not block browser API when flowCallbacks router
 * is mounted at /api/v1/internship (only POST callback paths require x-internal-secret).
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import express from 'express';
import flowCallbacksRouter from './flowCallbacks.js';
import { userFromGatewayHeaders } from '../middleware/auth.js';

const API_PREFIX = '/api/v1/internship';

function listen(app: express.Express): Promise<{ baseUrl: string; close: () => void }> {
  return new Promise((resolve, reject) => {
    const server = app.listen(0, () => {
      const addr = server.address();
      if (!addr || typeof addr === 'string') {
        reject(new Error('no port'));
        return;
      }
      resolve({
        baseUrl: `http://127.0.0.1:${addr.port}`,
        close: () => server.close(),
      });
    });
  });
}

test('flowCallbacks mount — GET flow-catalog without secret reaches user auth (not 401 callback)', async () => {
  const prevSecret = process.env.FLOW_RUNTIME_INTERNAL_SECRET;
  process.env.FLOW_RUNTIME_INTERNAL_SECRET = 'prod-secret-must-not-block-browser';

  const app = express();
  app.use(express.json());
  app.use(API_PREFIX, flowCallbacksRouter);
  app.use(API_PREFIX, userFromGatewayHeaders);
  app.get(`${API_PREFIX}/flow-catalog`, (_req, res) => {
    res.json({ ok: true, data: { probe: true } });
  });

  const { baseUrl, close } = await listen(app);
  try {
    const unauth = await fetch(`${baseUrl}${API_PREFIX}/flow-catalog`);
    const unauthJson = (await unauth.json()) as { ok?: boolean; message?: string };
    assert.equal(unauth.status, 401);
    assert.equal(unauthJson.message, 'درخواست باید از Gateway ارسال شود.');
    assert.notEqual(unauthJson.message, 'Unauthorized');

    const authed = await fetch(`${baseUrl}${API_PREFIX}/flow-catalog`, {
      headers: {
        'X-User-Id': 'user-test-1',
        'X-User-Roles': 'roles.admin@IR2O2/1/2/3',
      },
    });
    const authedJson = (await authed.json()) as { ok?: boolean; data?: { probe?: boolean } };
    assert.equal(authed.status, 200);
    assert.equal(authedJson.ok, true);
    assert.equal(authedJson.data?.probe, true);
  } finally {
    close();
    if (prevSecret) process.env.FLOW_RUNTIME_INTERNAL_SECRET = prevSecret;
    else delete process.env.FLOW_RUNTIME_INTERNAL_SECRET;
  }
});

test('flowCallbacks mount — POST issue-permit without secret stays 401', async () => {
  const prevSecret = process.env.FLOW_RUNTIME_INTERNAL_SECRET;
  process.env.FLOW_RUNTIME_INTERNAL_SECRET = 'prod-secret-must-not-block-browser';

  const app = express();
  app.use(express.json());
  app.use(API_PREFIX, flowCallbacksRouter);

  const { baseUrl, close } = await listen(app);
  try {
    const res = await fetch(`${baseUrl}${API_PREFIX}/requests/case-1/issue-permit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemId: 'item-1' }),
    });
    const json = (await res.json()) as { message?: string };
    assert.equal(res.status, 401);
    assert.equal(json.message, 'Unauthorized');
  } finally {
    close();
    if (prevSecret) process.env.FLOW_RUNTIME_INTERNAL_SECRET = prevSecret;
    else delete process.env.FLOW_RUNTIME_INTERNAL_SECRET;
  }
});
