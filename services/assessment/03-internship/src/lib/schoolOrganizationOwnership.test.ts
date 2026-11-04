import assert from 'node:assert/strict';
import test from 'node:test';
import {
  schoolOwnershipFromOrgan,
  schoolOwnershipFromOrganizationTypeId,
} from './schoolOrganizationOwnership.js';

test('schoolOwnershipFromOrganizationTypeId — غیردولتی فقط کدهای سیدا', () => {
  assert.equal(schoolOwnershipFromOrganizationTypeId(4), 'non_government');
  assert.equal(schoolOwnershipFromOrganizationTypeId('25'), 'non_government');
  assert.equal(schoolOwnershipFromOrganizationTypeId(14), 'non_government');
  assert.equal(schoolOwnershipFromOrganizationTypeId(1), 'government');
  assert.equal(schoolOwnershipFromOrganizationTypeId(6), 'government');
  assert.equal(schoolOwnershipFromOrganizationTypeId(null), 'government');
  assert.equal(schoolOwnershipFromOrganizationTypeId(''), 'government');
});

test('schoolOwnershipFromOrgan — organizationtype_id از sida2 یا metadata', () => {
  assert.deepEqual(
    schoolOwnershipFromOrgan({ sida2: { organizationtype_id: 4 } }),
    { schoolOwnership: 'non_government', organizationTypeId: 4 },
  );
  assert.deepEqual(
    schoolOwnershipFromOrgan({ metadata: { sida2: { organizationtype_id: '1' } } }),
    { schoolOwnership: 'government', organizationTypeId: 1 },
  );
  assert.deepEqual(schoolOwnershipFromOrgan({ name: 'هنرستان' }), {
    schoolOwnership: 'government',
    organizationTypeId: null,
  });
});
