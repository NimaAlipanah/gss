/**
 * بارگذاری internship.internship_course_catalog از SQL seed
 * Usage: npm run seed:internship-course-catalog [-- --force]
 */
import { pool } from '../db/index.js';
import { seedInternshipCourseCatalogFromSql } from '../lib/internshipCourseCatalogRepo.js';

const force = process.argv.includes('--force');

async function main() {
  const result = await seedInternshipCourseCatalogFromSql({ force });
  if (result.missingFile) {
    throw new Error(
      `Seed file not found. Set INTERNSHIP_COURSE_CATALOG_SEED_SQL_PATH or run: npm run gen:internship-course-catalog-seed`,
    );
  }
  if (result.skipped) {
    console.log(
      `[seed:internship-course-catalog] table already populated — use --force to re-import`,
    );
    return;
  }
  console.log(`[seed:internship-course-catalog] loaded ${result.inserted} rows from ${result.seedPath}`);
}

main()
  .catch((e) => {
    console.error('[seed:internship-course-catalog]', e);
    process.exit(1);
  })
  .finally(() => pool.end());
