import test from 'node:test';
import assert from 'node:assert/strict';
import { internshipUproPrincipalAcademicYears } from './internshipUproPrincipalYear';

test('internshipUproPrincipalAcademicYears includes transition years and env list overrides', () => {
  const prevList = process.env.INTERNSHIP_UPRO_PRINCIPAL_ACADEMIC_YEARS;
  const prevSingle = process.env.INTERNSHIP_UPRO_PRINCIPAL_ACADEMIC_YEAR;
  try {
    delete process.env.INTERNSHIP_UPRO_PRINCIPAL_ACADEMIC_YEARS;
    process.env.INTERNSHIP_UPRO_PRINCIPAL_ACADEMIC_YEAR = '1404';
    assert.deepEqual(internshipUproPrincipalAcademicYears(), ['1405', '1404']);

    process.env.INTERNSHIP_UPRO_PRINCIPAL_ACADEMIC_YEARS = '1406,1405';
    assert.deepEqual(internshipUproPrincipalAcademicYears(), ['1406', '1405']);
  } finally {
    if (prevList === undefined) delete process.env.INTERNSHIP_UPRO_PRINCIPAL_ACADEMIC_YEARS;
    else process.env.INTERNSHIP_UPRO_PRINCIPAL_ACADEMIC_YEARS = prevList;
    if (prevSingle === undefined) delete process.env.INTERNSHIP_UPRO_PRINCIPAL_ACADEMIC_YEAR;
    else process.env.INTERNSHIP_UPRO_PRINCIPAL_ACADEMIC_YEAR = prevSingle;
  }
});
