import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const srcRoot = join(dirname(fileURLToPath(import.meta.url)), '..');

const AUTO_SCHEMA_MARKERS = [
  'prepareInternshipSchema',
  'shouldEnsureInternshipTablesFromEnv',
  'ensureTargetDatabaseExists',
  'schemaEnsure',
  'ensureDatabase',
  'INTERNSHIP_ENSURE_TABLES',
  'INTERNSHIP_SKIP_ENSURE_TABLES',
  'INTERNSHIP_SKIP_SCHEMA_BOOTSTRAP',
  'INTERNSHIP_AUTO_CREATE_DATABASE',
];

function walkTs(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      if (name === 'scripts') continue;
      walkTs(full, out);
      continue;
    }
    if (name.endsWith('.ts') && !name.endsWith('.test.ts')) out.push(full);
  }
  return out;
}

test('سرویس کارورزی هیچ مسیر خودکاری برای DDL یا ساخت دیتابیس ندارد', () => {
  const files = walkTs(srcRoot);
  const hits: string[] = [];
  for (const file of files) {
    const src = readFileSync(file, 'utf8');
    for (const marker of AUTO_SCHEMA_MARKERS) {
      if (src.includes(marker)) hits.push(`${file} :: ${marker}`);
    }
  }
  assert.deepEqual(hits, []);

  const boot = readFileSync(join(srcRoot, 'index.ts'), 'utf8');
  assert.match(boot, /seedMajorInternshipCatalogFromCsv\(\{ skipEnsureTable: true \}\)/);
  assert.doesNotMatch(boot, /ensureTimingPermissionTables|CREATE TABLE|ALTER TABLE|CREATE DATABASE/);
});
