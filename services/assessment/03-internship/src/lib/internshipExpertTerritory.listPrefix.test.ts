import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  isNationwideOrgScope,
  resolveExpertListOrgPathPrefix,
} from './internshipExpertTerritory.js';

describe('resolveExpertListOrgPathPrefix', () => {
  it('HQ may use empty / IR2O2 as nationwide', () => {
    assert.deepEqual(resolveExpertListOrgPathPrefix({ allowNationwide: true, scopeRaw: '' }), {
      ok: true,
      prefix: '',
    });
    assert.deepEqual(resolveExpertListOrgPathPrefix({ allowNationwide: true, scopeRaw: 'IR2O2' }), {
      ok: true,
      prefix: '',
    });
  });

  it('region/province with empty or IR2O2 is denied', () => {
    const empty = resolveExpertListOrgPathPrefix({ allowNationwide: false, scopeRaw: '' });
    assert.equal(empty.ok, false);
    if (!empty.ok) assert.equal(empty.status, 403);

    const root = resolveExpertListOrgPathPrefix({ allowNationwide: false, scopeRaw: 'IR2O2' });
    assert.equal(root.ok, false);
    if (!root.ok) assert.equal(root.status, 403);
  });

  it('territory prefix is kept for non-nationwide roles', () => {
    assert.deepEqual(
      resolveExpertListOrgPathPrefix({ allowNationwide: false, scopeRaw: 'IR2O2O9Oc' }),
      { ok: true, prefix: 'IR2O2O9Oc' },
    );
  });

  it('isNationwideOrgScope matches root forms', () => {
    assert.equal(isNationwideOrgScope(''), true);
    assert.equal(isNationwideOrgScope('IR2O2'), true);
    assert.equal(isNationwideOrgScope('ir2o2'), true);
    assert.equal(isNationwideOrgScope('IR2O2O9'), false);
  });
});
