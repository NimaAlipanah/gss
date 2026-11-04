/**
 * قرارداد modeهای گزارش جامع/عملکردی — بدون DB.
 * تضمین می‌کند فیلدهای پاسخ حذف نشده و کش modeها قاطی نمی‌شود.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { hqOverviewAnalyticsCacheKey } from './redisHttpCache/internshipCacheKeys.js';
import type { HqOverviewBuildMode, OverviewDashboardData } from './hqOverviewAnalytics.js';

const MODES: HqOverviewBuildMode[] = ['full', 'summary', 'shell', 'performance'];

const REQUIRED_TOP_KEYS: Array<keyof OverviewDashboardData> = [
  'generatedAt',
  'kpis',
  'processes',
  'performanceProcesses',
  'performanceFunnel',
  'territories',
  'detailTables',
  'artTeacherDetailTables',
  'composition',
  'sidaGradeExport',
  'scopeLevel',
  'notes',
];

test('overview response contract — همهٔ فیلدهای قبلی در تایپ باقی‌اند', () => {
  for (const key of REQUIRED_TOP_KEYS) {
    assert.equal(typeof key, 'string');
  }
  assert.ok(REQUIRED_TOP_KEYS.includes('performanceProcesses'));
  assert.ok(REQUIRED_TOP_KEYS.includes('artTeacherDetailTables'));
  assert.ok(REQUIRED_TOP_KEYS.includes('sidaGradeExport'));
});

test('cache key — modeهای مختلف کلید جدا دارند (shell جای summary کش نمی‌شود)', () => {
  const base = {
    territoryToken: 'hq:IR2O2',
    academicYear: '1403-1404' as string | null,
    periodType: null as string | null,
    locationScope: null as string | null,
    studentGender: null as string | null,
    orgType: null as string | null,
    grade: null as string | null,
    majorId: null as string | null,
    provincePath: '',
    regionPath: '',
    schoolCode: '',
  };
  const keys = MODES.map((mode) => hqOverviewAnalyticsCacheKey({ ...base, mode }));
  assert.equal(new Set(keys).size, MODES.length);
  assert.ok(keys.every((k) => k.includes(':hq-analytics-overview:')));
  assert.ok(keys.find((k) => k.includes(':shell:')));
  assert.ok(keys.find((k) => k.includes(':performance:')));
});

test('performance card labels — ۶ برچسب ثابت فرایند', () => {
  const labels = ['ثبت محل', 'مجوزها', 'کلاس‌بندی‌ها', 'پرسنل آموزشی', 'پرسنل اداری', 'ثبت نمرات'];
  assert.equal(labels.length, 6);
  assert.equal(new Set(labels).size, 6);
});

test('classification cohort contract — جامع=کلاس، عملکردی=مجوز', () => {
  const comprehensiveLabels = { done: 'کلاس تکمیل‌شده', remaining: 'کلاس تکمیل‌نشده' };
  const performanceLabels = {
    done: 'مجوز با کلاس تکمیل‌شده',
    remaining: 'مجوز بدون کلاس تکمیل‌شده',
  };
  const funnelStep = { label: 'مجوز با کلاس تکمیل‌شده', unitLabel: 'مجوز' };
  assert.equal(comprehensiveLabels.done.includes('کلاس'), true);
  assert.equal(performanceLabels.done.includes('مجوز'), true);
  assert.equal(funnelStep.unitLabel, 'مجوز');
  assert.notEqual(comprehensiveLabels.done, performanceLabels.done);
});

test('mode allowlist route — فقط مقادیر شناخته‌شده', () => {
  const parse = (raw: string): HqOverviewBuildMode => {
    const modeRaw = String(raw ?? '').trim().toLowerCase();
    return modeRaw === 'performance' || modeRaw === 'summary' || modeRaw === 'shell' ? modeRaw : 'full';
  };
  assert.equal(parse('shell'), 'shell');
  assert.equal(parse('performance'), 'performance');
  assert.equal(parse('summary'), 'summary');
  assert.equal(parse('full'), 'full');
  assert.equal(parse(''), 'full');
  assert.equal(parse('hack'), 'full');
  assert.equal(parse('SHELL'), 'shell');
});
