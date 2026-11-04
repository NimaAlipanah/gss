import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveIssuePlaceFromBirthMeta, pickFirstNonEmpty } from './personHomoIssuePlace.js';

test('resolveIssuePlaceFromBirthMeta — IssuePlace from birth_meta', () => {
  assert.equal(resolveIssuePlaceFromBirthMeta({ IssuePlace: 'بهبهان' }), 'بهبهان');
  assert.equal(resolveIssuePlaceFromBirthMeta({ issuePlace: 'تهران' }), 'تهران');
});

test('resolveIssuePlaceFromBirthMeta — ignores BirthPlace', () => {
  assert.equal(resolveIssuePlaceFromBirthMeta({ BirthPlace: 'همدان', IssuePlace: '' }), '');
});

test('pickFirstNonEmpty', () => {
  assert.equal(pickFirstNonEmpty('', 'بهبهان', 'تهران'), 'بهبهان');
});
