import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const srcRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src');

function walk(dir, acc = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (ent.name === 'pages-src') continue;
      walk(p, acc);
    } else if (/\.(tsx?|jsx?)$/.test(ent.name)) acc.push(p);
  }
  return acc;
}

function rewrite(code) {
  let c = code;
  c = c.replace(/^["']use client["'];?\s*/gm, '');
  c = c.replace(
    /import\s+Link\s+from\s+["']next\/link["'];?/g,
    'import { Link } from "react-router-dom";',
  );
  c = c.replace(/from\s+["']next\/link["']/g, 'from "react-router-dom"');
  c = c.replace(/from\s+["']next\/navigation["']/g, 'from "react-router-dom"');
  c = c.replace(/\buseRouter\b/g, 'useNavigate');
  c = c.replace(/const\s+router\s*=\s*useNavigate\(\)/g, 'const navigate = useNavigate()');
  c = c.replace(/\brouter\.push\(/g, 'navigate(');
  c = c.replace(/\brouter\.replace\(([^)]+)\)/g, 'navigate($1, { replace: true })');
  c = c.replace(/\brouter\.back\(\)/g, 'navigate(-1)');
  c = c.replace(/\busePathname\(\)/g, 'useLocation().pathname');
  c = c.replace(/<Link([^>]*?)\shref=/g, '<Link$1 to=');
  c = c.replace(/import\s+Link\s+from\s+["']react-router-dom["'];?/g, 'import { Link } from "react-router-dom";');

  if (c.includes('useLocation().pathname') && !/\buseLocation\b/.test(c.split('useLocation().pathname')[0])) {
    // ensure import
    if (/from\s+["']react-router-dom["']/.test(c)) {
      c = c.replace(/import\s*\{([^}]*)\}\s*from\s*["']react-router-dom["']/, (_m, inner) => {
        const parts = inner
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        if (!parts.includes('useLocation')) parts.push('useLocation');
        if (!parts.includes('useNavigate') && /\buseNavigate\b/.test(c)) parts.push('useNavigate');
        return `import { ${[...new Set(parts)].join(', ')} } from "react-router-dom"`;
      });
    } else if (/\buseLocation\(\)\.pathname\b/.test(c)) {
      c = `import { useLocation } from "react-router-dom";\n${c}`;
    }
  }

  // Fix broken navigate(fn(, { replace
  c = c.replace(/navigate\(([A-Za-z0-9_.]+)\(\s*,\s*\{\s*replace:\s*true\s*\}\s*\)/g, 'navigate($1(), { replace: true })');
  c = c.replace(/navigate\(([A-Za-z0-9_.]+)\(\s*,/g, 'navigate($1(),');

  return c;
}

let n = 0;
for (const f of walk(srcRoot)) {
  const orig = fs.readFileSync(f, 'utf8');
  const next = rewrite(orig);
  if (next !== orig) {
    fs.writeFileSync(f, next, 'utf8');
    n += 1;
    console.log(path.relative(srcRoot, f));
  }
}
console.log(`updated ${n} files`);
