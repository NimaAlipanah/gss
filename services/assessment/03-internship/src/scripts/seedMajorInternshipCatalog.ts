/**
 * بارگذاری/به‌روزرسانی internship.major_internship_catalog از data/major_internship_hours.csv
 * Usage: npm run seed:major-internship-catalog [-- --force]
 */
import { seedMajorInternshipCatalogFromCsv } from '../lib/majorInternshipCatalogRepo.js';
import { resolveMajorInternshipHoursCsvPath } from '../lib/majorInternshipCatalogCsv.js';

const force = process.argv.includes('--force');

async function main() {
  console.log(`[seed:major-internship-catalog] CSV: ${resolveMajorInternshipHoursCsvPath()}`);
  const result = await seedMajorInternshipCatalogFromCsv({ force });
  if (result.skipped) {
    console.log('[seed:major-internship-catalog] table already populated — use --force to re-import');
  } else {
    console.log(`[seed:major-internship-catalog] upserted ${result.inserted} rows`);
  }
}

main().catch((e) => {
  console.error('[seed:major-internship-catalog]', e);
  process.exit(1);
});
