/**
 * Smoke: internship_course_catalog + gate انتخاب واحد کارآموزی
 * Usage: tsx src/scripts/smokeInternshipCourseCatalog.ts
 */
import assert from 'node:assert/strict';
import { pool } from '../db/index.js';
import {
  countInternshipCourseCatalogRows,
  ensureInternshipCourseCatalogTable,
  getInternshipCourseCatalogByMajorIds,
} from '../lib/internshipCourseCatalogRepo.js';
import {
  hasPassingInternshipCourseScore,
  isGrade12Student,
  resolvePreviousAcademicYearId,
} from '../lib/internshipCourseSelectionEligibility.js';
import { evaluateStudentClassificationGates } from '../lib/classificationEligibilityRules.js';

async function main() {
  await ensureInternshipCourseCatalogTable();
  const count = await countInternshipCourseCatalogRows();
  console.log('[smoke] catalog rows:', count);
  if (count === 0) {
    console.log('[smoke] catalog empty in DB — boot does not load seed from disk; skip row lookup');
  } else {
    const byMajor = await getInternshipCourseCatalogByMajorIds(['68810', '71310', '99999']);
    assert.equal(byMajor.get('68810')?.sidaCourseId, '68819');
    assert.equal(byMajor.get('71310')?.sidaCourseId, '71319');
    assert.equal(byMajor.has('99999'), false);
    console.log('[smoke] major lookup OK (68810→68819, 71310→71319)');
  }

  assert.equal(resolvePreviousAcademicYearId('1404-1405'), 1403);
  assert.equal(isGrade12Student('12'), true);
  assert.equal(isGrade12Student('11'), false);

  assert.equal(
    hasPassingInternshipCourseScore(
      [{ courseCode: '68819', majorCode: '68810', score: 12, absence: 1, timeYear: '1403', gradeTypeId: 11 }],
      '68819',
      '68810',
    ),
    true,
  );
  assert.equal(
    hasPassingInternshipCourseScore(
      [{ courseCode: '68819', majorCode: '68810', score: 11, absence: 1, timeYear: '1403', gradeTypeId: 11 }],
      '68819',
      '68810',
    ),
    false,
  );
  console.log('[smoke] score gate logic OK');

  const blocked = evaluateStudentClassificationGates({
    majorGroupOk: true,
    majorOk: true,
    gradeMatchesPermit: true,
    alreadyInOtherClass: false,
    locationFinalized: true,
    hasConsent: true,
    blockedPriorInternshipCourseSelection: true,
  });
  assert.equal(blocked.selectable, false);
  assert.equal(blocked.ineligibilityReason, 'انتخاب واحد ندارند');
  console.log('[smoke] classification gate OK');

  const savabeghUrl = (process.env.SAVABEGH_URL || 'http://localhost:4015').replace(/\/+$/, '');
  try {
    const res = await fetch(`${savabeghUrl}/health`, { signal: AbortSignal.timeout(3000) });
    if (res.ok) {
      console.log('[smoke] savabegh health: OK — live inquiry available at runtime');
    } else {
      console.log('[smoke] savabegh health: HTTP', res.status, '(classification inquiry may return empty)');
    }
  } catch {
    console.log('[smoke] savabegh not reachable — catalog/gates OK; live score inquiry skipped');
  }

  console.log('[smoke] ALL PASSED');
}

main()
  .catch((e) => {
    console.error('[smoke] FAILED:', e);
    process.exit(1);
  })
  .finally(() => pool.end());
