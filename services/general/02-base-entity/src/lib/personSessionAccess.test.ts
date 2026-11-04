import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  assertRestrictedListQuery,
  isAllowedRestrictedPersonWrite,
  isElevatedBaseEntityRoles,
  isProductLookupPath,
  personKeyAllowed,
  PersonListQueryDeniedError,
} from './personSessionAccess.js'

describe('personSessionAccess', () => {
  it('treats only roles.student as non-elevated', () => {
    assert.equal(isElevatedBaseEntityRoles(['roles.student']), false)
    assert.equal(isElevatedBaseEntityRoles(['roles.student@IR2O2O8']), false)
    assert.equal(isElevatedBaseEntityRoles(['roles.student', 'roles.admin@IR2O2']), true)
    assert.equal(isElevatedBaseEntityRoles(['apps.pre-register.roles.school-principal@x']), true)
    assert.equal(isElevatedBaseEntityRoles([]), false)
  })

  it('allows restricted write only for sync and family paths', () => {
    assert.equal(isAllowedRestrictedPersonWrite('POST', '/sync-from-inquiry'), true)
    assert.equal(isAllowedRestrictedPersonWrite('POST', '/sync-address-from-inquiry'), true)
    assert.equal(isAllowedRestrictedPersonWrite('POST', '/abc/family'), true)
    assert.equal(isAllowedRestrictedPersonWrite('PATCH', '/abc/family/9'), true)
    assert.equal(isAllowedRestrictedPersonWrite('DELETE', '/abc/family/9'), true)
    assert.equal(isAllowedRestrictedPersonWrite('POST', '/'), false)
    assert.equal(isAllowedRestrictedPersonWrite('PATCH', '/abc'), false)
    assert.equal(isAllowedRestrictedPersonWrite('POST', '/abc/contacts'), false)
    assert.equal(isAllowedRestrictedPersonWrite('PUT', '/abc/demographics'), false)
  })

  it('marks product lookup paths', () => {
    assert.equal(isProductLookupPath('/prereg-student-family'), true)
    assert.equal(isProductLookupPath('/display-names'), true)
    assert.equal(isProductLookupPath('/xyz'), false)
  })

  it('requires identity for restricted list and forbids search', () => {
    assert.throws(() => assertRestrictedListQuery({ search: 'علی' }), PersonListQueryDeniedError)
    assert.throws(() => assertRestrictedListQuery({ status: '1' }), PersonListQueryDeniedError)
    assert.throws(() => assertRestrictedListQuery({ page: '2' }), PersonListQueryDeniedError)
    assert.doesNotThrow(() => assertRestrictedListQuery({ natcode: '0012345678' }))
    assert.doesNotThrow(() => assertRestrictedListQuery({ rand_id: 'cll:abc' }))
  })

  it('matches allowed person keys', () => {
    const keys = new Set(['cll:1', '42', '0012345678'])
    assert.equal(personKeyAllowed(keys, 'cll:1'), true)
    assert.equal(personKeyAllowed(keys, '42'), true)
    assert.equal(personKeyAllowed(keys, '0012345678'), true)
    assert.equal(personKeyAllowed(keys, 'other'), false)
  })
})
