import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isParentPreRegBaseEntityPath,
  parentStudentMayAccessBaseEntity,
  personsListQueryAllowedForParent,
} from './parentPreRegGatewayRoles.js';

describe('parentPreRegGatewayRoles base-entity allowlist', () => {
  it('allows persons list only with natcode or rand_id', () => {
    assert.equal(personsListQueryAllowedForParent({ natcode: '001' }), true);
    assert.equal(personsListQueryAllowedForParent({ rand_id: 'cll:1' }), true);
    assert.equal(personsListQueryAllowedForParent({}), false);
    assert.equal(personsListQueryAllowedForParent({ status: '1' }), false);
    assert.equal(personsListQueryAllowedForParent({ search: 'a', natcode: '001' }), false);
  });

  it('denies all writes on persons for parent bypass', () => {
    assert.equal(
      isParentPreRegBaseEntityPath('/api/v1/base-entity/persons', 'POST', { natcode: '1' }),
      false,
    );
    assert.equal(
      isParentPreRegBaseEntityPath('/api/v1/base-entity/persons/x/contacts', 'POST', {}),
      false,
    );
    assert.equal(
      isParentPreRegBaseEntityPath('/api/v1/base-entity/persons/sync-from-inquiry', 'POST', {}),
      false,
    );
  });

  it('allows wizard GET paths', () => {
    assert.equal(
      isParentPreRegBaseEntityPath('/api/v1/base-entity/persons', 'GET', { natcode: '123' }),
      true,
    );
    assert.equal(
      isParentPreRegBaseEntityPath('/api/v1/base-entity/persons/abc/children', 'GET', {}),
      true,
    );
    assert.equal(
      isParentPreRegBaseEntityPath('/api/v1/base-entity/persons/prereg-student-family', 'GET', {}),
      true,
    );
    assert.equal(
      isParentPreRegBaseEntityPath('/api/v1/base-entity/organs/hierarchy', 'GET', {}),
      true,
    );
  });

  it('denies unfiltered persons list for student role', () => {
    assert.equal(
      parentStudentMayAccessBaseEntity(['roles.student'], '/api/v1/base-entity/persons', 'GET', {
        page: '1',
        limit: '100',
      }),
      false,
    );
    assert.equal(
      parentStudentMayAccessBaseEntity(['roles.student'], '/api/v1/base-entity/persons', 'GET', {
        natcode: '0012345678',
      }),
      true,
    );
  });
});
