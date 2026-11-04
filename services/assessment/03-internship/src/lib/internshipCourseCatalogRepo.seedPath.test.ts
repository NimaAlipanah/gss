import assert from 'node:assert/strict';
import test from 'node:test';

test('boot ensureInternshipCourseCatalogTable does not seed from a local file', async () => {
  const { readFileSync } = await import('node:fs');
  const { dirname, join } = await import('node:path');
  const { fileURLToPath } = await import('node:url');
  const dir = dirname(fileURLToPath(import.meta.url));
  const src = readFileSync(join(dir, 'internshipCourseCatalogRepo.ts'), 'utf8');
  const boot = readFileSync(join(dir, '../db/index.ts'), 'utf8');

  const ensureFn = src.slice(
    src.indexOf('export async function ensureInternshipCourseCatalogTable'),
    src.indexOf('export async function countInternshipCourseCatalogRows'),
  );
  assert.match(ensureFn, /CREATE TABLE IF NOT EXISTS internship\.internship_course_catalog/);
  assert.doesNotMatch(ensureFn, /seedInternshipCourseCatalogFromSql/);
  assert.doesNotMatch(ensureFn, /readFileSync/);
  assert.doesNotMatch(ensureFn, /existsSync/);
  assert.match(boot, /ensureInternshipCourseCatalogTable/);
});
