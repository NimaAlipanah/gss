import assert from 'node:assert/strict';
import test from 'node:test';
import { mergeDailyReportsPolicyFromDb, DEFAULT_DAILY_REPORTS_POLICY } from '../lib/dailyReportsPolicy.js';

test('mergeDailyReportsPolicyFromDb — defaults when empty', () => {
  const p = mergeDailyReportsPolicyFromDb(null);
  assert.equal(p.monitoring.processKey, 'daily_reports');
  assert.equal(p.monitoring.dataSource, 'daily_reports');
  assert.equal(p.availability.useWindow, false);
});

test('mergeDailyReportsPolicyFromDb — patches availability window', () => {
  const p = mergeDailyReportsPolicyFromDb({
    availability: {
      useWindow: true,
      startAt: '2026-01-01T00:00:00.000Z',
      endAt: '2026-12-31T23:59:59.000Z',
      outsideWindowMessageFa: 'بسته',
    },
    monitoring: { enabled: false, tabLabel: 'گزارشات' },
  });
  assert.equal(p.availability.useWindow, true);
  assert.equal(p.availability.outsideWindowMessageFa, 'بسته');
  assert.equal(p.monitoring.enabled, false);
  assert.equal(p.monitoring.processKey, DEFAULT_DAILY_REPORTS_POLICY.monitoring.processKey);
});
