#!/usr/bin/env node
/**
 * gen-legacy-bundle.mjs
 *
 * Concatenates the original internship prototype source (legacy-prototype/**)
 * into a single ES module (src/legacy/legacyBundle.jsx) that exports the
 * prototype's <App/> component unchanged.
 *
 * Goal: run the EXACT previous prototype (same UI / same user journey) inside
 * this Vite microfrontend. External edus/raya/parham imports are stripped here
 * and provided instead by ./shims. The data layer (createStore remote gateway)
 * is wired to the real internship service by the shims, so "only the services
 * get connected" while the UI stays byte-for-byte the original.
 *
 * The prototype was authored to be concatenated (edus "second editor" project
 * layout), so it has no per-file imports/exports except imports.js (excluded)
 * and `export default App;` in index.js (stripped + re-emitted at the end).
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MF_ROOT = path.resolve(__dirname, '..');
const PROTO = path.join(MF_ROOT, 'legacy-prototype');
const OUT = path.join(MF_ROOT, 'src', 'legacy', 'legacyBundle.jsx');

/** Dependency-ordered helper files (must be evaluated before components/features). */
const HELPER_ORDER = [
  'helper/config/constants.js',
  'helper/config/sidaMajors.js',
  'helper/config/roles.js',
  'helper/utils/geoFilterAccess.js',
  'helper/utils/centerSurveyRanking.js',
  'helper/config/launchPhases.js',
  'helper/config/appBranding.js',
  'helper/utils/dates.js',
  'helper/utils/calculations.js',
  'helper/utils/gradeCatalogLabels.js',
  'helper/utils/formatters.js',
  'helper/services/timingPermissionDisplayHelpers.js',
  'helper/utils/mapCoordinates.js',
  'helper/utils/validators.js',
  'helper/store/data-seed.js',
  'helper/store/models.js',
  'helper/services/permission.js',
  'helper/services/internshipModuleAccessNav.js',
  'helper/services/legacyModuleWriteAccess.js',
  'helper/orgPathScope.js',
  'helper/services/schoolCapacityApi.js',
  'helper/services/locationEventsApi.js',
  'helper/services/locationSupervisorApi.js',
  'helper/services/guestTeacherApi.js',
  'helper/services/managerGrantApi.js',
  'helper/utils/hrmWageWarning.js',
  'helper/services/locationInsidePermitApi.js',
  'helper/services/guestStudentApi.js',
  'helper/services/studentFamilyApi.js',
  'helper/services/studentProfileApi.js',
  'helper/services/organTerritoryApi.js',
  'helper/services/favaConsentFileApi.js',
  'helper/services/consentLocationTemplateApi.js',
  'helper/services/permitFormSpecApi.js',
  'helper/services/workflowFormSpecApi.js',
  'helper/services/classificationFlowApi.js',
  'helper/services/staffAssignmentFlowApi.js',
  'helper/services/dailyReportsApi.js',
  'helper/services/courseSurveysApi.js',
  'helper/services/workplacesApi.js',
  'helper/services/classGradesApi.js',
  'helper/store/store.js',
  'helper/store/route.js',
  'helper/actions.js',
];

/** Markers must stay POSIX (features/foo.jsx) even when gen runs on Windows. */
function toPosix(rel) {
  return String(rel || '').split(path.sep).join('/');
}

async function listSorted(dir, ext) {
  const abs = path.join(PROTO, dir);
  const out = [];
  async function walk(d) {
    const entries = await fs.readdir(d, { withFileTypes: true });
    for (const e of entries.sort((a, b) => a.name.localeCompare(b.name))) {
      const full = path.join(d, e.name);
      if (e.isDirectory()) await walk(full);
      else if (e.name.endsWith(ext) && e.name !== '.DS_Store')
        out.push(toPosix(path.relative(PROTO, full)));
    }
  }
  await walk(abs);
  return out.sort((a, b) => a.localeCompare(b));
}

/** Remove top-level import/export statements; the prototype runs as one scope. */
function stripModuleSyntax(code) {
  const lines = code.split('\n');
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
    // single-line import ...
    if (/^import\s.+from\s+['"][^'"]+['"];?\s*$/.test(t) || /^import\s+['"][^'"]+['"];?\s*$/.test(t)) {
      continue;
    }
    // start of multi-line import { ... } from '...'
    if (/^import\s*\{?\s*$/.test(t) || (/^import\s*\{/.test(t) && !/from\s+['"]/.test(t))) {
      inImport = true;
      continue;
    }
    // export default App; / export default Foo; -> drop (re-emitted at end for App)
    // but keep `export default function/class/const/let/var ...` as a local declaration
    if (/^export\s+default\s+(?:async\s+)?function\b/.test(t) || /^export\s+default\s+class\b/.test(t)) {
      kept.push(line.replace(/^(\s*)export\s+default\s+/, '$1'));
      continue;
    }
    if (/^export\s+default\s+(?:const|let|var)\b/.test(t)) {
      kept.push(line.replace(/^(\s*)export\s+default\s+/, '$1'));
      continue;
    }
    if (/^export\s+default\s+/.test(t)) continue;
    // export const/function/... -> keep declaration without `export`
    kept.push(line.replace(/^(\s*)export\s+/, '$1'));
  }
  return kept.join('\n');
}

async function readProto(rel) {
  const code = await fs.readFile(path.join(PROTO, rel), 'utf8');
  return `\n/* ===== ${rel} ===== */\n${stripModuleSyntax(code)}\n`;
}

async function main() {
  const components = await listSorted('components', '.jsx');
  const features = await listSorted('features', '.jsx');

  const order = [...HELPER_ORDER, ...components, ...features, 'index.js'];

  const header = `/* AUTO-GENERATED by scripts/gen-legacy-bundle.mjs ??? DO NOT EDIT.
   Source of truth: legacy-prototype/**  (regenerate with: npm run gen:legacy) */
/* eslint-disable */
// @ts-nocheck
import * as React from 'react';
import * as ReactDOM from 'react-dom';
import {
  createStore,
  MIcon,
  loadCss,
  loadScript,
  showPopup,
  config,
  useTranslation,
  useConfig,
  ConfigProvider,
  BrowserRouter, Switch, Route, Link, useHistory, useLocation, useParams, useRouteMatch,
  pathJoin, basename, scanDir, getFilesListItemCodeContent, readEntryContent,
  getProjectFolderHandle, saveFilesListStatesToStorage, getDevUsersTitle, clientStore,
} from './shims';

const { useState, useEffect, useRef, useCallback, useMemo } = React;

if (typeof window !== 'undefined') {
  window.React = window.React || React;
  window.ReactDOM = window.ReactDOM || ReactDOM;
  window.ClientAppConfig = window.ClientAppConfig || {};
}
`;

  const footer = `
/* ---- expose prototype internals to the React host (auth bridge / gateway) ---- */
if (typeof window !== 'undefined') {
  window.__INTERNSHIP__ = {
    get Store() { return typeof Store !== 'undefined' ? Store : null; },
    get Actions() { return typeof Actions !== 'undefined' ? Actions : null; },
    get ROLES() { return typeof ROLES !== 'undefined' ? ROLES : null; },
    getDefaultRouteForRole:
      typeof getDefaultRouteForRole !== 'undefined' ? getDefaultRouteForRole : function () { return ''; },
    resolveAllowedRoute:
      typeof resolveAllowedRoute !== 'undefined' ? resolveAllowedRoute : function (_role, route) { return route || 'dashboard'; },
    getRouteFromHash:
      typeof getRouteFromHash !== 'undefined' ? getRouteFromHash : function () { return ''; },
  };
}

export default App;
`;

  const parts = [header];
  for (const rel of order) parts.push(await readProto(rel));
  parts.push(footer);

  await fs.mkdir(path.dirname(OUT), { recursive: true });
  await fs.writeFile(OUT, parts.join('\n'), 'utf8');

  const bytes = (await fs.stat(OUT)).size;
  console.log(
    `[gen-legacy-bundle] wrote ${path.relative(MF_ROOT, OUT)} ` +
    `(${order.length} files, ${(bytes / 1024).toFixed(1)} KB)`,
  );
}

main().catch((err) => {
  console.error('[gen-legacy-bundle] FAILED:', err);
  process.exit(1);
});
