import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  assertHrmEblaghLookupQuery,
  computeIsAttachment,
  computeIsMainOrgUnit,
  mapHrmEblaghDbRow,
  normalizeHrmEmployeeId,
  normalizeHrmNationalId,
  normalizeHrmOrgUnitCode,
  normalizeHrmPrRandId,
  parseHrmEblaghLookupQuery,
  resolveHrmOrgUnitPostingCodes,
  type HrmEblaghDbRow,
} from './hrmEblaghMoalemNemone.js'

describe('normalizeHrmNationalId', () => {
  it('pads and strips non-digits', () => {
    assert.equal(normalizeHrmNationalId('9990005011'), '9990005011')
    assert.equal(normalizeHrmNationalId(' ۹۹۹۰۰۰۵۰۱۱ '), '9990005011')
    assert.equal(normalizeHrmNationalId('89391483'), '0089391483')
  })
})

describe('normalizeHrmEmployeeId / prRandId', () => {
  it('trims employee and person ids', () => {
    assert.equal(normalizeHrmEmployeeId(' 26249548 '), '26249548')
    assert.equal(normalizeHrmPrRandId(' tda:1nnbsocnfv.66f '), 'tda:1nnbsocnfv.66f')
  })
})

describe('parseHrmEblaghLookupQuery', () => {
  it('accepts singular and plural keys', () => {
    const q = parseHrmEblaghLookupQuery({
      prRandId: 'tda:abc',
      nationalIds: ['9990005011', 'bad'],
      employeeId: '26249548',
    })
    assert.deepEqual(q.prRandIds, ['tda:abc'])
    assert.deepEqual(q.nationalIds, ['9990005011'])
    assert.deepEqual(q.employeeIds, ['26249548'])
    assert.deepEqual(q.orgUnitCodes, [])
    assert.equal(q.includeMainSchool, true)
  })

  it('accepts orgUnitCode as the only lookup key', () => {
    const q = parseHrmEblaghLookupQuery({
      orgUnitCode: '80061108',
    })
    assert.deepEqual(q.orgUnitCodes, ['80061108'])
    assert.equal(q.includeMainSchool, true)
    assert.doesNotThrow(() => assertHrmEblaghLookupQuery(q))
  })

  it('accepts login + main school codes and includeMainSchool=false', () => {
    const q = parseHrmEblaghLookupQuery({
      orgUnitCodes: ['80061108', '10479604'],
      includeMainSchool: false,
    })
    assert.deepEqual(q.orgUnitCodes, ['80061108', '10479604'])
    assert.equal(q.includeMainSchool, false)
  })

  it('requires at least one key', () => {
    assert.throws(() => assertHrmEblaghLookupQuery(parseHrmEblaghLookupQuery({})), /الزامی/)
  })
})

describe('resolveHrmOrgUnitPostingCodes', () => {
  it('annex + includeMainSchool: posting codes of annex and main, not sister annexes', () => {
    const codes = resolveHrmOrgUnitPostingCodes({
      requestedCodes: ['80061108'],
      includeMainSchool: true,
      mainsOfRequestedPostings: ['10479604'],
    })
    assert.deepEqual(codes, ['80061108', '10479604'])
    assert.ok(!codes.includes('99999999'))
  })

  it('includeMainSchool false: only the requested posting school', () => {
    assert.deepEqual(
      resolveHrmOrgUnitPostingCodes({
        requestedCodes: ['80061108'],
        includeMainSchool: false,
        mainsOfRequestedPostings: ['10479604'],
      }),
      ['80061108'],
    )
  })

  it('login on main: stays on that posting code even if a sister annex exists in data', () => {
    assert.deepEqual(
      resolveHrmOrgUnitPostingCodes({
        requestedCodes: ['10479604'],
        includeMainSchool: true,
        mainsOfRequestedPostings: ['10479604'],
      }),
      ['10479604'],
    )
  })
})

describe('mapHrmEblaghDbRow', () => {
  it('maps sample row and flags main org unit', () => {
    const db: HrmEblaghDbRow = {
      row_id: 1745000,
      empt1_employees_id: '26249548',
      empt1_employees_name: 'صدیقه',
      empt1_employees_lastname: 'کریمیان   سیچانی',
      empt1_employees_nationalid: '9990005011',
      orgt1_orgunits_code: '95063609',
      orgt1_orgunits_desc: 'شهیدرویگری',
      bkft3_teachinghourtype_pkey: '1',
      bkft3_teachinghourtype_description: 'موظف',
      bkft2_significationdetail_hours: '36',
      orgt3_orgposition_desc: 'مدیر مدرسه دوره ابتدایی',
      orgt3_orgposition_code: '13946',
      orgt1_orgunits_code_main: '95063609',
      orgt1_orgunits_desc_main: 'شهیدرویگری',
      bkft2_significationdetail_salarycondition: '9',
      pr_rand_id: 'tda:1nnbsocnfv.66f',
      or_path: 'IR2O2O4OfO23',
      or_main_path: 'IR2O2O4OfO23',
      regioncode: '1702',
      orgt46_unitattribute_code: null,
      orgt46_unitattribute_desc: null,
      schoolgendercode: '1',
      schoolgendervalue: 'پسرانه',
      pubt7_educationalperiod_code: '3',
      pubt7_educationalperiod_desc: 'ابتدایی',
      bkft86_supervisor_pkey: null,
      meta: null,
      orgt39_runtypeeduunit_pkey: '1',
    }
    const mapped = mapHrmEblaghDbRow(db)
    assert.equal(mapped.rowId, 1745000)
    assert.equal(mapped.firstName, 'صدیقه')
    assert.equal(mapped.salaryCondition, '9')
    assert.equal(mapped.teachingHourTypeDesc, 'موظف')
    assert.equal(mapped.isMainOrgUnit, true)
    assert.equal(mapped.isAttachment, false)
    assert.equal(computeIsMainOrgUnit('9'), true)
    assert.equal(computeIsMainOrgUnit('1'), false)
    assert.equal(computeIsMainOrgUnit(null), false)
    assert.equal(computeIsAttachment('80061108', '10479604'), true)
    assert.equal(computeIsAttachment('10479604', '10479604'), false)
    assert.equal(computeIsAttachment('10479604', null), false)
    assert.equal(normalizeHrmOrgUnitCode(' ۸۰۰۶۱۱۰۸ '), '80061108')
  })
})
