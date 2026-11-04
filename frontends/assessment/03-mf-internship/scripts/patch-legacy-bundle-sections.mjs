#!/usr/bin/env node
/**
 * Patch only selected legacy-prototype sections into legacyBundle.jsx
 * without regenerating the full bundle (keeps CRLF + unchanged sections intact).
 *
 * Usage: node scripts/patch-legacy-bundle-sections.mjs [rel/path ...]
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MF_ROOT = path.resolve(__dirname, '..');
const PROTO = path.join(MF_ROOT, 'legacy-prototype');
const BUNDLE = path.join(MF_ROOT, 'src', 'legacy', 'legacyBundle.jsx');

const DEFAULT_PATCH = [
  'helper/actions.js',
  'features/manager/AdminStaffAssignmentManagerPage.jsx',
  'features/manager/ClassDetailPage.jsx',
  'features/manager/ClassManagementPage.jsx',
  'features/manager/StudentsDirectoryPage.jsx',
];

/** Grade/certificate surgical patch — insert after anchor when section missing in bundle. */
const INSERT_AFTER = {
  'helper/services/classGradesApi.js': 'helper/services/dailyReportsApi.js',
  'helper/services/courseSurveysApi.js': 'helper/services/dailyReportsApi.js',
  'components/Alert.jsx': 'components/ApprovalTimeline.jsx',
  'components/Spinner.jsx': 'components/Stars.jsx',
  'features/shared/GradeClassDetailPanel.jsx': 'features/shared/FlowWizardChrome.jsx',
  'features/shared/GradeClassListUi.jsx': 'features/shared/GradeClassDetailPanel.jsx',
  'features/shared/GradeEntryGuideModal.jsx': 'features/shared/GradeClassListUi.jsx',
  'features/shared/GradeEntryTable.jsx': 'features/shared/GradeEntryGuideModal.jsx',
};

const GRADE_SURGICAL_PATCH = [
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

/** Same as gen-legacy-bundle.mjs */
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
  return kept.join('\n');
}

const NEXT_SECTION = /\r?\n\/\* ===== /;
const FOOTER = /\r?\n\/\* ---- expose/;

function sectionEnd(code, start, markerLen) {
  const tail = code.slice(start + markerLen);
  const nextSection = tail.search(NEXT_SECTION);
  const footer = tail.search(FOOTER);
  if (nextSection >= 0 && footer >= 0) return start + markerLen + Math.min(nextSection, footer);
  if (nextSection >= 0) return start + markerLen + nextSection;
  if (footer >= 0) return start + markerLen + footer;
  return code.length;
}

function replaceSection(code, rel, block) {
  const marker = `/* ===== ${rel} ===== */`;
  const start = code.indexOf(marker);
  if (start < 0) throw new Error(`missing section: ${rel}`);
  const end = sectionEnd(code, start, marker.length);
  return code.slice(0, start) + block + code.slice(end);
}

function insertSectionAfter(code, anchorRel, rel, block) {
  const anchor = `/* ===== ${anchorRel} ===== */`;
  const start = code.indexOf(anchor);
  if (start < 0) throw new Error(`missing anchor section: ${anchorRel}`);
  const insertAt = sectionEnd(code, start, anchor.length);
  return code.slice(0, insertAt) + block + code.slice(insertAt);
}

function patchOrInsertSection(code, rel, block) {
  const marker = `/* ===== ${rel} ===== */`;
  if (code.includes(marker)) return replaceSection(code, rel, block);
  const anchorRel = INSERT_AFTER[rel];
  if (!anchorRel) throw new Error(`missing section and no insert anchor: ${rel}`);
  return insertSectionAfter(code, anchorRel, rel, block);
}

async function main() {
  const argv = process.argv.slice(2);
  const relPaths = argv.includes('--grade-surgical')
    ? GRADE_SURGICAL_PATCH
    : argv.filter((a) => !a.startsWith('--')).length
      ? argv.filter((a) => !a.startsWith('--'))
      : DEFAULT_PATCH;
  let bundle = await fs.readFile(BUNDLE, 'utf8');

  for (const rel of relPaths) {
    const raw = await fs.readFile(path.join(PROTO, rel), 'utf8');
    const block = `\n/* ===== ${rel} ===== */\n${stripModuleSyntax(raw)}\n`;
    const hadSection = bundle.includes(`/* ===== ${rel} ===== */`);
    bundle = patchOrInsertSection(bundle, rel, block);
    console.log(
      `[patch-legacy-bundle] ${hadSection ? 'patched' : 'inserted'} ${rel}`,
    );
  }

  await fs.writeFile(BUNDLE, bundle, 'utf8');
  console.log(`[patch-legacy-bundle] wrote ${path.relative(MF_ROOT, BUNDLE)}`);
}

main().catch((err) => {
  console.error('[patch-legacy-bundle] FAILED:', err);
  process.exit(1);
});
