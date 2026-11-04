#!/usr/bin/env node
import { execSync } from 'node:child_process';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BUNDLE = path.join(ROOT, 'src', 'legacy', 'legacyBundle.jsx');
const REPO = path.resolve(ROOT, '../..');

const content = execSync(
  'git show main:frontends/assessment/03-mf-internship/src/legacy/legacyBundle.jsx',
  { encoding: 'buffer', cwd: REPO, maxBuffer: 64 * 1024 * 1024 },
);
await fs.writeFile(BUNDLE, content);
console.log('[restore-main-bundle] restored from main');
