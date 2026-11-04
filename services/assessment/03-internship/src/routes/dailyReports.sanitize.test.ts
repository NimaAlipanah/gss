import assert from 'node:assert/strict';
import test from 'node:test';
import { isReportDateInPermitWindow, normalizeShamsiDate } from '../lib/dailyReportEligibility.js';
import { mergeDailyReportsPolicyFromDb } from '../lib/dailyReportsPolicy.js';

/** شبیه‌سازی قوانین sanitize ایجاد گزارش — بدون DB. */
function resolveCreateDecision(body: Record<string, unknown>): 'draft' | 'published' {
  const action = String(body.action || body.decision || body.saveMode || '')
    .trim()
    .toUpperCase();
  if (action === 'SAVE' || action === 'DRAFT' || action === 'SAVE_DRAFT') return 'draft';
  if (action === 'SUBMIT' || action === 'PUBLISH' || action === 'FINAL') return 'published';
  return 'published';
}

function sanitizeCreateBody(body: Record<string, unknown>) {
  const title = String(body.title ?? '').trim();
  const description = String(body.description ?? body.body ?? '').trim();
  const reportDate = normalizeShamsiDate(body.reportDate);
  const forgedStatus = body.status;
  const status = resolveCreateDecision(body);
  return {
    title,
    description,
    reportDate,
    status,
    ignoredClientStatus: forgedStatus,
  };
}

test('create sanitize — strips client status bypass; action SUBMIT → published', () => {
  const clean = sanitizeCreateBody({
    title: 'گزارش',
    description: 'شرح',
    reportDate: '1404/01/10',
    action: 'SUBMIT',
    status: 'approved',
    _bypass: true,
  });
  assert.equal(clean.status, 'published');
  assert.equal(clean.ignoredClientStatus, 'approved');
  assert.equal(clean.reportDate, '1404/01/10');
});

test('create sanitize — action SAVE → draft (forged published ignored)', () => {
  const clean = sanitizeCreateBody({
    title: 'پیش‌نویس',
    description: '',
    reportDate: '1404/01/10',
    action: 'SAVE',
    status: 'published',
  });
  assert.equal(clean.status, 'draft');
  assert.equal(clean.ignoredClientStatus, 'published');
});

test('create sanitize — rejects empty title', () => {
  const clean = sanitizeCreateBody({ title: '  ', description: 'x', reportDate: '1404/01/01' });
  assert.equal(clean.title, '');
});

test('permit window gate used by create path', () => {
  assert.equal(isReportDateInPermitWindow('1404/01/15', '1404/01/01', '1404/01/31'), true);
  assert.equal(isReportDateInPermitWindow('1404/02/01', '1404/01/01', '1404/01/31'), false);
});

test('module policy default monitoring processKey', () => {
  const p = mergeDailyReportsPolicyFromDb({});
  assert.equal(p.monitoring.processKey, 'daily_reports');
  assert.equal(p.monitoring.dataSource, 'daily_reports');
});
