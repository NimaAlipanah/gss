import assert from 'node:assert/strict';
import test from 'node:test';
import {
  evaluateGuestTeacherGeographicScope,
  evaluateGuestTeacherTerritoryPolicy,
  normalizeGuestTeacherAddParams,
} from './guestTeacherTerritoryPolicy.js';

const ORIGIN = 'IR2O2OaObOc';
const HOST_SAME_REGION = 'IR2O2OaObOd';
const HOST_OTHER_REGION = 'IR2O2OaOeOf';
const HOST_OTHER_PROVINCE = 'IR2O2OgOhOi';

test('guest teacher defaults stay disabled and nationwide', () => {
  const params = normalizeGuestTeacherAddParams({});
  assert.equal(params.enabled, false);
  assert.equal(params.removalEnabled, false);
  assert.equal(params.geographicScope, 'nationwide');
  assert.equal(params.originExport.mode, 'allow_all');
  assert.equal(params.hostImport.mode, 'allow_all');
});

test('same region blocks a host in another region', () => {
  const geo = evaluateGuestTeacherGeographicScope(ORIGIN, HOST_OTHER_REGION, 'same_region');
  assert.equal(geo.ok, false);
  if (!geo.ok) assert.equal(geo.reason, 'geo_scope_region');
  const same = evaluateGuestTeacherGeographicScope(ORIGIN, HOST_SAME_REGION, 'same_region');
  assert.equal(same.ok, true);
});

test('same province blocks another province and allows another region', () => {
  const blocked = evaluateGuestTeacherGeographicScope(ORIGIN, HOST_OTHER_PROVINCE, 'same_province');
  assert.equal(blocked.ok, false);
  const allowed = evaluateGuestTeacherGeographicScope(ORIGIN, HOST_OTHER_REGION, 'same_province');
  assert.equal(allowed.ok, true);
});

test('origin export deny list blocks the origin school', () => {
  const result = evaluateGuestTeacherTerritoryPolicy({
    originSchoolOrgPath: ORIGIN,
    hostSchoolOrgPath: HOST_SAME_REGION,
    policy: {
      geographicScope: 'nationwide',
      originExport: { mode: 'deny_list', paths: ['IR2O2Oa'] },
      hostImport: { mode: 'allow_all', paths: [] },
    },
  });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.reason, 'origin_export_denied');
});
