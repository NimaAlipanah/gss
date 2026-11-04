import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  evaluateGuestGeographicScope,
  evaluateGuestTerritoryPolicy,
  evaluateTerritoryListRule,
  normalizeGuestStudentAddParams,
  schoolPathMatchesTerritoryList,
} from './guestStudentTerritoryPolicy.js';

const ORIGIN = 'IR2O2O8OhO3w';
const HOST_SAME_REGION = 'IR2O2O8OhO3x';
const HOST_SAME_PROVINCE = 'IR2O2O8OiO1a';
const HOST_OTHER_PROVINCE = 'IR2O2O9OhO3w';

describe('guestStudentTerritoryPolicy', () => {
  it('normalizes legacy enabled-only payload', () => {
    const p = normalizeGuestStudentAddParams({ enabled: true });
    assert.equal(p.enabled, true);
    assert.equal(p.removalEnabled, false);
    assert.equal(p.geographicScope, 'nationwide');
    assert.equal(normalizeGuestStudentAddParams({ removalEnabled: true }).removalEnabled, true);
    assert.equal(p.originExport.mode, 'allow_all');
    assert.equal(p.hostImport.mode, 'allow_all');
  });

  it('matches school under province/region list paths', () => {
    assert.equal(schoolPathMatchesTerritoryList(ORIGIN, ['IR2O2O8']), true);
    assert.equal(schoolPathMatchesTerritoryList(ORIGIN, ['IR2O2O8Oh']), true);
    assert.equal(schoolPathMatchesTerritoryList(ORIGIN, ['IR2O2O9']), false);
  });

  it('enforces geographic same_region / same_province', () => {
    assert.equal(
      evaluateGuestGeographicScope(ORIGIN, HOST_SAME_REGION, 'same_region').ok,
      true,
    );
    assert.equal(
      evaluateGuestGeographicScope(ORIGIN, HOST_SAME_PROVINCE, 'same_region').ok,
      false,
    );
    assert.equal(
      evaluateGuestGeographicScope(ORIGIN, HOST_SAME_PROVINCE, 'same_province').ok,
      true,
    );
    assert.equal(
      evaluateGuestGeographicScope(ORIGIN, HOST_OTHER_PROVINCE, 'same_province').ok,
      false,
    );
    assert.equal(
      evaluateGuestGeographicScope(ORIGIN, HOST_OTHER_PROVINCE, 'nationwide').ok,
      true,
    );
  });

  it('deny_list blocks listed origin provinces', () => {
    assert.equal(
      evaluateTerritoryListRule(ORIGIN, { mode: 'deny_list', paths: ['IR2O2O8'] }),
      false,
    );
    assert.equal(
      evaluateTerritoryListRule(HOST_OTHER_PROVINCE, { mode: 'deny_list', paths: ['IR2O2O8'] }),
      true,
    );
  });

  it('allow_list only allows listed host regions', () => {
    const r = evaluateGuestTerritoryPolicy({
      originSchoolOrgPath: ORIGIN,
      hostSchoolOrgPath: HOST_SAME_REGION,
      policy: {
        geographicScope: 'nationwide',
        originExport: { mode: 'allow_all', paths: [] },
        hostImport: { mode: 'allow_list', paths: ['IR2O2O8Oh'] },
      },
    });
    assert.equal(r.ok, true);

    const blocked = evaluateGuestTerritoryPolicy({
      originSchoolOrgPath: ORIGIN,
      hostSchoolOrgPath: HOST_OTHER_PROVINCE,
      policy: {
        geographicScope: 'nationwide',
        originExport: { mode: 'allow_all', paths: [] },
        hostImport: { mode: 'allow_list', paths: ['IR2O2O8Oh'] },
      },
    });
    assert.equal(blocked.ok, false);
    if (!blocked.ok) assert.equal(blocked.reason, 'host_import_denied');
  });

  it('origin deny_all blocks export', () => {
    const r = evaluateGuestTerritoryPolicy({
      originSchoolOrgPath: ORIGIN,
      hostSchoolOrgPath: HOST_SAME_REGION,
      policy: {
        geographicScope: 'nationwide',
        originExport: { mode: 'deny_all', paths: [] },
        hostImport: { mode: 'allow_all', paths: [] },
      },
    });
    assert.equal(r.ok, false);
    if (!r.ok) assert.equal(r.reason, 'origin_export_denied');
  });
});
