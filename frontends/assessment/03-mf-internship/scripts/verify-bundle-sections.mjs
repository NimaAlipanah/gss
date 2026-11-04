#!/usr/bin/env node
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const MF_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BUNDLE = path.join(MF_ROOT, 'src', 'legacy', 'legacyBundle.jsx');
const PROTO = path.join(MF_ROOT, 'legacy-prototype');

const FILES = [
  'helper/utils/calculations.js',
  'helper/utils/validators.js',
  'helper/services/classGradesApi.js',
  'components/Alert.jsx',
  'components/Spinner.jsx',
  'components/Btn.jsx',
  'features/shared/GradeClassDetailPanel.jsx',
  'features/shared/GradeClassListUi.jsx',
  'features/shared/GradeEntryGuideModal.jsx',
  'features/shared/GradeEntryTable.jsx',
  'features/manager/GradeManagementPage.jsx',
  'features/supervisor/SupervisorGradeEntry.jsx',
];

function stripModuleSyntax(code) {
  const lines = code.replace(/\r\n/g, '\n').split('\n');
  const kept = [];
  let inImport = false;
  for (const line of lines) {
    const t = line.trim();
    if (inImport) {
      if (/;?\s*$/.test(t) && (t.endsWith(';') || t.endsWith('"') || t.endsWith("'") || t.endsWith('}'))) {
        if (/from\s+['"][^'"]+['"]\s*;?\s*$/.test(t) || t === '}' || t.endsWith('";') || t.endsWith("';")) {
          inImport = false;
        }
      }
      continue;
    }
    if (/^import\s.+from\s+['"][^'"]+['"];?\s*$/.test(t) || /^import\s+['"][^'"]+['"];?\s*$/.test(t)) {
      continue;
    }
    if (/^import\s*\{?\s*$/.test(t) || (/^import\s*\{/.test(t) && !/from\s+['"]/.test(t))) {
      inImport = true;
      continue;
    }
    if (/^export\s+default\s+/.test(t)) continue;
    kept.push(line.replace(/^(\s*)export\s+/, '$1'));
  }
  return kept.join('\n').replace(/\s+/g, ' ').trim();
}

function extractSections(code) {
  const map = new Map();
  const re = /\/\* ===== ([^=]+?) ===== \*\//g;
  let m;
  while ((m = re.exec(code))) {
    const name = m[1].trim();
    const start = m.index + m[0].length;
    const next = code.slice(start).search(/\r?\n\/\* ===== /);
    const end = next >= 0 ? start + next : code.length;
    map.set(name, code.slice(start, end).replace(/\s+/g, ' ').trim());
  }
  return map;
}

const bundle = await fs.readFile(BUNDLE, 'utf8');
const sections = extractSections(bundle);
let mism = 0;
for (const rel of FILES) {
  const proto = stripModuleSyntax(await fs.readFile(path.join(PROTO, rel), 'utf8'));
  const sec = sections.get(rel);
  if (!sec) {
    console.error('MISSING', rel);
    mism++;
    continue;
  }
  if (proto !== sec) {
    console.error('MISMATCH', rel);
    mism++;
  }
}
if (mism) {
  console.error(`FAIL ${mism} section(s)`);
  process.exit(1);
}
console.log('OK all sections match prototype');
