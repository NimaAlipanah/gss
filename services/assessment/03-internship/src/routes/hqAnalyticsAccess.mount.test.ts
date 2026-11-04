/**
 * گیت HTTP گزارش‌ها: فیلتر و آدرس مستقیم از سقف سیاست رد نمی‌شوند.
 * سیاست از کش تست می‌آید تا به دیتابیس وصل نشود.
 */
import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import express from 'express';
import hqAnalyticsRouter from './hqAnalytics.js';
import { userFromGatewayHeaders } from '../middleware/auth.js';
import { endInternshipPools } from '../db/readWritePools.js';
import { closeRedisClient } from '../lib/redis.js';
import { closeHttpRedisClient } from '../lib/redisHttpCache/client.js';
import {
  defaultHqAnalyticsAccessPolicy,
  invalidateHqAnalyticsAccessPolicyCache,
  primeHqAnalyticsAccessPolicyForTests,
} from '../lib/hqAnalyticsAccessPolicy.js';

const API = '/api/v1/internship/hq';

after(() => Promise.all([endInternshipPools(), closeRedisClient(), closeHttpRedisClient()]));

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
  instance.use(API, hqAnalyticsRouter);
  return instance;
}

function headers(role: string): HeadersInit {
  return { 'X-User-Id': 'user-analytics-access', 'X-User-Roles': role };
}

test('گیت HTTP — منطقهٔ خلاصه مدرسه و منطقهٔ دیگر را 403 می‌کند و سیاست مؤثر را برمی‌گرداند', async () => {
  const policy = defaultHqAnalyticsAccessPolicy();
  policy.byRole.region_expert.performance.enabled = false;
  policy.byRole.region_expert.performance.closedPresentation = 'disabled';
  primeHqAnalyticsAccessPolicyForTests(policy);

  const { baseUrl, close } = await listen(app());
  try {
    const school = await fetch(
      `${baseUrl}${API}/analytics/permit-territory-breakdown?level=school&regionPath=IR2O2O8O1`,
      { headers: headers(REGION) },
    );
    const schoolJson = (await school.json()) as { message?: string };
    assert.equal(school.status, 403);
    assert.match(schoolJson.message || '', /لایه/);

    const siblings = await fetch(
      `${baseUrl}${API}/analytics/permit-territory-breakdown?level=region&provincePath=IR2O2O8`,
      { headers: headers(REGION) },
    );
    assert.equal(siblings.status, 403);

    const otherRegion = await fetch(
      `${baseUrl}${API}/analytics/permit-report/summary?regionPath=IR2O2O8O9`,
      { headers: headers(REGION) },
    );
    assert.equal(otherRegion.status, 403);

    const closed = await fetch(`${baseUrl}${API}/analytics/overview-report?mode=performance`, {
      headers: headers(REGION),
    });
    const closedJson = (await closed.json()) as { message?: string };
    assert.equal(closed.status, 403);
    assert.match(closedJson.message || '', /بسته/);

    const effective = await fetch(`${baseUrl}${API}/analytics/access-effective`, { headers: headers(REGION) });
    const effectiveJson = (await effective.json()) as {
      ok?: boolean;
      data?: { unrestricted?: boolean; actor?: string; reports?: { permit?: { maxDepth?: string }; performance?: { enabled?: boolean } } };
    };
    assert.equal(effective.status, 200);
    assert.equal(effectiveJson.data?.unrestricted, false);
    assert.equal(effectiveJson.data?.actor, 'region');
    assert.equal(effectiveJson.data?.reports?.permit?.maxDepth, 'summary');
    assert.equal(effectiveJson.data?.reports?.performance?.enabled, false);

    const manager = await fetch(`${baseUrl}${API}/analytics/access-effective`, { headers: headers(APP_MANAGER) });
    const managerJson = (await manager.json()) as { data?: { unrestricted?: boolean; reports?: { performance?: { enabled?: boolean; maxDepth?: string } } } };
    assert.equal(manager.status, 200);
    assert.equal(managerJson.data?.unrestricted, true);
    assert.equal(managerJson.data?.reports?.performance?.enabled, true);
    assert.equal(managerJson.data?.reports?.performance?.maxDepth, 'school');

    const hqSchool = await fetch(`${baseUrl}${API}/analytics/permit-nationwide-export`, { headers: headers(HQ) });
    assert.equal(hqSchool.status, 403);

    const provinceSchool = await fetch(
      `${baseUrl}${API}/analytics/permit-territory-breakdown?level=school&regionPath=IR2O2O8O1`,
      { headers: headers(PROVINCE) },
    );
    assert.equal(provinceSchool.status, 403);

    const provinceRegion = await fetch(
      `${baseUrl}${API}/analytics/permit-territory-breakdown?level=region&provincePath=IR2O2O8`,
      { headers: headers(PROVINCE) },
    );
    assert.notEqual(provinceRegion.status, 403);
  } finally {
    close();
    invalidateHqAnalyticsAccessPolicyCache();
  }
});
