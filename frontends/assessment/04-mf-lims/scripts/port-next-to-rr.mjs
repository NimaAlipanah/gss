/**
 * Converts copied Next.js app router pages (src/pages-src) into React Router pages (src/pages)
 * and rewrites next/* imports across src.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const srcRoot = path.resolve(__dirname, '../src');
const pagesSrc = path.join(srcRoot, 'pages-src');
const pagesOut = path.join(srcRoot, 'pages');

function walk(dir, acc = []) {
  if (!fs.existsSync(dir)) return acc;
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

function rewriteImports(code) {
  let out = code;
  out = out.replace(/^["']use client["'];?\s*/gm, '');
  out = out.replace(
    /from\s+["']next\/link["']/g,
    'from "react-router-dom"',
  );
  out = out.replace(
    /import\s+Link\s+from\s+["']next\/link["'];?/g,
    'import { Link } from "react-router-dom";',
  );
  out = out.replace(
    /from\s+["']next\/navigation["']/g,
    'from "react-router-dom"',
  );
  // useRouter().push / replace / back
  out = out.replace(/\buseRouter\b/g, 'useNavigate');
  // After replace, common patterns:
  // const router = useNavigate(); router.push(x) -> navigate(x)
  // We'll add a helper comment and also rewrite .push( /.replace(
  out = out.replace(/const\s+router\s*=\s*useNavigate\(\)/g, 'const navigate = useNavigate()');
  out = out.replace(/const\s+router\s*=\s*useNavigate\(\);?/g, 'const navigate = useNavigate();');
  out = out.replace(/\brouter\.push\(/g, 'navigate(');
  out = out.replace(/\brouter\.replace\(([^)]+)\)/g, 'navigate($1, { replace: true })');
  out = out.replace(/\brouter\.back\(\)/g, 'navigate(-1)');
  // useParams stays; usePathname -> useLocation().pathname
  out = out.replace(
    /import\s*\{([^}]*)\}\s*from\s*["']react-router-dom["']/g,
    (m, inner) => {
      let parts = inner.split(',').map((s) => s.trim()).filter(Boolean);
      parts = parts.map((p) => (p === 'useRouter' ? 'useNavigate' : p));
      if (parts.includes('usePathname') && !parts.includes('useLocation')) {
        parts = parts.filter((p) => p !== 'usePathname');
        parts.push('useLocation');
      } else {
        parts = parts.filter((p) => p !== 'usePathname');
      }
      // redirect -> Navigate
      parts = parts.map((p) => (p === 'redirect' ? 'Navigate' : p));
      const uniq = [...new Set(parts)];
      return `import { ${uniq.join(', ')} } from "react-router-dom"`;
    },
  );
  out = out.replace(/\busePathname\(\)/g, 'useLocation().pathname');
  // redirect("x") -> <Navigate to="x" replace /> is harder; keep as Navigate usage in dedicated files
  out = out.replace(
    /export\s+default\s+function\s+redirect\b[\s\S]*$/m,
    '',
  );
  // Link href -> to
  out = out.replace(/<Link([^>]*?)\shref=/g, '<Link$1 to=');
  return out;
}

function convertPageFile(absPath) {
  const rel = path.relative(pagesSrc, absPath).replace(/\\/g, '/');
  if (rel.endsWith('loading.tsx') || rel.endsWith('layout.tsx') || rel === 'globals.css') {
    return null;
  }
  if (!rel.endsWith('page.tsx')) return null;

  // portal/inquiry/[id]/page.tsx -> portal/inquiry/$id.tsx or InquiryDetailPage
  let routeRel = rel.replace(/\/page\.tsx$/, '.tsx').replace(/^page\.tsx$/, 'HomePage.tsx');
  // Windows cannot use ':' in filenames — use $param for dynamic segments
  routeRel = routeRel.replace(/\[([^\]]+)\]/g, '$$$1');
  const outFile = path.join(pagesOut, routeRel);
  ensureDir(path.dirname(outFile));
  let code = fs.readFileSync(absPath, 'utf8');
  code = rewriteImports(code);
  // Wrap bare redirect() calls used as page body
  if (/^\s*redirect\(/m.test(code) || /redirect\(["']/m.test(code)) {
    const match = code.match(/redirect\(["']([^"']+)["']\)/);
    if (match) {
      code = `import { Navigate } from "react-router-dom";\n\nexport default function RedirectPage() {\n  return <Navigate to="${match[1]}" replace />;\n}\n`;
    }
  }
  fs.writeFileSync(outFile, code, 'utf8');
  return { routeRel, outFile };
}

// rewrite all ts/tsx under src except pages-src
function rewriteTree(dir) {
  for (const f of walk(dir)) {
    if (!/\.(tsx?|jsx?)$/.test(f)) continue;
    if (f.includes(`${path.sep}pages-src${path.sep}`)) continue;
    let code = fs.readFileSync(f, 'utf8');
    const next = rewriteImports(code);
    if (next !== code) fs.writeFileSync(f, next, 'utf8');
  }
}

ensureDir(pagesOut);
const converted = [];
for (const f of walk(pagesSrc)) {
  const r = convertPageFile(f);
  if (r) converted.push(r);
}

rewriteTree(srcRoot);

// generate route map helper
const routes = converted.map((c) => {
  let url = '/' + c.routeRel.replace(/\.tsx$/, '').replace(/\\/g, '/');
  if (url.endsWith('/HomePage') || url === '/HomePage') url = '/';
  url = url.replace(/\/index$/, '');
  // $id file segment -> :id route param
  url = url.replace(/\$([A-Za-z0-9_]+)/g, ':$1');
  return { path: url === '/HomePage' ? '/' : url, file: `./pages/${c.routeRel.replace(/\\/g, '/')}` };
});

fs.writeFileSync(
  path.join(srcRoot, 'generatedRoutes.json'),
  JSON.stringify(routes, null, 2),
  'utf8',
);

console.log(`Converted ${converted.length} pages`);
for (const r of routes) console.log(r.path, '<-', r.file);
