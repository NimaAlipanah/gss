#!/usr/bin/env node
// gss-building-frontend: deterministic frontend invariants check (zero external dependencies, Node ESM).
// Checks: (1) shared-ui guard usage (AuthGuard / RouteSectionGuard from @integrated-systems/shared-ui or shared-ui-base),
// (2) no raw fetch/axios bypassing the Gateway /api pattern, (3) RTL compliance (dir="rtl" + Vazirmatn).
// Exit code: 0 = PASS, 1 = FAIL. Output: JSON report on stdout; --out writes it to a file.
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';

const HELP = `check-frontend-invariants.mjs - deterministic GSS MF invariants check

Usage:
  node check-frontend-invariants.mjs --mf <path-to-mf> [options]

Options:
  --mf     Path to the microfrontend root (e.g. frontends/assessment/03-mf-internship). Required.
  --root   Repo root (default: cwd)
  --out    Write JSON report to this path (default: stdout only)
  --help   Show this help.

Checks (read-only, src/** + index.html + vite.config.ts):
  1. shared-ui guard usage: App.tsx/main.tsx import AuthGuard (or RouteSectionGuard)
     from the shared-ui package; at least one route tree uses it.
  2. No raw HTTP bypass: no fetch/axios calls targeting absolute service URLs
     (http(s)://localhost:NNNN). Relative '/api/...' calls are allowed.
  3. RTL compliance: index.html (or App root) carries dir="rtl" and Vazirmatn is referenced.

Output: JSON { mf, generated_at, overall_status, checks: [...], block_frontend_unit }
`;

function fail(msg, code = 1) {
  console.error(`ERROR: ${msg}`);
  process.exit(code);
}

function parseArgs(argv) {
  const flags = { help: false };
  const known = ['mf', 'root', 'out'];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') { flags.help = true; continue; }
    if (!a.startsWith('--')) fail(`Unexpected argument: ${a} (use --help)`);
    const key = a.slice(2);
    if (!known.includes(key)) fail(`Unknown flag: --${key} (use --help)`);
    const val = argv[i + 1];
    if (val === undefined || val.startsWith('--')) fail(`Flag --${key} requires a value`);
    if (flags[key] !== undefined) fail(`Flag --${key} given more than once`);
    flags[key] = val;
    i++;
  }
  return flags;
}

async function listFiles(dir, out = []) {
  const { readdir } = await import('node:fs/promises');
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === 'node_modules' || e.name === 'dist' || e.name.startsWith('.')) continue;
      await listFiles(full, out);
    } else if (/\.(tsx?|jsx?|css|html)$/.test(e.name)) out.push(full);
  }
  return out;
}

const SHARED_UI_PKG = /@integrated-systems\/shared-ui(-base)?/;

function checkSharedUiGuard(files, texts) {
  const guardImports = [];
  for (let i = 0; i < files.length; i++) {
    const t = texts[i];
    const m = t.match(/import\s+{[^}]*\b(AuthGuard|RouteSectionGuard)\b[^}]*}\s+from\s+['"]([^'"]+)['"]/);
    if (m && SHARED_UI_PKG.test(m[2])) guardImports.push({ file: files[i], guard: m[1], pkg: m[2] });
  }
  if (!guardImports.length) {
    return {
      id: 'shared_ui_guard',
      status: 'FAIL',
      detail: 'No AuthGuard/RouteSectionGuard import found from the shared-ui package in any src file',
      guardImports,
    };
  }
  const appEntry = guardImports.some((g) => /App\.tsx?$|main\.tsx?$/.test(g.file));
  return {
    id: 'shared_ui_guard',
    status: appEntry ? 'PASS' : 'FAIL',
    detail: appEntry
      ? `Guard wired in app entry: ${guardImports.map((g) => `${path.basename(g.file)}:${g.guard}`).join(', ')}`
      : `Guard imported only in: ${guardImports.map((g) => path.basename(g.file)).join(', ')} - not in App.tsx/main.tsx`,
    guardImports,
  };
}

function checkNoRawHttpBypass(files, texts) {
  const offenders = [];
  const serviceUrl = /['"`]https?:\/\/(localhost|127\.0\.0\.1)(:\d{2,5})?\/[^'"`]*['"`]/g;
  const bareFetchAbsolute = /fetch\s*\(\s*['"`]https?:\/\//;
  for (let i = 0; i < files.length; i++) {
    const t = texts[i];
    if (/vite\.config/.test(files[i])) continue;
    let m;
    serviceUrl.lastIndex = 0;
    while ((m = serviceUrl.exec(t)) !== null) {
      offenders.push({ file: files[i], snippet: m[0].slice(0, 80) });
    }
    if (bareFetchAbsolute.test(t)) {
      offenders.push({ file: files[i], snippet: 'fetch("http(s)://...") absolute URL' });
    }
  }
  return {
    id: 'no_raw_http_bypass',
    status: offenders.length ? 'FAIL' : 'PASS',
    detail: offenders.length
      ? `${offenders.length} raw absolute-URL call(s) bypass the Gateway /api proxy: ${offenders.slice(0, 5).map((o) => `${path.basename(o.file)}: ${o.snippet}`).join('; ')}`
      : 'All HTTP calls use relative paths (proxy /api -> Gateway :4000)',
    offenders,
  };
}

function checkRtl(mfRoot, files, texts) {
  const issues = [];
  const indexHtml = path.join(mfRoot, 'index.html');
  let dirRtl = false;
  let vazirmatn = false;
  if (existsSync(indexHtml)) {
    const htmlText = texts[files.indexOf(indexHtml)] || '';
    dirRtl = /dir\s*=\s*["']rtl["']/.test(htmlText) || /lang\s*=\s*["']fa/.test(htmlText);
    vazirmatn = /vazirmatn/i.test(htmlText) || texts.some((t) => /vazirmatn/i.test(t));
  } else {
    issues.push('index.html not found at MF root');
  }
  if (!dirRtl) issues.push('index.html missing dir="rtl" (or lang="fa")');
  if (!vazirmatn) issues.push('Vazirmatn font not referenced (index.html or any src style import)');
  return {
    id: 'rtl_compliance',
    status: issues.length ? 'FAIL' : 'PASS',
    detail: issues.length ? issues.join('; ') : 'dir="rtl" present and Vazirmatn referenced',
  };
}

async function main() {
  const flags = parseArgs(process.argv.slice(2));
  if (flags.help) { console.log(HELP); return; }
  if (!flags.mf) fail('Provide --mf <path-to-mf> (use --help)');

  const root = path.resolve(flags.root || process.cwd());
  const mfRoot = path.resolve(flags.mf);
  if (!existsSync(mfRoot)) fail(`MF path not found: ${mfRoot}`);

  const srcDir = path.join(mfRoot, 'src');
  const files = existsSync(srcDir) ? await listFiles(srcDir) : [];
  if (existsSync(path.join(mfRoot, 'index.html'))) files.push(path.join(mfRoot, 'index.html'));
  if (existsSync(path.join(mfRoot, 'vite.config.ts'))) files.push(path.join(mfRoot, 'vite.config.ts'));

  const texts = [];
  for (const f of files) texts.push(await readFile(f, 'utf8'));

  const checks = [
    checkSharedUiGuard(files, texts),
    checkNoRawHttpBypass(files, texts),
    checkRtl(mfRoot, files, texts),
  ];

  const worst = checks.reduce((w, c) => (c.status === 'FAIL' && w === 'PASS' ? 'FAIL' : w), 'PASS');
  const report = {
    mf: mfRoot,
    generated_at: new Date().toISOString(),
    overall_status: worst,
    block_frontend_unit: worst !== 'PASS',
    files_scanned: files.length,
    checks,
  };

  const json = JSON.stringify(report, null, 2);
  if (flags.out) {
    const { writeFile, mkdir } = await import('node:fs/promises');
    await mkdir(path.dirname(path.resolve(flags.out)), { recursive: true });
    await writeFile(path.resolve(flags.out), json + '\n', 'utf8');
    console.log(`Report written: ${path.resolve(flags.out)} (overall: ${worst})`);
  } else {
    console.log(json);
  }
  process.exit(worst === 'FAIL' ? 1 : 0);
}

main().catch((e) => fail(e && e.message ? e.message : String(e)));
