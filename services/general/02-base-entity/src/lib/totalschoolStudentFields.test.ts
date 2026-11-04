import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  parseTotalschoolStudentFields,
  TOTALSCHOOL_STUDENT_COLUMNS,
} from './totalschoolStudentFields.js'

describe('parseTotalschoolStudentFields', () => {
  it('returns all columns when fields omitted', () => {
    assert.deepEqual(parseTotalschoolStudentFields(undefined), [...TOTALSCHOOL_STUDENT_COLUMNS])
    assert.deepEqual(parseTotalschoolStudentFields(''), [...TOTALSCHOOL_STUDENT_COLUMNS])
    assert.deepEqual(parseTotalschoolStudentFields([]), [...TOTALSCHOOL_STUDENT_COLUMNS])
  })

  it('parses comma-separated and array inputs', () => {
    assert.deepEqual(parseTotalschoolStudentFields('firstname,lastname,id'), [
      'firstname',
      'lastname',
      'id',
    ])
    assert.deepEqual(parseTotalschoolStudentFields(['firstname', 'lastname']), [
      'firstname',
      'lastname',
    ])
  })

  it('rejects unknown columns', () => {
    assert.throws(() => parseTotalschoolStudentFields('firstname,password'), /password/)
  })
})
