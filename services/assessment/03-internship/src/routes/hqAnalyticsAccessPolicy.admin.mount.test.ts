/**
 * ACL ماتریس کامل سیاست دسترسی گزارش‌ها:
 * GET فقط hq_runtime / app-manager؛ PUT فقط write؛ کارشناس‌ها از access-effective استفاده کنند.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import express from 'express';
import hqAdminRouter from './hqAdmin.js';
import { userFromGatewayHeaders } from '../middleware/auth.js';
import {
  defaultHqAnalyticsAccessPolicy,
  invalidateHqAnalyticsAccessPolicyCache,
  primeHqAnalyticsAccessPolicyForTests,
} from '../lib/hqAnalyticsAccessPolicy.js';

const API = '/api/v1/internship/hq';

const REGION = 'apps.internship.roles.region-expert@IR2O2O8O1';
const PROVINCE = 'apps.internship.roles.province-expert@IR2O2O8';
const HQ = 'apps.internship.roles.hq@IR2O2';
const APP_MANAGER = 'apps.internship.roles.app-manager@IR2O2';

function listen(app: express.Express): Promise<{ baseUrl: string; close: () => void }> {
  return new Promise((resolve, reject) => {
    const server = app.listen(0, '127.0.0.1', () => {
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

function app() {
  const instance = express();
  instance.use(express.json());
  instance.use(API, userFromGatewayHeaders);
  instance.use(API, hqAdminRouter);
  return instance;
}

function headers(role: string): HeadersInit {
  return { 'X-User-Id': 'user-analytics-access-admin', 'X-User-Roles': role };
}

test('GET analytics-access-policy — کارشناس 403؛ app-manager 200', async () => {
  primeHqAnalyticsAccessPolicyForTests(defaultHqAnalyticsAccessPolicy());
  const { baseUrl, close } = await listen(app());
  try {
    for (const role of [REGION, PROVINCE, HQ]) {
      const res = await fetch(`${baseUrl}${API}/analytics-access-policy`, { headers: headers(role) });
      assert.equal(res.status, 403, `expected 403 for ${role}`);
    }

    const manager = await fetch(`${baseUrl}${API}/analytics-access-policy`, {
      headers: headers(APP_MANAGER),
    });
    const managerJson = (await manager.json()) as {
      ok?: boolean;
      data?: { byRole?: { region_expert?: { permit?: { maxDepth?: string } } } };
    };
    assert.equal(manager.status, 200);
    assert.equal(managerJson.ok, true);
    assert.equal(managerJson.data?.byRole?.region_expert?.permit?.maxDepth, 'summary');
  } finally {
    close();
    invalidateHqAnalyticsAccessPolicyCache();
  }
});

test('PUT analytics-access-policy — غیر app-manager / بدون hq_runtime → 403', async () => {
  primeHqAnalyticsAccessPolicyForTests(defaultHqAnalyticsAccessPolicy());
  const { baseUrl, close } = await listen(app());
  try {
    const body = JSON.stringify({ data: defaultHqAnalyticsAccessPolicy() });
    for (const role of [REGION, PROVINCE, HQ]) {
      const res = await fetch(`${baseUrl}${API}/analytics-access-policy`, {
        method: 'PUT',
        headers: { ...headers(role), 'Content-Type': 'application/json' },
        body,
      });
      assert.equal(res.status, 403, `expected PUT 403 for ${role}`);
      const json = (await res.json()) as { ok?: boolean };
      assert.equal(json.ok, false);
    }
  } finally {
    close();
    invalidateHqAnalyticsAccessPolicyCache();
  }
});
