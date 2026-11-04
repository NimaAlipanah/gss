import assert from 'node:assert/strict';
import test from 'node:test';
import {
  decideAnalyticsAccess,
  defaultHqAnalyticsAccessPolicy,
  mergeHqAnalyticsAccessPolicy,
  probeAnalyticsRequest,
  redactAnalyticsPayload,
} from './hqAnalyticsAccessPolicy.js';

test('پیش‌فرض: منطقه و ستاد فقط سطح خود، استان تا منطقه', () => {
  const doc = defaultHqAnalyticsAccessPolicy();
  assert.equal(doc.byRole.region_expert.overview.maxDepth, 'summary');
  assert.equal(doc.byRole.hq.grade_certificate.maxDepth, 'summary');
  assert.equal(doc.byRole.province_expert.permit.maxDepth, 'region');
  assert.equal(doc.byRole.region_expert.location.enabled, true);
  assert.equal(doc.byRole.province_expert.performance.closedPresentation, 'hidden');
});

test('merge مقادیر نامعتبر را به پیش‌فرض برمی‌گرداند و بستهٔ disabled را نگه می‌دارد', () => {
  const doc = mergeHqAnalyticsAccessPolicy({
    byRole: {
      region_expert: {
        overview: { enabled: false, closedPresentation: 'disabled', maxDepth: 'nope' },
      },
    },
  });
  assert.equal(doc.byRole.region_expert.overview.enabled, false);
  assert.equal(doc.byRole.region_expert.overview.closedPresentation, 'disabled');
  assert.equal(doc.byRole.region_expert.overview.maxDepth, 'summary');
  assert.equal(doc.byRole.hq.overview.enabled, true);
});

test('کارشناس منطقه در سطح خلاصه نمی‌تواند مدرسه یا منطقهٔ دیگر را فیلتر کند', () => {
  const policy = defaultHqAnalyticsAccessPolicy();
  const own = probeAnalyticsRequest({
    path: '/hq/analytics/overview-report',
    regionPath: 'IR2O2O1O2',
    actorRegionPath: 'IR2O2O1O2',
  });
  assert.equal(own.ok, true);
  if (!own.ok) return;
  const ownDecision = decideAnalyticsAccess({
    isAppManager: false,
    actor: 'region',
    policy,
    probe: own,
  });
  assert.equal(ownDecision.ok, true);

  const school = probeAnalyticsRequest({
    path: '/hq/analytics/overview-report',
    schoolCode: 'IR2O2O1O2O3',
    actorRegionPath: 'IR2O2O1O2',
  });
  assert.equal(school.ok, true);
  if (!school.ok) return;
  const schoolDecision = decideAnalyticsAccess({
    isAppManager: false,
    actor: 'region',
    policy,
    probe: school,
  });
  assert.equal(schoolDecision.ok, false);

  const otherRegion = probeAnalyticsRequest({
    path: '/hq/analytics/grade-certificate-territory-breakdown',
    level: 'region',
    regionPath: 'IR2O2O1O9',
    actorRegionPath: 'IR2O2O1O2',
  });
  assert.equal(otherRegion.ok, true);
  if (!otherRegion.ok) return;
  const otherDecision = decideAnalyticsAccess({
    isAppManager: false,
    actor: 'region',
    policy,
    probe: otherRegion,
  });
  assert.equal(otherDecision.ok, false);
});

test('استان در عمق منطقه مدرسه و خروجی سراسری را نمی‌بیند؛ دریل منطقه مجاز است', () => {
  const policy = defaultHqAnalyticsAccessPolicy();
  const region = probeAnalyticsRequest({
    path: '/hq/analytics/permit-territory-breakdown',
    level: 'region',
    provincePath: 'IR2O2O1',
  });
  assert.equal(region.ok, true);
  if (!region.ok) return;
  assert.equal(
    decideAnalyticsAccess({ isAppManager: false, actor: 'province', policy, probe: region }).ok,
    true,
  );

  const school = probeAnalyticsRequest({
    path: '/hq/analytics/permit-territory-breakdown',
    level: 'school',
  });
  assert.equal(school.ok, true);
  if (!school.ok) return;
  assert.equal(
    decideAnalyticsAccess({ isAppManager: false, actor: 'province', policy, probe: school }).ok,
    false,
  );

  const nationwide = probeAnalyticsRequest({ path: '/hq/analytics/permit-nationwide-export' });
  assert.equal(nationwide.ok, true);
  if (!nationwide.ok) return;
  assert.equal(
    decideAnalyticsAccess({ isAppManager: false, actor: 'province', policy, probe: nationwide }).ok,
    false,
  );
});

test('گزارش بسته‌شده حتی بدون فیلتر قلمرو رد می‌شود', () => {
  const policy = defaultHqAnalyticsAccessPolicy();
  policy.byRole.hq.performance.enabled = false;
  const probe = probeAnalyticsRequest({ path: '/hq/analytics/overview-report', mode: 'performance' });
  assert.equal(probe.ok, true);
  if (!probe.ok) return;
  const decision = decideAnalyticsAccess({ isAppManager: false, actor: 'hq', policy, probe });
  assert.equal(decision.ok, false);
  if (!decision.ok) assert.match(decision.message, /بسته/);
});

test('مدیر اپ از سقف عمق و بستن گزارش عبور می‌کند', () => {
  const policy = defaultHqAnalyticsAccessPolicy();
  policy.byRole.hq.overview.enabled = false;
  policy.byRole.hq.overview.maxDepth = 'summary';
  const probe = probeAnalyticsRequest({
    path: '/hq/analytics/school-major-progress',
    schoolCode: 'IR2O2O1O2O3',
  });
  assert.equal(probe.ok, true);
  if (!probe.ok) return;
  const decision = decideAnalyticsAccess({ isAppManager: true, actor: 'hq', policy, probe });
  assert.equal(decision.ok, true);
  if (decision.ok) assert.equal(decision.maxDepth, 'school');
});

test('کارشناس منطقه حتی با عمق مدرسه فهرست مناطق هم‌سطح را نمی‌گیرد', () => {
  const policy = defaultHqAnalyticsAccessPolicy();
  policy.byRole.region_expert.permit.maxDepth = 'school';
  const siblings = probeAnalyticsRequest({
    path: '/hq/analytics/permit-territory-breakdown',
    level: 'region',
    actorRegionPath: 'IR2O2O8O1',
  });
  assert.equal(siblings.ok, true);
  if (!siblings.ok) return;
  assert.equal(siblings.siblingRegionList, true);
  assert.equal(
    decideAnalyticsAccess({ isAppManager: false, actor: 'region', policy, probe: siblings }).ok,
    false,
  );
  const schools = probeAnalyticsRequest({
    path: '/hq/analytics/permit-territory-breakdown',
    level: 'school',
    regionPath: 'IR2O2O8O1',
    actorRegionPath: 'IR2O2O8O1',
  });
  assert.equal(schools.ok, true);
  if (!schools.ok) return;
  assert.equal(schools.siblingRegionList, false);
  assert.equal(schools.regionDrill, false);
  assert.equal(
    decideAnalyticsAccess({ isAppManager: false, actor: 'region', policy, probe: schools }).ok,
    true,
  );
});

test('سکشن‌های کلاس‌بندی/عوامل/نمره با مسیر خودِ کارشناس دریل نیستند', () => {
  const policy = defaultHqAnalyticsAccessPolicy();
  for (const path of [
    '/hq/analytics/classification-report/summary',
    '/hq/analytics/staff-assignment-report/summary',
    '/hq/analytics/grade-certificate-report/distributions',
  ]) {
    const probe = probeAnalyticsRequest({
      path,
      provincePath: 'IR2O2O8',
      regionPath: 'IR2O2O8O1',
      actorRegionPath: 'IR2O2O8O1',
    });
    assert.equal(probe.ok, true, path);
    if (!probe.ok) return;
    assert.equal(probe.schoolDrill, false, path);
    assert.equal(probe.regionDrill, false, path);
    const regionDecision = decideAnalyticsAccess({
      isAppManager: false,
      actor: 'region',
      policy,
      probe,
    });
    assert.equal(regionDecision.ok, true, path);
    const hqDecision = decideAnalyticsAccess({
      isAppManager: false,
      actor: 'hq',
      policy,
      probe,
    });
    assert.equal(hqDecision.ok, true, path);
  }
});

test('redact لایه‌های عمیق‌تر از سقف را از بدنه حذف می‌کند', () => {
  const raw = {
    byProvince: [{ total: 1 }],
    byRegion: [{ total: 2 }],
    bySchool: [{ total: 3 }],
    detailTables: { regions: [1], schools: [2], provinces: [3] },
    geoBreakdown: { byProvince: [], byRegion: [{ name: 'x', count: 1 }] },
  };
  const summary = redactAnalyticsPayload(raw, 'summary');
  assert.equal(summary.byRegion.length, 0);
  assert.equal(summary.bySchool.length, 0);
  assert.equal((summary.detailTables as { regions: unknown[] }).regions.length, 0);
  assert.equal((summary.geoBreakdown as { byRegion: unknown[] }).byRegion.length, 0);
  assert.equal(summary.byProvince.length, 1);

  const region = redactAnalyticsPayload(raw, 'region');
  assert.equal(region.byRegion.length, 1);
  assert.equal(region.bySchool.length, 0);

  const schoolRows = redactAnalyticsPayload(
    { level: 'school', rows: [{ schoolCode: '1', total: 9 }] },
    'region',
  );
  assert.equal(schoolRows.rows.length, 0);

  const regionRowsSummary = redactAnalyticsPayload(
    { level: 'region', rows: [{ regionPath: 'IR2O2O8O1', total: 2 }] },
    'summary',
  );
  assert.equal(regionRowsSummary.rows.length, 0);

  const regionRowsAllowed = redactAnalyticsPayload(
    { level: 'region', rows: [{ regionPath: 'IR2O2O8O1', total: 2 }] },
    'region',
  );
  assert.equal(regionRowsAllowed.rows.length, 1);

  const provinceRows = redactAnalyticsPayload(
    { level: 'province', rows: [{ provincePath: 'IR2O2O8', total: 4 }] },
    'summary',
  );
  assert.equal(provinceRows.rows.length, 1);
});
