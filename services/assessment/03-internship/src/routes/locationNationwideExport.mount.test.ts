/**
 * IDOR: location-nationwide-export must reject foreign provincePath like permit-nationwide-export.
 * روی برنچ دسترسی، nationwide = دریل مدرسه است؛ کارشناس با سقف پیش‌فرض ممکن است 403 عمق بگیرد —
 * آن را با رد قلمرو اشتباه نگیر.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import express from 'express';
import hqAnalyticsRouter from './hqAnalytics.js';
import { userFromGatewayHeaders } from '../middleware/auth.js';
import { endInternshipPools } from '../db/readWritePools.js';
import { closeRedisClient } from '../lib/redis.js';
import { closeHttpRedisClient } from '../lib/redisHttpCache/client.js';

const API = '/api/v1/internship/hq';
const PROVINCE = 'apps.internship.roles.province-expert@IR2O2O8';
const REGION = 'apps.internship.roles.region-expert@IR2O2O8Oh';
const HQ = 'apps.internship.roles.hq@IR2O2';
const APP_MANAGER = 'apps.internship.roles.app-manager@IR2O2';

function headers(role: string): Record<string, string> {
  return {
    'X-User-Id': 'location-export-idor',
    'X-User-Roles': role,
    'X-Active-Role': role,
  };
}

describe('GET /hq/analytics/location-nationwide-export territory gate', () => {
  let baseUrl = '';
  let close: (() => void) | undefined;

  before(async () => {
    const app = express();
    app.use(express.json());
    app.use('/api/v1/internship', userFromGatewayHeaders);
    app.use(API, hqAnalyticsRouter);
    await new Promise<void>((resolve, reject) => {
      const server = app.listen(0, () => {
        const addr = server.address();
        if (!addr || typeof addr === 'string') {
          reject(new Error('no port'));
          return;
        }
        baseUrl = `http://127.0.0.1:${addr.port}`;
        close = () => server.close();
        resolve();
      });
    });
  });

  after(async () => {
    close?.();
    await Promise.all([endInternshipPools(), closeRedisClient(), closeHttpRedisClient()]);
  });

  it('province expert cannot export another province (403)', async () => {
    const res = await fetch(
      `${baseUrl}${API}/analytics/location-nationwide-export?provincePath=IR2O2O9`,
      { headers: headers(PROVINCE) },
    );
    const body = (await res.json()) as { ok?: boolean; message?: string };
    assert.equal(res.status, 403);
    assert.equal(body.ok, false);
    assert.match(String(body.message ?? ''), /استان|قلمرو|دسترسی|لایه/);
  });

  it('region expert cannot export foreign province (403)', async () => {
    const res = await fetch(
      `${baseUrl}${API}/analytics/location-nationwide-export?provincePath=IR2O2O9`,
      { headers: headers(REGION) },
    );
    assert.equal(res.status, 403);
  });

  it('province expert own province is not rejected as foreign territory', async () => {
    const res = await fetch(
      `${baseUrl}${API}/analytics/location-nationwide-export?provincePath=IR2O2O8`,
      { headers: headers(PROVINCE) },
    );
    const body = (await res.json()) as { message?: string };
    if (res.status === 403) {
      assert.doesNotMatch(String(body.message ?? ''), /استان انتخابی خارج/);
      assert.match(String(body.message ?? ''), /لایه|باز نیست|بسته/);
    } else {
      assert.ok(res.status < 500);
    }
  });

  it('hq foreign province is not rejected as foreign territory when depth allows or unrestricted', async () => {
    const res = await fetch(
      `${baseUrl}${API}/analytics/location-nationwide-export?provincePath=IR2O2O9`,
      { headers: headers(HQ) },
    );
    const body = (await res.json()) as { message?: string };
    if (res.status === 403) {
      assert.doesNotMatch(String(body.message ?? ''), /استان انتخابی خارج/);
    } else {
      assert.ok(res.status < 500);
    }
  });

  it('app manager can request provincePath without territory/access 403', async () => {
    const res = await fetch(
      `${baseUrl}${API}/analytics/location-nationwide-export?provincePath=IR2O2O9`,
      { headers: headers(APP_MANAGER) },
    );
    assert.notEqual(res.status, 403);
    assert.ok(res.status < 500);
  });
});
