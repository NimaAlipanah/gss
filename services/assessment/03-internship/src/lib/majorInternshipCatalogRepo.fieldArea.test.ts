import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveCatalogGroupKeysForFieldArea } from './majorInternshipCatalogRepo.js';

test('resolveCatalogGroupKeysForFieldArea maps guidance field areas', () => {
  assert.deepEqual(resolveCatalogGroupKeysForFieldArea('keshavarzi'), ['grp_1']);
  assert.deepEqual(resolveCatalogGroupKeysForFieldArea('honar'), ['grp_2']);
  assert.ok(resolveCatalogGroupKeysForFieldArea('sanat').includes('grp_4'));
  assert.ok(resolveCatalogGroupKeysForFieldArea('khadamat').includes('grp_8'));
  assert.deepEqual(resolveCatalogGroupKeysForFieldArea('unknown'), []);
});
