/**
 * Re-port Next app pages → React Router pages with UTF-8 safety.
 * Source: Desktop lims-frontend OR local pages-src if present.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const mfRoot = path.resolve(__dirname, '..');
const desktopApp = 'C:/Users/n.alipanah/Desktop/lims-frontend/src/app';
const pagesSrc = fs.existsSync(desktopApp) ? desktopApp : path.join(mfRoot, 'src/pages-src');
const pagesOut = path.join(mfRoot, 'src/pages');

function walk(dir, acc = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p, acc);
    else acc.push(p);
  }
  return acc;
}

function ensureDir(p) {
  fs.mkdirSync(p, { recursive: true });
}

function replaceRouterReplaceCalls(code) {
  // router.replace(EXPR) → navigate(EXPR, { replace: true })
  // handles nested parens in EXPR
  let out = '';
  let i = 0;
  const needle = 'router.replace(';
  while (i < code.length) {
    const idx = code.indexOf(needle, i);
    if (idx === -1) {
      out += code.slice(i);
      break;
    }
    out += code.slice(i, idx) + 'navigate(';
    let j = idx + needle.length;
    let depth = 1;
    while (j < code.length && depth > 0) {
      const ch = code[j];
      if (ch === '(') depth += 1;
      else if (ch === ')') depth -= 1;
      if (depth > 0) out += ch;
      j += 1;
    }
    out += ', { replace: true })';
    i = j;
  }
  return out;
}

function rewrite(code) {
  let c = code.replace(/^["']use client["'];?\s*/gm, '');

  // redirect-only pages
  const redirectMatch = c.match(/^\s*(?:import[\s\S]*?;\s*)*redirect\(\s*["']([^"']+)["']\s*\)\s*;?\s*$/m)
    || (/redirect\(\s*["']([^"']+)["']\s*\)/.test(c) && !/export default function/.test(c)
      ? c.match(/redirect\(\s*["']([^"']+)["']\s*\)/)
      : null);
  if (
    /from\s+["']next\/navigation["']/.test(c) &&
    /redirect\(/.test(c) &&
    !/export default function/.test(c)
  ) {
    const m = c.match(/redirect\(\s*["']([^"']+)["']\s*\)/);
    if (m) {
      return `import { Navigate } from "react-router-dom";\n\nexport default function RedirectPage() {\n  return <Navigate to="${m[1]}" replace />;\n}\n`;
    }
  }

  c = c.replace(/import\s+Link\s+from\s+["']next\/link["'];?/g, 'import { Link } from "react-router-dom";');
  c = c.replace(/from\s+["']next\/link["']/g, 'from "react-router-dom"');
  c = c.replace(/from\s+["']next\/navigation["']/g, 'from "react-router-dom"');

  c = replaceRouterReplaceCalls(c);
  c = c.replace(/\brouter\.push\(/g, 'navigate(');
  c = c.replace(/\brouter\.back\(\)/g, 'navigate(-1)');
  c = c.replace(/\buseRouter\b/g, 'useNavigate');
  c = c.replace(/const\s+router\s*=\s*useNavigate\(\)/g, 'const navigate = useNavigate()');
  c = c.replace(/\busePathname\(\)/g, 'useLocation().pathname');
  c = c.replace(/<Link([^>]*?)\shref=/g, '<Link$1 to=');

  // fix import lists for react-router-dom
  c = c.replace(/import\s*\{([^}]*)\}\s*from\s*["']react-router-dom["']/g, (_m, inner) => {
    let parts = inner
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((p) => (p === 'useRouter' ? 'useNavigate' : p === 'redirect' ? 'Navigate' : p));
    parts = parts.filter((p) => p !== 'usePathname');
    if (/\buseLocation\(\)\.pathname\b/.test(c) && !parts.includes('useLocation')) parts.push('useLocation');
    if (/\buseNavigate\b/.test(c) && !parts.includes('useNavigate') && !parts.includes('Link')) {
      // only add if used as hook
    }
    if (/\buseNavigate\b/.test(c) && !parts.includes('useNavigate')) parts.push('useNavigate');
    if (/\buseParams\b/.test(c) && !parts.includes('useParams')) parts.push('useParams');
    if (/<Link[\s>]/.test(c) && !parts.includes('Link')) parts.push('Link');
    if (/<Navigate[\s>]/.test(c) && !parts.includes('Navigate')) parts.push('Navigate');
    return `import { ${[...new Set(parts)].join(', ')} } from "react-router-dom"`;
  });

  // deps arrays still referencing router
  c = c.replace(/\[\s*([^\]]*?),?\s*router\s*\]/g, (m, rest) => {
    const cleaned = String(rest)
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s && s !== 'router');
    if (!cleaned.includes('navigate')) cleaned.push('navigate');
    return `[${cleaned.join(', ')}]`;
  });
  c = c.replace(/\[\s*router\s*\]/g, '[navigate]');

  return c;
}

fs.rmSync(pagesOut, { recursive: true, force: true });
ensureDir(pagesOut);

const converted = [];
for (const abs of walk(pagesSrc)) {
  const rel = path.relative(pagesSrc, abs).replace(/\\/g, '/');
  if (!rel.endsWith('/page.tsx') && rel !== 'page.tsx') continue;
  if (rel.includes('loading.tsx')) continue;

  let routeRel = rel.replace(/\/page\.tsx$/, '.tsx').replace(/^page\.tsx$/, 'HomePage.tsx');
  routeRel = routeRel.replace(/\[([^\]]+)\]/g, '$$$1');
  const outFile = path.join(pagesOut, routeRel);
  ensureDir(path.dirname(outFile));

  const raw = fs.readFileSync(abs, 'utf8');
  const code = rewrite(raw);
  fs.writeFileSync(outFile, code, 'utf8');
  converted.push(routeRel);
  console.log('wrote', routeRel);
}

console.log(`converted ${converted.length} pages from ${pagesSrc}`);
